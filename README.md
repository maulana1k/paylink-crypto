# paylink

> Request crypto, know when it's settled — a zero-signup tool to request a USDC
> payment via a shareable link and automatically detect when it's been paid,
> verified directly against the blockchain.

See [`docs/PRD.md`](docs/PRD.md) and [`docs/SYSTEM_DESIGN.md`](docs/SYSTEM_DESIGN.md)
for the full product and architecture spec.

## Status: Phase 0 — scaffold + hello-world

This is the deployment skeleton only. No payment features yet (no Firestore, no
Alchemy). It proves the target topology end-to-end: a **single Cloud Run service**
— one Go binary that serves both the JSON API (`/api/*`) and the embedded
static-exported Next.js frontend (everything else), same-origin, so there's no
CORS.

Current surface:
- `GET /api/health` → `{"ok":true}`
- `/` and any other route → the embedded SPA (with fallback to `index.html`)

## Architecture

```
Browser ─► Cloud Run (single Go service)
            ├── /api/*  → Go JSON handlers
            └── /*      → embedded Next.js static export (go:embed)
```

The Go binary embeds the built frontend (`web/out`) via `go:embed`, so there is
one image, one URL, one deploy. The frontend calls the API with **relative
paths** (`fetch('/api/...')`), same origin — no API base URL, no CORS.

## Layout

```
embed.go              # //go:embed all:web/out → exposes the built frontend
cmd/server/main.go    # entrypoint: config, router, graceful shutdown
internal/config/      # env-driven Config (PORT; chain fields pre-wired for Phase 1)
internal/httpapi/     # router, /api/health, static SPA handler, middleware, tests
web/                  # Next.js (App Router, TS, Tailwind) — output: 'export'
Dockerfile            # two-stage: node build → go build → distroless runtime
Makefile              # build/run/dev/docker/deploy helpers
```

## Prerequisites

- Go 1.26+
- Node 20+ / npm
- Docker (for the container build)
- gcloud SDK (for deploy)

## Run locally

The frontend must be built before the Go binary, since the binary embeds
`web/out`. The Makefile enforces this order:

```bash
make build && make run     # builds web → out/, builds Go, serves http://localhost:8080
```

Or via Docker (mirrors the Cloud Run build exactly):

```bash
make docker
docker run --rm -p 8080:8080 -e PORT=8080 paylink
```

Expected at `http://localhost:8080`:
- `/` → a hello-world page that fetches and shows `{"ok":true}`
- `/api/health` → `{"ok":true}` (`Content-Type: application/json`)
- any unknown route → falls back to the SPA `index.html`

## Frontend dev (hot reload)

For iterating on the UI without rebuilding `out/` each change, run the Next dev
server and the Go API side by side. In dev, `next.config.ts` proxies `/api/*`
to the Go server, so relative paths still work.

```bash
make web        # once — so web/out exists to satisfy go:embed
make dev-api    # terminal 1 — Go API on :8080
make dev-web    # terminal 2 — Next dev on :3000 (/api proxied to :8080)
# develop at http://localhost:3000
```

## Tests

```bash
make test       # go test ./cmd/... ./internal/...
```

## Deploy to Cloud Run

A `Dockerfile` in the repo root means `--source .` builds with it via Cloud Build.

```bash
gcloud config set project paylink-dev
gcloud services enable run.googleapis.com cloudbuild.googleapis.com   # one-time

make deploy
# == gcloud run deploy paylink \
#      --source . --project=paylink-dev --region=asia-southeast1 --allow-unauthenticated
```

(Project / region / service are overridable: `make deploy GCP_PROJECT=… REGION=… SERVICE=…`.)

Cloud Build runs the two-stage Dockerfile, pushes the image, and Cloud Run prints
a `https://paylink-…-as.a.run.app` URL serving the same hello-world page and a
healthy `/api/health`.
