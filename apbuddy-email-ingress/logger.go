package main

import (
	"os"

	"github.com/sirupsen/logrus"
)

var log = logrus.New()

func init() {
	log.Out = os.Stdout
	log.SetFormatter(&logrus.JSONFormatter{})
	level, err := logrus.ParseLevel(getEnv("LOG_LEVEL", "info"))
	if err == nil {
		log.SetLevel(level)
	}
}
