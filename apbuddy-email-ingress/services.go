package main

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"

	"cloud.google.com/go/pubsub"
	"cloud.google.com/go/storage"
)

// uploadToGCS writes the given data to a Google Cloud Storage bucket under a specified
// object name and content type. It returns an error if the upload fails.
func uploadToGCS(ctx context.Context, objectName string, contentType string, data []byte) error {
	client, err := storage.NewClient(ctx)
	if err != nil {
		return fmt.Errorf("GCS client init failed: %w", err)
	}
	defer client.Close()

	w := client.Bucket(bucketName).Object(objectName).NewWriter(ctx)
	w.ContentType = contentType
	if _, err := w.Write(data); err != nil {
		return fmt.Errorf("GCS write failed: %w", err)
	}
	return w.Close()
}

// publishToPubSub serializes email metadata (including the GCS path and header information)
// into a JSON message and publishes it to a configured Pub/Sub topic for downstream processing.
func publishToPubSub(ctx context.Context, gcsPath string, headers map[string]string, attachmentPaths []string) error {
	client, err := pubsub.NewClient(ctx, projectID)
	if err != nil {
		return fmt.Errorf("PubSub client init failed: %w", err)
	}
	defer client.Close()

	topic := client.Topic(topicName)

	userPart := ""
	if to, ok := headers["To"]; ok {
		address := strings.ToLower(to)
		if strings.HasSuffix(address, "@"+domainName) {
			userPart = strings.SplitN(address, "@", 2)[0]
		}
	}

	msgData := map[string]interface{}{
		"gcsPath":     gcsPath,
		"headers":     headers,
		"user":        userPart,
		"attachments": attachmentPaths,
	}

	jsonBytes, err := json.Marshal(msgData)
	if err != nil {
		return fmt.Errorf("PubSub marshal error: %w", err)
	}

	res := topic.Publish(ctx, &pubsub.Message{
		Data: jsonBytes,
	})
	_, err = res.Get(ctx)
	if err != nil {
		return fmt.Errorf("PubSub publish failed: %w", err)
	}
	return nil
}
