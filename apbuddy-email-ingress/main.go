// AP Buddy Email Ingress
// Implements a secure, scalable webhook for processing incoming email
// from Mailgun and integrating with Google Cloud Platform services.
//
// Workflow:
// 1. Mailgun forwards an incoming email, in its own parsed standard form to this service.
// 2. Signature is verified to ensure authenticity.
// 3. Metadata is extracted from the headers (e.g., From, To, SPF, DKIM).
// 4. An information json file is stored in GCS.
// 5. All attachments are scanned for viruses using ClamAV.
// 6. Valid PDF attachments are uploaded to GCS.
// 7. Metadata is stored in a MySQL database for idempotency tracking.
// 8. The email is processed and stored in GCS.
// 9. The email is published to a Pub/Sub topic for downstream processing.
// 10. The service responds with a success message.
// 11. The service exposes a /metrics endpoint for Prometheus monitoring.
// 12. The service exposes a /healthz endpoint for Kubernetes readiness and liveness checks.
// 13. The service handles graceful shutdown on receiving SIGINT or SIGTERM signals.

//
// Environment Variables:
// - GCS_BUCKET: Google Cloud Storage bucket name for storing jsons and attachement files
// - PUBSUB_TOPIC: Pub/Sub topic name for publishing metadata events
// - GCP_PROJECT: GCP project ID
// - MAILGUN_API_KEY: Mailgun API key used for validating request signatures
// - DOMAIN_NAME: Domain name for filtering incoming emails
// - DATABASE_HOST: MySQL database host
// - DATABASE_NAME: MySQL database name
// - DATABASE_USER: MySQL database user
// - DATABASE_PORT: MySQL database port
// - DATABASE_PASSWORD: MySQL database password
// - SPAM_SCORE_THRESHOLD: Spam score threshold for filtering (default: 5)
// - PORT: Port for the HTTP server (default: 8080)

package main

import (
	"context"
	"database/sql"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"syscall"
	"time"

	_ "github.com/go-sql-driver/mysql"

	"github.com/joho/godotenv"
	"github.com/lyimmi/go-clamd"
	"github.com/prometheus/client_golang/prometheus"
	"github.com/prometheus/client_golang/prometheus/promhttp"

	// use structured logger

	_ "github.com/sirupsen/logrus"
)

// Prometheus metrics for monitoring various aspects of email processing.
var (
	emailIngested      = prometheus.NewCounter(prometheus.CounterOpts{Name: "email_ingested_total", Help: "Total inbound emails ingested"})
	pdfAttachmentsDone = prometheus.NewCounter(prometheus.CounterOpts{Name: "pdf_attachments_uploaded_total", Help: "Total PDF attachments uploaded to GCS"})
	pubsubPublished    = prometheus.NewCounter(prometheus.CounterOpts{Name: "pubsub_messages_published_total", Help: "Total messages published to Pub/Sub"})
	ingressErrors      = prometheus.NewCounter(prometheus.CounterOpts{Name: "email_ingress_errors_total", Help: "Total errors in email ingress"})
)

// InfoData contains all information extracted from an incoming email.
type InfoData struct {
	MessageID         string            `json:"message_id"`
	ReceivedAt        string            `json:"received_at"`
	Filename          string            `json:"filename"`
	Headers           map[string]string `json:"headers"`
	AttachmentPaths   []string          `json:"attachment_paths"`
	BodyPlain         string            `json:"body_plain"`
	StrippedText      string            `json:"stripped_text"`
	StrippedSignature string            `json:"stripped_signature"`
	BodyHTML          string            `json:"body_html"`
	StrippedHTML      string            `json:"stripped_html"`
	AttachmentCount   string            `json:"attachment_count"`
	MessageHeaders    string            `json:"message_headers"`
	ContentIDMap      string            `json:"content_id_map"`
}

func init() {
	prometheus.MustRegister(emailIngested, pdfAttachmentsDone, pubsubPublished, ingressErrors)
	clam = clamd.NewClamd(clamd.WithDefaultTCP())
}

