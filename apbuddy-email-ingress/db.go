package main

import (
	"database/sql"
	"fmt"
	"os"
	"time"
)

func init() {

	// Setup MySQL connection and migrate
	dbHost := os.Getenv("DATABASE_HOST")
	dbName := os.Getenv("DATABASE_NAME")
	dbUser := os.Getenv("DATABASE_USER")
	dbPort := os.Getenv("DATABASE_PORT")
	dbPassword := os.Getenv("DATABASE_PASSWORD")
	if dbHost == "" || dbUser == "" || dbPassword == "" {
		log.Fatalf("DB_HOST, DB_USER, and DB_PASSWORD environment variables must be set")
	}
	dsn := fmt.Sprintf("%s:%s@tcp(%s:%s)/%s", dbUser, dbPassword, dbHost, dbPort, dbName)

	var err error
	db, err = sql.Open("mysql", dsn)
	if err != nil {
		log.Fatalf("DB open error: %v", err)
	}

	db.SetMaxOpenConns(10)
	db.SetConnMaxLifetime(5 * time.Minute)

	if err := migrate(db); err != nil {
		log.Fatalf("DB migration failed: %v", err)
	}

}

// migrate ensures the emails table exists for idempotency tracking
func migrate(db *sql.DB) error {
	stmt := `CREATE TABLE IF NOT EXISTS Email (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    messageId VARCHAR(255) NOT NULL UNIQUE,
    subject VARCHAR(255) NULL,
    senderEmail VARCHAR(255) NULL,
    toEmail VARCHAR(255) NULL,
    recipientEmail VARCHAR(255) NULL,
    receivedAt DATETIME NOT NULL,
    gcsPath VARCHAR(512),
    publishStatus ENUM('pending','uploaded','published','error') NOT NULL DEFAULT 'pending',
    headers JSON,
    attachments JSON,
    errorMsg TEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_senderEmail (senderEmail),
    INDEX idx_toEmail (toEmail),
    INDEX idx_recipientEmail (recipientEmail),
    INDEX idx_receivedAt (receivedAt),
    INDEX idx_publishStatus (publishStatus)
  ) ENGINE=InnoDB;`
	_, err := db.Exec(stmt)
	return err
}
