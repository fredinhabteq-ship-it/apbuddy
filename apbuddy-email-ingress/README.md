# AP Buddy Email Ingress

This is an HTTP service written in Go that receives inbound emails forwarded via [Mailgun](https://www.mailgun.com/). It validates their authenticity (via HMAC signature), extracts key metadata from the email (using multipart form values), stores a structured JSON file in Google Cloud Storage, and emits a Pub/Sub event for downstream processing. The service now also supports graceful shutdown.

---

## ✨ Features

- ✅ Secure **HMAC signature validation** (Mailgun)
- ✅ Stores structured **JSON files** (with extended metadata) to **Google Cloud Storage**
- ✅ Extracts key headers and additional fields such as body content and attachment details for auditing/security
- ✅ Emits a structured **Pub/Sub message** with GCS path, headers, and email metadata
- ✅ Hardened HTTP server with timeouts, graceful shutdown, and log instrumentation
- ✅ Validates recipient domain to ensure only authorized emails are processed

---

## 🏗 Architecture Overview

```text
[ Mailgun Inbound Email ]
          |
       Webhook ➜ [ Cloud Run / GKE / App Engine ]
                        |
             Extract & Process Email Metadata
                        |
         [ GCS Bucket: email-archive with JSON files ]
                        |
       [ Pub/Sub: incoming-emails topic with structured events ]
                        |
         Downstream processing (DocumentAI, ETL, AI, ML, etc.)
```

---

## 🔧 Environment Variables

| Variable           | Description                                                   |
|--------------------|---------------------------------------------------------------|
| `GCS_BUCKET`       | Google Cloud Storage bucket name for storing JSON files       |
| `PUBSUB_TOPIC`     | Pub/Sub topic for publishing structured events                |
| `GCP_PROJECT`      | Google Cloud project ID                                       |
| `MAILGUN_API_KEY`  | Your Mailgun API key for validating webhook signatures        |
| `DOMAIN_NAME`      | Domain to validate recipient emails                           |

---

## 📨 Pub/Sub Event Format

The service publishes structured JSON messages like:

```json
{
  "gcsPath": "emails/2025-04-10T13-15-20Z-clientX.json",
  "headers": {
    "From": "invoices@vendor.com",
    "To": "clientX@invoices.apbuddy.com",
    "Subject": "Invoice April 2025",
    "Date": "2025-04-10T13:14:59Z",
    "Message-Id": "<abc@vendor.com>",
    "SPF": "pass",
    "DKIM": "pass"
  },
  "attachment_paths": [
    "gs://bucket/attachments/2025-04-10T13-15-20Z-attachment1.pdf"
  ],
  "body_plain": "...",
  "stripped_text": "...",
  "stripped_signature": "...",
  "body_html": "...",
  "stripped_html": "...",
  "attachment_count": "1",
  "message_headers": "...",
  "content_id_map": "...",
  "message_id": "..."
}
```

---

## 🚀 Deployment

Can be deployed on:
- [Cloud Run](https://cloud.google.com/run)
- [App Engine Flex](https://cloud.google.com/appengine/flexible)
- [GKE / Kubernetes](https://cloud.google.com/kubernetes-engine)

Example deployment with Cloud Run:

```bash
gcloud run deploy mailgun-email-ingest \
  --source . \
  --region us-central1 \
  --set-env-vars GCS_BUCKET=my-email-bucket,PUBSUB_TOPIC=incoming-emails,GCP_PROJECT=my-gcp-project,MAILGUN_API_KEY=abc123,DOMAIN_NAME=invoices.apbuddy.com \
  --allow-unauthenticated
```

---

## 🛡 Security Best Practices

- Validate Mailgun HMAC signature (`timestamp + token`)
- Sanitize filenames before storage
- Use HTTPS exclusively for webhook access
- Restrict processing to authorized domains only

---

## 📂 Project Structure

```text
main.go             # HTTP server, routing, graceful shutdown, email processing and DB integration
cloudbuild.yaml     # Cloud Build
Dockerfile
go.mod
go.work
.env
```

---

## 📝 Recent Updates

- Switched from storing raw `.eml` files to a structured JSON file format.
- Added extended metadata fields in the JSON payload.
- Implemented graceful shutdown using os/signal and syscall.
- Updated header extraction to use multipart form data.
