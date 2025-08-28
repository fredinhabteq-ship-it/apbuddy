package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"

	"cloud.google.com/go/pubsub"
	"cloud.google.com/go/storage"
)

// handleIncomingEmail validates the Mailgun HMAC signature, parses the incoming
// email request, applies spam filtering and virus scanning, uploads the email
// (and any valid PDF attachments) to GCS, records metadata in MySQL for idempotency,
// and publishes a Pub/Sub event with the processed email metadata.
func handleIncomingEmail(w http.ResponseWriter, r *http.Request) {

	var messageId string
	var filename string
	var headers map[string]string
	timestamp := time.Now().UTC().Format("2006-01-02T15-04-05Z")

	// Enforce processing timeout
	ctx, cancel := context.WithTimeout(r.Context(), processingTimeout)
	defer cancel()

	// Increment metric for email ingestion.
	emailIngested.Inc()

	if err := r.ParseMultipartForm(formMaxMemory); err != nil {
		ingressErrors.Inc()
		log.WithFields(map[string]interface{}{
			"error":  err,
			"remote": r.RemoteAddr,
		}).Error("failed to parse multipart form")
		http.Error(w, "Failed to parse form", http.StatusBadRequest)
		return
	}

	// Validate Mailgun signature.
	if !validateMailgunSignature(r) {
		ingressErrors.Inc()
		log.Printf("invalid signature from IP: %s", r.RemoteAddr)
		http.Error(w, "Unauthorized - Invalid Mailgun signature", http.StatusUnauthorized)
		return
	}

	log.Printf("---- Incoming Mailgun Webhook ----")
	log.Printf("Method: %s, URL: %s", r.Method, r.URL.String())
	log.Printf("RemoteAddr: %s", r.RemoteAddr)

	log.Printf("Headers:")

	for k, v := range r.Header {
		log.Printf("-header-> [%s]: [%s]", k, v)
	}

	log.Printf("Form Fields:")
	for k, v := range r.MultipartForm.Value {
		log.Printf("-field->  %s = %s", k, strings.Join(v, ", "))

		if k == "Message-Id" {
			messageId = strings.Join(v, "-")
		}
	}

	// Extract headers early for DB insert and downstream use
	headers, err := extractHeadersFromValues(r.MultipartForm.Value)
	if err != nil {
		ingressErrors.Inc()
		log.Printf("header extraction error: %v", err)
		http.Error(w, "Failed to extract headers", http.StatusInternalServerError)
		return
	}
	log.WithField("headers", headers).Info("Headers extracted")

	// Only accept emails with Recipient in the configured domain
	recipient := headers["Recipient"]
	if recipient == "" || !strings.HasSuffix(strings.ToLower(recipient), "@"+domainName) {
		ingressErrors.Inc()
		log.Printf("rejected: invalid recipient domain: %v", recipient)
		http.Error(w, "Unauthorized recipient domain", http.StatusForbidden)
		return
	}

	safeFilename := regexp.MustCompile(`[^a-zA-Z0-9._-]`).ReplaceAllString(messageId, "_")
	filename = fmt.Sprintf("%s-%s.json", timestamp, safeFilename)

	log.Printf("File Fields:")
	for k, files := range r.MultipartForm.File {
		for _, f := range files {
			log.Printf("-file->   %s -> filename: %s, size: %d bytes", k, f.Filename, f.Size)
		}
	}

	// Spam filtering based on Mailgun headers
	if scoreStr := r.MultipartForm.Value["X-Mailgun-Sscore"][0]; scoreStr != "" {
		if score, err := strconv.ParseFloat(scoreStr, 64); err == nil {
			threshold := getEnvInt("SPAM_SCORE_THRESHOLD", 5)
			if score > float64(threshold) {
				ingressErrors.Inc()
				log.Printf("Rejected due to spam score %.2f > %d", score, threshold)
				http.Error(w, "Rejected: spam score too high", http.StatusForbidden)
				return
			}
		}
	}

	// Idempotency: skip if message already processed
	if messageId != "" {
		var existed int
		err := db.QueryRowContext(ctx, "SELECT COUNT(1) FROM Email WHERE messageId = ?", messageId).Scan(&existed)
		if err != nil {
			log.Printf("DB lookup error for messageId %s: %v", messageId, err)
			http.Error(w, "Internal error", http.StatusInternalServerError)
			return
		}
		if existed > 0 {
			log.Printf("Duplicate message, skipping processing: %s", messageId)
			w.WriteHeader(http.StatusOK)
			fmt.Fprint(w, "Email already processed")
			return
		} else {
			// Record initial entry
			headersJSON, _ := json.Marshal(headers)
			gcsURI := fmt.Sprintf("gs://%s/%s", bucketName, filename)

			// Extract additional fields for DB insert from headers
			subject := headers["Subject"]
			senderEmail := headers["From"] // Assuming "From" contains the sender's email
			toEmail := headers["To"]       // Assuming "To" contains the primary recipient(s)
			// recipientEmail is already available as 'recipient' variable
			receivedAt := time.Now()

			_, err = db.ExecContext(ctx,
				`INSERT INTO Email (messageId, subject, senderEmail, toEmail, recipientEmail, receivedAt, gcsPath, publishStatus, headers) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
				messageId, subject, senderEmail, toEmail, recipient, receivedAt, gcsURI, "pending", string(headersJSON),
			)
			if err != nil {
				log.Printf("DB insert error for messageId %s: %v", messageId, err)
			}
		}
	} else {
		log.Printf("No message_id found, skipping DB insert")
	}

	// Declare and initialize attachmentPaths as a slice of strings
	var attachmentPaths []string

	// Dynamically process all attachment fields
	for _, attachments := range r.MultipartForm.File {
		for _, attachment := range attachments {
			// Only accept PDF attachments within size limits
			if !strings.HasSuffix(strings.ToLower(attachment.Filename), ".pdf") {
				log.Printf("Skipping non-PDF attachment: %s", attachment.Filename)
				continue
			}
			if attachment.Size > maxAttachmentSize {
				log.Printf("Skipping too large attachment: %s size %d bytes", attachment.Filename, attachment.Size)
				continue
			}

			attachmentFile, err := attachment.Open()
			if err != nil {
				log.Printf("Failed to open attachment: %v", err)
				http.Error(w, "Error reading attachment", http.StatusInternalServerError)
				return
			}
			defer attachmentFile.Close()

			attachmentBuf := new(bytes.Buffer)
			if _, err := io.Copy(attachmentBuf, attachmentFile); err != nil {
				log.Printf("Failed to read attachment: %v", err)
				http.Error(w, "Error reading attachment", http.StatusInternalServerError)
				return
			}

			attachmentData := attachmentBuf.Bytes()

			// Checks header and trailer for PDF validity
			if err := ensureFileIsPdf(attachmentData); err != nil {
				log.Printf("Attachment is not a valid PDF: %v", err)
				ingressErrors.Inc()
				http.Error(w, "Attachment is not a valid PDF", http.StatusBadRequest)
				return
			}

			// Checks PDF structure using pdfcpu
			if err := validatePDFBytes(attachmentData); err != nil {
				log.Printf("Attachment is not a valid PDF: %v", err)
				ingressErrors.Inc()
				http.Error(w, "Attachment is not a valid PDF", http.StatusBadRequest)
				return
			}

			log.WithField("bytes", len(attachmentData)).Info("attachment size")

			// ClamAV scan with timeout
			log.Println("Scanning attachment for viruses...")
			if err := scanAttachment(ctx, attachmentData, scanTimeout); err != nil {
				log.Printf("Attachment rejected: %v", err)
				if messageId != "" {
					_, _ = db.ExecContext(ctx,
						`UPDATE Email SET publishStatus='error', errorMsg=?, updatedAt=NOW()
					   WHERE messageId = ?`, err.Error(), messageId)
				}
				http.Error(w, "Attachment failed virus scan", http.StatusUnprocessableEntity)
				return
			}
			log.Println("Scanning complete, no viruses found")

			// Deep PDF analysis via peepdf sidecar
			if err := scanWithPeepdf(ctx, attachmentData, scanTimeout); err != nil {
				ingressErrors.Inc()
				log.Printf("peepdf scan failed: %v", err)
				http.Error(w, "Attachment failed deep PDF scan", http.StatusUnprocessableEntity)
				return
			}

			attachmentFilename := fmt.Sprintf("attachments/%s-%s", timestamp, attachment.Filename)

			log.Println("Uploading attachment to GCS:", attachmentFilename)

			if err := uploadToGCS(ctx, attachmentFilename, "application/pdf", attachmentData); err != nil {
				ingressErrors.Inc()
				log.Printf("Failed to upload attachment to GCS: %v", err)
				http.Error(w, "Failed to upload attachment", http.StatusInternalServerError)
				return
			}
			// record successful PDF upload
			pdfAttachmentsDone.Inc()

			attachmentPaths = append(attachmentPaths, fmt.Sprintf("gs://%s/%s", bucketName, attachmentFilename))

			log.Printf("Attachment uploaded to GCS: %s", attachmentFilename)
		}
	}

	if len(attachmentPaths) == 0 {
		ingressErrors.Inc()
		log.Printf("No valid PDF attachments found, skipping email")
		http.Error(w, "No valid PDF attachments", http.StatusBadRequest)
		return
	}

	// Extract and log the message content
	info := InfoData{
		MessageID:         messageId,
		ReceivedAt:        timestamp,
		Filename:          filename,
		Headers:           headers,
		AttachmentPaths:   attachmentPaths,
		BodyPlain:         r.FormValue("body-plain"),
		StrippedText:      r.FormValue("stripped-text"),
		StrippedSignature: r.FormValue("stripped-signature"),
		BodyHTML:          r.FormValue("body-html"),
		StrippedHTML:      r.FormValue("stripped-html"),
		AttachmentCount:   r.FormValue("attachment-count"),
		MessageHeaders:    r.FormValue("message-headers"),
		ContentIDMap:      r.FormValue("content-id-map"),
	}
	infoData, err := json.Marshal(info)
	log.Printf("Info data: %s", string(infoData))
	if err != nil {
		ingressErrors.Inc()
		log.Printf("marshal info error: %v", err)
		http.Error(w, "Failed marshal", http.StatusInternalServerError)
		return
	}
	if err := uploadToGCS(ctx, filename, "application/json", infoData); err != nil {
		ingressErrors.Inc()
		log.Printf("info upload error: %v", err)
		http.Error(w, "Failed info upload", http.StatusInternalServerError)
		return
	}

	// Publish metadata event to Pub/Sub
	log.Printf("Publishing to Pub/Sub: %s", filename)
	if err := publishToPubSub(ctx, filename, headers, attachmentPaths); err != nil {
		log.Printf("PubSub publish error: %v", err)
		// Update DB record as error
		if messageId != "" {
			_, _ = db.ExecContext(ctx,
				`UPDATE Email SET publishStatus=?, errorMsg=?, updatedAt=NOW() WHERE messageId=?`,
				"error", err.Error(), messageId,
			)
		}
		http.Error(w, "Failed to publish to Pub/Sub", http.StatusInternalServerError)
		return
	}
	log.Printf("Pub/Sub publish success")

	// Update DB record as published
	if messageId != "" {
		log.Printf("Updating DB record for messageId %s", messageId)
		attachmentsJSON, _ := json.Marshal(attachmentPaths)
		_, err := db.ExecContext(ctx,
			`UPDATE Email SET publishStatus=?, attachments=?, updatedAt=NOW() WHERE messageId=?`,
			"published", string(attachmentsJSON), messageId,
		)
		if err != nil {
			log.Printf("DB update error for messageId %s: %v", messageId, err)
		}
		log.Printf("DB update success for messageId %s", messageId)
	} else {
		log.Printf("No message_id found, skipping DB update")
	}
	// record successful publish
	pubsubPublished.Inc()
	log.Printf("Processed email and stored as %s", filename)
	w.WriteHeader(http.StatusOK)
	fmt.Fprint(w, "Email processed successfully")
	log.Printf("---- End of Incoming Mailgun Webhook ----")
}

// extractHeadersFromValues extracts key email headers from provided form values.
// It captures standard headers (e.g., "From", "To", "Subject") and parses additional
// metadata like SPF and DKIM results. Returns a map of headers.
func extractHeadersFromValues(formValues map[string][]string) (map[string]string, error) {
	headers := make(map[string]string)
	headerKeys := []string{
		"From", "To", "Cc", "Bcc", "Reply-To", "Subject", "Date",
		"Message-Id", "In-Reply-To", "References", "Return-Path", "Recipient",
		"Received", "Dkim-Signature", "X-Mailgun-Dkim-Check-Result", "Authentication-Results",
		"X-Mailgun-Spf", "X-Envelope-From", "X-Mailgun-Sflag",
	}
	for _, key := range headerKeys {
		val, ok := formValues[key]
		if !ok {
			// try lowercase key
			lowerKey := strings.ToLower(key)
			val, ok = formValues[lowerKey]
		}
		if ok && len(val) > 0 {
			headers[key] = strings.Join(val, ", ")
		}
	}
	if auth, ok := headers["Authentication-Results"]; ok && auth != "" {
		if spfMatch := regexp.MustCompile(`spf=(\w+)`).FindStringSubmatch(auth); len(spfMatch) > 1 {
			headers["SPF"] = spfMatch[1]
		}
		if dkimMatch := regexp.MustCompile(`dkim=(\w+)`).FindStringSubmatch(auth); len(dkimMatch) > 1 {
			headers["DKIM"] = dkimMatch[1]
		}
	}
	return headers, nil
}

func healthzHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "text/plain")
	w.WriteHeader(http.StatusOK)
	fmt.Fprint(w, "ok")
}

func liveHandler(w http.ResponseWriter, r *http.Request) {
	w.WriteHeader(http.StatusOK)
}

func readyHandler(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	// DB health
	if err := db.Ping(); err != nil {
		w.WriteHeader(http.StatusServiceUnavailable)
		return
	}
	// GCS health
	gcsClient, err := storage.NewClient(ctx)
	if err != nil {
		w.WriteHeader(http.StatusServiceUnavailable)
		return
	}
	defer gcsClient.Close()
	if _, err := gcsClient.Bucket(bucketName).Attrs(ctx); err != nil {
		w.WriteHeader(http.StatusServiceUnavailable)
		return
	}
	// Pub/Sub health
	psClient, err := pubsub.NewClient(ctx, projectID)
	if err != nil {
		w.WriteHeader(http.StatusServiceUnavailable)
		return
	}
	defer psClient.Close()
	if ok, err := psClient.Topic(topicName).Exists(ctx); err != nil || !ok {
		w.WriteHeader(http.StatusServiceUnavailable)
		return
	}
	w.WriteHeader(http.StatusOK)
}
