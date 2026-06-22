# paylink — build/run/deploy helpers.
# The frontend must be built before any Go build because the binary embeds
# web/out via go:embed.

# Load local secrets/config (GCP_PROJECT, ALCHEMY_API_KEY) if present, and
# export them to recipe environments (e.g. `go run`). .env is gitignored.
-include .env
export

# strip stray whitespace that sneaks in from .env values
GCP_PROJECT   := $(strip $(if $(GCP_PROJECT),$(GCP_PROJECT),paylink-dev))
ALCHEMY_API_KEY := $(strip $(ALCHEMY_API_KEY))
SWEEP_TOKEN   := $(strip $(SWEEP_TOKEN))
REGION        ?= asia-southeast1
SERVICE       ?= paylink
CONFIRMATIONS ?= 2

.PHONY: web build run dev-api dev-web test fmt lint docker deploy clean

web: ## Build the Next.js static export -> web/out
	cd web && npm install && npm run build

build: web ## Build the Go binary (depends on web/out)
	go build -o bin/server ./cmd/server

run: build ## Build everything and run the server on :8080
	./bin/server

dev-api: ## Run the Go API on :8080 (run `make web` once first to satisfy go:embed)
	go run ./cmd/server

dev-web: ## Run the Next.js dev server on :3000 (proxies /api -> :8080)
	cd web && npm run dev

test: ## Run Go tests (scoped to our packages; avoids web/node_modules)
	go test ./cmd/... ./internal/...

fmt: ## Format Go code and tidy modules
	gofmt -w cmd internal
	go mod tidy

lint: ## Lint Go code (requires golangci-lint) + the frontend
	gofmt -l cmd internal
	go vet ./cmd/... ./internal/...
	command -v golangci-lint >/dev/null && golangci-lint run || echo "golangci-lint not installed; ran gofmt+vet only"
	cd web && npm run lint

docker: ## Build the production container image
	docker build -t $(SERVICE) .

deploy: ## Deploy to Cloud Run from source (pass ALCHEMY_API_KEY=...)
	gcloud run deploy $(SERVICE) --source . --project=$(GCP_PROJECT) --region=$(REGION) \
		--allow-unauthenticated \
		--set-env-vars="ALCHEMY_API_KEY=$(ALCHEMY_API_KEY),CHAIN_ID=84532,GCP_PROJECT=$(GCP_PROJECT),CONFIRMATIONS=$(CONFIRMATIONS),SWEEP_TOKEN=$(SWEEP_TOKEN)"

clean: ## Remove build artifacts
	rm -rf bin web/out web/.next
