FROM golang:1.24 AS builder

WORKDIR /app

COPY go.mod go.sum go.work go.work.sum ./
RUN go mod download

COPY . .

# Build statically-linked binary
RUN CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -o server -ldflags="-s -w -extldflags=-static"

# Set a default value for DATABASE_URL for debugging purposes
ENV DATABASE_URL="unset"

# Final minimal image
FROM gcr.io/distroless/static-debian11

WORKDIR /

COPY --from=builder /app/server /server

EXPOSE 8080

CMD ["/server"]
