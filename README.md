# paylink

Request a USDC payment with a shareable link, and let the page tell you the moment it's paid. No signup, no fees. It checks the chain directly instead of making you babysit a block explorer.

Live demo: https://paylink-183820388674.asia-southeast1.run.app

For the full product and architecture notes, see [`docs/PRD.md`](docs/PRD.md) and [`docs/SYSTEM_DESIGN.md`](docs/SYSTEM_DESIGN.md).

## What it does

1. You create a request with a label, an amount, and your address. You get back a shareable link and a QR code.
2. You send the link to whoever owes you. They can scan the QR (their mobile wallet prefills the USDC transfer) or, on desktop, hit "Pay with wallet", which fires the same transfer through their browser wallet and switches it to Base Sepolia for them.
3. The status page flips itself from pending to paid once the transfer lands on-chain. Nobody has to refresh a block explorer.

It runs on USDC on Base Sepolia (testnet, chain id 84532).

## Who it's for, and the one job

It's for crypto freelancers, or anyone who gets paid in USDC and currently confirms a payment by dropping their address in a DM and then refreshing Basescan until the money shows up.

The one job: turn "did they pay me yet?" into something that answers itself.

## Why build it when Request Finance and Coinbase Commerce exist

Those tools solve invoicing well, but they're heavy: accounts, KYC, fees, dashboards. Sending crypto is already a solved problem. The part that's still annoying is *confirming you received it* without all that ceremony. paylink does only that one thing, and you don't sign up for anything.

## Try it (testnet)

