package main

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/http"
	"regexp"
	"time"

	"github.com/pdfcpu/pdfcpu/pkg/api"
	"github.com/pdfcpu/pdfcpu/pkg/pdfcpu/model"
)

// validateMailgunSignature computes the expected HMAC signature using the
// Mailgun API key and compares it with the signature provided in the request.
// Returns true if the signatures match, ensuring the request's authenticity.
func validateMailgunSignature(r *http.Request) bool {
	timestamp := r.FormValue("timestamp")
	token := r.FormValue("token")
	signature := r.FormValue("signature")

	if timestamp == "" || token == "" || signature == "" {
		return false
	}

	signed := timestamp + token
	h := hmac.New(sha256.New, []byte(mailgunAPIKey))
	h.Write([]byte(signed))
	expectedSig := hex.EncodeToString(h.Sum(nil))

	log.Printf("Expected signature: %s", expectedSig)
	log.Printf("Received signature: %s", signature)

	return hmac.Equal([]byte(expectedSig), []byte(signature))
}

// ensureFileIsPdf verifies file header & EOF trailer
func ensureFileIsPdf(data []byte) error {
	if len(data) < trailerScanSize {
		return fmt.Errorf("PDF too short")
	}
	header := data[:8]
	// match "%PDF-1.[0-7]"
	if !regexp.MustCompile(`^%PDF-1\.[0-7]`).Match(header) {
		return fmt.Errorf("invalid PDF header: %q", header)
	}
	// look for trailer in last 1KB
	start := len(data) - trailerScanSize
	if !bytes.Contains(data[start:], []byte("%%EOF")) {
		return fmt.Errorf("missing PDF EOF marker")
	}
	return nil
}

// validatePDFBytes checks if the provided []byte represents a valid PDF file.
func validatePDFBytes(data []byte) error {
	reader := bytes.NewReader(data)
	config := model.NewDefaultConfiguration()
	if err := api.Validate(reader, config); err != nil {
		return fmt.Errorf("invalid PDF: %w", err)
	}
	return nil
}

// scanAttachment uses ClamAV to scan provided data.
// Accepts a timeout for the scan operation.
func scanAttachment(ctx context.Context, data []byte, timeout time.Duration) error {
	ctx, cancel := context.WithTimeout(ctx, timeout)
	defer cancel()
	ok, err := clam.ScanStream(ctx, bytes.NewReader(data))
	if err != nil {
		return fmt.Errorf("ClamAV error: %w", err)
	}
	if !ok {
		return fmt.Errorf("virus detected in attachment")
	}
	log.Println("Scanning complete, no viruses found")
	return nil
}

// scanWithPeepdf sends PDF bytes to the peepdf sidecar and checks response.
func scanWithPeepdf(ctx context.Context, data []byte, timeout time.Duration) error {
	ctx, cancel := context.WithTimeout(ctx, timeout)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, "POST", peepdfURL, bytes.NewReader(data))
	if err != nil {
		return fmt.Errorf("peepdf request error: %w", err)
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return fmt.Errorf("peepdf HTTP error: %w", err)
	}
	defer resp.Body.Close()
	var res struct {
		Ok     bool     `json:"ok"`
		Alerts []string `json:"alerts"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&res); err != nil {
		return fmt.Errorf("peepdf decode error: %w", err)
	}
	if !res.Ok {
		return fmt.Errorf("peepdf alerts: %v", res.Alerts)
	}
	log.Println("Scanning with peepdf complete, no issues found")
	return nil
}
