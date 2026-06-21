# syntax=docker/dockerfile:1

# --- Stage 1: build the Next.js static export -------------------------------
FROM node:24-alpine AS web
WORKDIR /app/web
# Install deps against the lockfile first for better layer caching.
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
# NODE_ENV=production → next.config.ts uses output: 'export' → ./out
RUN npm run build

# --- Stage 2: build the Go binary (embedding the export) --------------------
FROM golang:1.26-alpine AS build
WORKDIR /app
# No third-party deps in Phase 0, but keep the standard cacheable layer.
COPY go.mod ./
RUN go mod download
COPY embed.go ./
COPY cmd ./cmd
COPY internal ./internal
# go:embed needs web/out to exist at compile time.
COPY --from=web /app/web/out ./web/out
RUN CGO_ENABLED=0 GOOS=linux go build -o /server ./cmd/server

# --- Stage 3: minimal runtime ----------------------------------------------
FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /server /server
EXPOSE 8080
ENTRYPOINT ["/server"]