// Constants for timeouts, memory limits, and PDF trailer scan
const (
	maxAttachmentSize = 20 * 1024 * 1024 // 20 MB
	formMaxMemory     = 32 << 20         // 32 MB for multipart parsing
	processingTimeout = 30 * time.Second // per-request deadline
	readTimeout       = 15 * time.Second // HTTP server ReadTimeout
	writeTimeout      = 15 * time.Second // HTTP server WriteTimeout
	idleTimeout       = 60 * time.Second // HTTP server IdleTimeout
	trailerScanSize   = 1024             // bytes from end to look for %%EOF
	peepdfDefaultURL  = "http://127.0.0.1:8081/scan"
	scanTimeout       = 20 * time.Second // ClamAV & peepdf scan timeout
)

var (
	bucketName    string
	topicName     string
	projectID     string
	mailgunAPIKey string
	domainName    string
	db            *sql.DB
	clam          *clamd.Clamd
	peepdfURL     string
)

// main initializes environment variables, performs DB migration,
// sets up HTTP routes for email ingestion, metrics, and health checks,
// and starts the HTTP server with graceful shutdown support.
func main() {
	// Load environment variables from .env file
	if err := godotenv.Load(); err != nil {
		log.Println("No .env file found or failed to load it")
	} else {
		log.Println(".env file loaded successfully")
	}

	// Validate critical env vars
	for _, k := range []string{"GCS_BUCKET", "PUBSUB_TOPIC", "GCP_PROJECT"} {
		if os.Getenv(k) == "" {
			log.Fatalf("%s must be set", k)
		}
	}

	// Google Cloud Storage bucket name to store jsons and attachments
	bucketName = os.Getenv("GCS_BUCKET")

	// Pub/Sub topic name for publishing metadata events
	topicName = os.Getenv("PUBSUB_TOPIC")

	// GCP project ID
	projectID = os.Getenv("GCP_PROJECT")

	// Mailgun API key for validating request signatures
	mailgunAPIKey = os.Getenv("MAILGUN_API_KEY")

	// Emails are filtered by recipient domain
	domainName = getEnv("DOMAIN_NAME", "invoices.apbuddy.com")

	// Peepdf sidecar URL
	peepdfURL = getEnv("PEEPDF_URL", peepdfDefaultURL)

	// HTTP routes for ingestion, health checks, and metrics
	mux := http.NewServeMux()
	mux.HandleFunc("/", handleIncomingEmail)
	mux.Handle("/metrics", promhttp.Handler())
	mux.HandleFunc("/healthz/live", liveHandler)
	mux.HandleFunc("/healthz/ready", readyHandler)
	mux.HandleFunc("/healthz", healthzHandler)

	// Read the PORT environment variable
	port := getEnv("PORT", "8080")

	log.Printf("Starting server on port %s...\n", port)
	server := &http.Server{
		Addr:         ":" + port,
		Handler:      mux,
		ReadTimeout:  readTimeout,
		WriteTimeout: writeTimeout,
		IdleTimeout:  idleTimeout,
	}

	// Implement graceful shutdown on SIGINT or SIGTERM.
	stop := make(chan os.Signal, 1)
	signal.Notify(stop, syscall.SIGINT, syscall.SIGTERM)
	go func() {
		<-stop
		ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
		defer cancel()
		server.Shutdown(ctx)
	}()

	log.Fatal(server.ListenAndServe())
}

// getEnv returns the value of the specified environment variable, or a default value
// if the variable is not set.
func getEnv(key, defaultValue string) string {
	value := os.Getenv(key)
	if value == "" {
		return defaultValue
	}
	return value
}

// getEnvInt converts the specified environment variable into an integer,
// returning a default value if conversion fails or the variable is unset.
func getEnvInt(key string, defaultValue int) int {
	if s := os.Getenv(key); s != "" {
		if v, err := strconv.Atoi(s); err == nil {
			return v
		}
	}
	return defaultValue
}
