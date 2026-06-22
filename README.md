# paylink

> Request crypto, know when it's settled — a zero-signup tool to request a USDC
> payment via a shareable link and automatically detect when it's been paid,
> verified directly against the blockchain.

**▶ Live demo:** https://paylink-183820388674.asia-southeast1.run.app

See [`docs/PRD.md`](docs/PRD.md) and [`docs/SYSTEM_DESIGN.md`](docs/SYSTEM_DESIGN.md)
for the full product and architecture spec.

## What it does

1. Create a request (label + amount + your address) → get a shareable link + QR.
2. Share the link. The payer either **scans the EIP-681 QR** (a mobile wallet prefills the
   USDC transfer) or clicks **Pay with wallet** on desktop, which fires the same transfer
   through an injected wallet (MetaMask) — auto-switching to Base Sepolia, no token import
   needed.
3. The status page auto-flips `pending → paid` once the payment lands on-chain — no
   refreshing a block explorer.

USDC on **Base Sepolia** (testnet, chainId 84532). No accounts, no fees.

## Why it exists

- **Who it's for:** crypto freelancers and anyone receiving USDC who currently
  confirms a payment by pasting their address in a DM and then babysitting a block
  explorer.
- **The one job:** turn *"did they pay me yet?"* from manually refreshing Basescan
  into an automatic ✅.
- **What's out there / why build it anyway:** Request Finance and Coinbase Commerce
  solve this but are heavy — accounts, KYC, fees, dashboards. Sending crypto is a
  solved problem; *confirming receipt* without all that ceremony isn't. paylink is
  link-and-go: no signup, no fees, open and done.

## Try it (testnet)