1. Open the [live demo](https://paylink-183820388674.asia-southeast1.run.app) and create a request using your own Base Sepolia wallet address as the recipient.
2. Get test USDC from the [Circle faucet](https://faucet.circle.com) (pick Base Sepolia), plus a little Base Sepolia ETH for gas.
3. Pay it. On desktop, click "Pay with wallet" and it handles the network switch and fills in the amount. Or scan the QR with a mobile wallet and send the exact amount shown (for example `1.0671`).
4. The status page moves to confirmed within about 6 seconds and links to the transaction.

One gotcha: a scanned EIP-681 QR does not switch networks for you in MetaMask mobile. If your wallet is on Ethereum mainnet it'll read the token as "Unknown" and ask for mainnet gas you don't have. Switch to Base Sepolia before you scan. The desktop "Pay with wallet" button does the switch itself.

## Architecture

```
Browser -> Cloud Run (single Go service)
             |-- /api/*  -> Go JSON handlers -> Firestore (requests)
             |                                -> Alchemy RPC (Base Sepolia)
             |-- /*      -> embedded Next.js static export (go:embed)
```

One Go binary serves both the JSON API and the static Next.js export, from the same origin, so there's no CORS to deal with. One image, one URL, one deploy.

Two decisions worth explaining:

Verification is lazy. Cloud Run scales to zero, so a long-running background poller would just get killed when the instance idles. Instead, `GET /api/requests/{id}` reads the chain on the spot via Alchemy `getAssetTransfers`, and the status page polls that every ~6s while a request is pending. Status is always computed from the chain when someone actually looks.

Payments are matched by amount. Two requests for "25 USDC" to the same address look identical on-chain, and a plain ERC-20 transfer has no memo field. So I append a small random suffix in the low decimals (`25` becomes something like `25.0073`) and match an incoming transfer by its exact value.

## API

```
POST /api/requests   { label, amount, recipient } -> { id, amount, recipient, chainId, eip681Uri }
GET  /api/requests/{id}                            -> { id, label, amount, recipient, chainId, status, txHash?, delta?, eip681Uri }
```

## Layout

```
embed.go              # go:embed all:web/out, exposes the built frontend
cmd/server/main.go    # entrypoint: config, Firestore + chain clients, graceful shutdown
internal/config/      # env-driven config
internal/store/       # Request type, nanoid IDs, Firestore persistence
internal/payments/    # unique-amount + amountRaw, integer math, unit-tested
internal/chain/       # Alchemy JSON-RPC reader and EIP-681 URI builder
internal/httpapi/     # router, handlers, static SPA, middleware, tests
web/                  # Next.js (App Router, TS, Tailwind), output: 'export'
```

## Prerequisites

- Go 1.26+, Node 20+ / npm (CI and the Docker build run Node 24), Docker, gcloud SDK
- An Alchemy API key for Base Sepolia
- A GCP project with Firestore in Native mode

## Run locally

One-time setup:

```bash
gcloud auth application-default login                 # ADC for Firestore, no key files
gcloud firestore databases create \
  --location=asia-southeast1 --type=firestore-native  # once per project

export GCP_PROJECT=paylink-dev
export ALCHEMY_API_KEY=<your-key>
```

For hot-reload dev, two terminals (the Next dev server proxies `/api` to the Go server):

```bash
make web        # once, so web/out exists for go:embed
make dev-api    # terminal 1, Go API on :8080
make dev-web    # terminal 2, Next dev on :3000
# open http://localhost:3000
```

Or run the production binary, which serves everything on :8080:

```bash
make build && make run
```

## Tests

```bash
make test       # go test ./cmd/... ./internal/...
```

Handler tests use in-memory fakes for Firestore and the chain, so they don't touch the network. `internal/payments` has the 6-decimals unit test.

## Deploy to Cloud Run

There's a `Dockerfile` in the repo root, so `--source .` builds it through Cloud Build.

```bash
gcloud config set project paylink-dev
gcloud services enable run.googleapis.com cloudbuild.googleapis.com firestore.googleapis.com

make deploy ALCHEMY_API_KEY=<your-key>
# runs: gcloud run deploy paylink --source . --project=paylink-dev --region=asia-southeast1 \
#         --allow-unauthenticated \
#         --set-env-vars=ALCHEMY_API_KEY=...,CHAIN_ID=84532,GCP_PROJECT=paylink-dev
```

The Cloud Run service account needs `roles/datastore.user` for Firestore. In production I'd put the Alchemy key in Secret Manager rather than an env var.

### Proactive sweep (optional)

Lazy verification only advances a request when someone opens it. `POST /api/sweep` re-checks every non-terminal request so status still moves when nobody's watching. It's guarded by a shared secret (`SWEEP_TOKEN`) and is disabled when that's empty. Wire it to Cloud Scheduler at its 1-minute minimum:

```bash
make deploy ALCHEMY_API_KEY=<key> SWEEP_TOKEN=<token>

gcloud scheduler jobs create http paylink-sweep \
  --location=asia-southeast1 --schedule="* * * * *" \
  --uri=https://<service-url>/api/sweep --http-method=POST \
  --headers=X-Sweep-Token=<token>
```

In production I'd use an OIDC token (`--oidc-service-account-email`) instead of a shared secret. Lazy on-read verification keeps working regardless; the sweep is just a backup.

## How I used AI, and the bug I caught

I had AI write the amount-matching logic, and it assumed 18 decimals, which is the ERC-20 default it sees most. USDC has 6. So a `25.0073` request turned into `25007300000000000000` instead of `25007300`, no transfer ever matched, and requests sat at pending forever. I found it by logging the raw on-chain `rawContract.value` next to my computed `amountRaw` and noticing the magnitudes were way off. The fix was to keep all amount math as integers at 6 decimals, match against `rawContract.value` rather than a float, and pin it with a unit test in `internal/payments/amount_test.go`.

## Assumptions and open questions

- Exact-amount matching is good enough for an MVP. A production version would add a real memo or reference so two people who owe the same amount can be told apart.
- Confirmation depth is configurable (`CONFIRMATIONS`, default 2 on testnet). Mainnet would want a higher number for finality.
- The creator gives their own recipient address and the app doesn't verify they own it. A typo is on them.
- Link security comes from unguessable IDs (capability URLs). There are no accounts, which is the point.

Out of scope for v1: multi-chain and multi-token, accounts and login, notifications, refunds, fiat conversion, invoicing.

## Three questions I'd ask a real user

1. Do you reuse one receiving address, or want a fresh one per request?
2. How do you currently tell apart two people who owe you the same amount?
3. Would you trust an auto-detected payment, or do you want a manual "mark as paid" override?

## What I added after the core loop worked

Once the basic create-share-confirm flow was solid, I went a bit deeper on the same one job rather than adding new ones:

- A short in-memory cache on chain reads, so the ~6s polling doesn't hammer Alchemy. Confirmed requests stop hitting the chain at all.
- Confirmation states and over/underpayment. Status goes pending, then detected, then confirmed once it has enough block confirmations, and a wrong amount shows as underpaid or overpaid by X rather than a false confirmation. (Matching is exact-amount only; the over/under case is best-effort for when a payer drops the suffix. A real memo solves it properly.)
- The proactive sweep described above.
- ENS names. You can pay to `alice.eth`, resolved on Ethereum mainnet since ENS lives on mainnet even though the payment is on Base Sepolia.
- Link previews. The Go server injects per-request Open Graph and Twitter meta into `/r`, so a shared link unfurls with the amount and label in Telegram, Discord, and DMs.
- A one-click desktop "Pay with wallet" button. It builds the EIP-681 transfer calldata and sends it through the browser wallet with `eth_sendTransaction`, switching to (or adding) Base Sepolia along the way. No QR, no typing the amount, no token import. It only appears when a browser wallet is present, so the mobile QR flow stays clean.
- A visual pass: a light editorial theme across the landing, create, and status pages, a styled QR, a side-by-side create and pay layout, sensible loading and error states, and polling that survives a transient network blip.

## What I'd do next

- Multi-chain and multi-token, driven by a config registry of chains and tokens.
- A lightweight "my requests" list stored in the browser, instead of full accounts, so the zero-signup tradeoff stays.
- Fiat conversion or an on-ramp.
- Payment webhooks or email, so the creator can close the tab and still get notified.
- Natural-language request creation ("ask Andi for 50 for the logo") parsed into a label and amount. Left out of v1 to avoid the extra dependency.

## How I'd know it's working

The metric that matters is the share of requests that reach confirmed without the creator ever opening a block explorer. That's the whole point of the product. Moving to mainnet is config only: chain id, USDC contract, RPC, and confirmation depth.