1. Open the [live demo](https://paylink-183820388674.asia-southeast1.run.app) and
   create a request with **your own** Base Sepolia wallet address as the recipient.
2. Grab test USDC from the [Circle faucet](https://faucet.circle.com) (select Base
   Sepolia) and a little Base Sepolia ETH for gas.
3. Pay it: on desktop click **Pay with wallet** (one click — it switches the network and
   prefills everything), or scan the QR with a mobile wallet and send the **exact displayed
   amount** (e.g. `1.0671`) to the address shown.
4. Watch the status page flip ⏳ → ✅ within ~6s, with a link to the transaction.

> **Switch to Base Sepolia first.** A scanned EIP-681 QR does **not** auto-switch the
> network in MetaMask mobile — if the wallet is on Ethereum mainnet it shows the token as
> "Unknown" and asks for mainnet ETH gas you don't have. Select **Base Sepolia** before
> scanning. The desktop **Pay with wallet** button handles the switch for you.

## Architecture

```
Browser ─► Cloud Run (single Go service)
            ├── /api/*  → Go JSON handlers ─► Firestore (requests)
            │                              └─► Alchemy RPC (Base Sepolia)
            └── /*      → embedded Next.js static export (go:embed)
```

One Go binary serves both the JSON API and the embedded Next export, same-origin
(no CORS). One image, one URL, one deploy.

### Two ideas worth calling out

- **Lazy / on-demand verification.** Cloud Run scales to zero, so a background
  poller would be killed when the instance idles. Instead, `GET /api/requests/{id}`
  queries the chain *right then* via Alchemy `getAssetTransfers`; the status page
  polls it every ~6s while pending. Status is computed live from chain whenever
  someone looks.
- **Unique-amount matching.** Two requests for "25 USDC" to the same address are
  indistinguishable on-chain. We append a small random suffix in the low decimals
  (e.g. `25 → 25.0073`) so an incoming transfer matches by exact amount, no memo
  needed.

## API

```
POST /api/requests   { label, amount, recipient } → { id, amount, recipient, chainId, eip681Uri }
GET  /api/requests/{id}                            → { id, label, amount, recipient, chainId, status, txHash?, delta?, eip681Uri }
```

## Layout

```
embed.go              # //go:embed all:web/out → exposes the built frontend
cmd/server/main.go    # entrypoint: config, Firestore + chain clients, graceful shutdown
internal/config/      # env-driven Config
internal/store/       # Request type, nanoid IDs, Firestore persistence
internal/payments/    # unique-amount + amountRaw (integer math, unit-tested)
internal/chain/       # Alchemy JSON-RPC reader + EIP-681 URI builder
internal/httpapi/     # router, handlers, static SPA, middleware, tests
web/                  # Next.js (App Router, TS, Tailwind) — output: 'export'
```

## Prerequisites

- Go 1.26+, Node 20+ / npm (CI and the Docker build use Node 24), Docker, gcloud SDK
- An Alchemy API key (Base Sepolia)
- A GCP project with Firestore (Native mode)

## Run locally

One-time setup:

```bash
gcloud auth application-default login                 # ADC for Firestore, no key files
gcloud firestore databases create \
  --location=asia-southeast1 --type=firestore-native  # once per project

export GCP_PROJECT=paylink-dev
export ALCHEMY_API_KEY=<your-key>
```

Then, for hot-reload dev (two terminals; `/api` is proxied to the Go server):

```bash
make web        # once — builds web/out so go:embed is satisfied
make dev-api    # terminal 1 — Go API on :8080
make dev-web    # terminal 2 — Next dev on :3000
# open http://localhost:3000
```

Or run the production binary (serves everything on :8080):

```bash
make build && make run
```

## Tests

```bash
make test       # go test ./cmd/... ./internal/...
```

Handler tests use in-memory fakes for Firestore and the chain, so they don't hit
the network. `internal/payments` has the mandated 6-decimals unit test.

## Deploy to Cloud Run

A `Dockerfile` in the repo root means `--source .` builds with it via Cloud Build.

```bash
gcloud config set project paylink-dev
gcloud services enable run.googleapis.com cloudbuild.googleapis.com firestore.googleapis.com

make deploy ALCHEMY_API_KEY=<your-key>
# == gcloud run deploy paylink --source . --project=paylink-dev --region=asia-southeast1 \
#      --allow-unauthenticated \
#      --set-env-vars=ALCHEMY_API_KEY=…,CHAIN_ID=84532,GCP_PROJECT=paylink-dev
```

The Cloud Run runtime service account needs `roles/datastore.user` to access
Firestore. (For production, prefer Secret Manager over an env-var API key.)

### Proactive sweep (optional)

Lazy verification only advances a request when someone views it. A `POST /api/sweep`
endpoint re-checks every non-terminal request so status moves even with nobody
watching. It's protected by a shared secret (`SWEEP_TOKEN`) and disabled when that
env var is empty. Wire it to Cloud Scheduler (1-min cadence, its minimum):

```bash
make deploy ALCHEMY_API_KEY=<key> SWEEP_TOKEN=<token>

gcloud scheduler jobs create http paylink-sweep \
  --location=asia-southeast1 --schedule="* * * * *" \
  --uri=https://<service-url>/api/sweep --http-method=POST \
  --headers=X-Sweep-Token=<token>
```

For production, prefer an OIDC token (`--oidc-service-account-email`) over a shared
secret. Lazy on-read verification still works; the sweep is just a backup.

## AI-usage note: the bug I caught

I had AI write the amount-matching logic and it assumed **18 decimals** (the
ERC-20 default it sees most), so a `25.0073` request became
`25007300000000000000` instead of `25007300` — USDC has **6 decimals**. No
transfer ever matched and status stayed `pending` forever. I caught it by logging
the raw on-chain `rawContract.value` next to my computed `amountRaw` and seeing
the magnitude mismatch. The fix: all amount math is integer-only at 6 decimals,
matched on `rawContract.value` (never the lossy float), and locked down by a unit
test in `internal/payments/amount_test.go`.

## Assumptions / where I didn't have answers

- Exact-amount matching is enough for the MVP; production would add a real
  memo/reference to disambiguate two people owing the identical amount.
- Confirmation depth is configurable (`CONFIRMATIONS`, default 2 on testnet);
  mainnet would raise it for stronger finality.
- The creator supplies their own recipient address; the app doesn't verify
  ownership of it (a typo is the creator's own risk).
- Link security relies on unguessable IDs (capability URLs). No accounts — that's
  the point.

**Out of scope (v1):** multi-chain / multi-token, accounts/login, notifications,
refunds, fiat conversion, invoicing.

## Three questions I'd ask a real user

1. Do you reuse one receiving address, or want a fresh one per request?
2. How do you handle two people owing you the exact same amount?
3. Would you trust an auto-detected ✅, or want a manual "mark as paid" override?

## Shipped beyond MVP (v1.1)

After the core loop worked, I deepened the *one job* without diluting the product:

- **Throttled chain reads** — a short in-memory cache so the ~6s status polling doesn't
  hammer Alchemy; confirmed requests stop hitting the chain entirely.
- **Confirmation states + over/underpayment** — `pending → detected → confirmed` (N-block
  finality, configurable), and a wrong amount surfaces `underpaid/overpaid by X` instead of a
  false ✅. *(Attribution is exact-amount only; over/under is best-effort for the "payer dropped
  the suffix" case — a real memo solves it for production.)*
- **Proactive sweep** — `POST /api/sweep` (shared-secret protected) + Cloud Scheduler, so status
  advances even when nobody's viewing.
- **ENS names** — pay to `alice.eth` (resolved on Ethereum mainnet, since identity lives on
  mainnet even though payment is on Base Sepolia) as well as a raw `0x` address.
- **Link unfurls** — the Go server injects per-request Open Graph / Twitter meta into `/r`, so a
  shared link previews "Requesting 25 USDC — design work" in Telegram/Discord/DMs.
- **One-click desktop pay** — a **Pay with wallet** button on the status page builds the EIP-681
  `transfer` calldata and fires it through an injected wallet (`eth_sendTransaction`), auto-switching
  (or adding) Base Sepolia. No QR, no manual amount entry, no token import — and it shows only when a
  browser wallet is present, so the mobile QR flow stays clean.
- **Taste pass** — an editorial light-theme redesign across landing / create / status (animated grid
  backdrop, fancy styled QR, side-by-side create + pay layout); clear loading/empty/error states,
  resilient polling that survives a transient network blip, mobile-friendly QR + copy, and a small
  confirmation moment.

## Roadmap — deliberately not building (yet)

Listing these shows the same judgment as building them, without the scope-dilution:

- **Multi-chain / multi-token** — a config-driven chain + token registry.
- **Accounts / creator dashboard** — would trade away the zero-signup value; a lightweight
  browser-stored "my requests" list is the better middle ground.
- **Fiat conversion / on-ramp.**
- **Payment webhooks / email** — so the creator can close the tab.
- **AI smart-request parsing** — natural language ("ask Andi for 50 for the logo") → label +
  amount via an LLM. On-brand for an AI-forward shop; left out of v1 to avoid the dependency.

## How I'd know it's working

**Success metric:** the share of requests that reach `confirmed` *without the creator
ever opening a block explorer* — that's the whole value proposition. The mainnet flip
(chainId + USDC contract + RPC + confirmation depth) is config-only; the rest of "what's
next" is in the roadmap above.
