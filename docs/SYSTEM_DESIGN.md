# System Design — "Settled"

A zero-signup tool to **request a USDC payment via a shareable link and automatically detect when it's been paid**, verified directly against the blockchain.

---

## 1. Goals & non-goals

**Goals**
- Create a payment request and get a shareable link + QR.
- Automatically reflect payment status by reading the chain — no manual "mark as paid".
- Be trivially deployable (single service) and have zero per-user setup (no accounts).

**Non-goals (v1)**
- Multi-chain / multi-token, accounts, notifications, refunds, fiat conversion, invoicing.
- Production-grade confirmation depth (testnet treats first-seen transfer as paid).

---

## 2. High-level architecture

Single Cloud Run service. One Go binary serves both the JSON API and the static-exported Next.js frontend, so the browser only ever talks to one origin — no CORS, no second service, no cross-service config.

```
                    ┌───────────────────────────────────────────┐
   Browser ───────► │            Cloud Run (single service)       │
   (same origin)    │                                             │
                    │   Go HTTP server                            │
                    │   ├── /api/*  → JSON handlers                │
                    │   └── /*      → embedded Next.js static     │
                    │                                             │
                    │        │                    │               │
                    │        ▼                    ▼               │
                    │   ┌──────────┐        ┌──────────────┐      │
                    │   │ Firestore │        │  Alchemy RPC │      │
                    │   │ (requests)│        │ (Base Sepolia)│     │
                    │   └──────────┘        └──────────────┘      │
                    └───────────────────────────────────────────┘
```

**Why single-service:** simplest thing that works on a serverless platform. No CORS, one URL, one deploy, one place to break. The Go binary embeds the built frontend (`go:embed`) and serves it with an SPA fallback to `index.html`.

---

## 3. Components

| Component                     | Responsibility                                                                                                                                     |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Go HTTP server**            | Serves API + static frontend. Owns all business logic.                                                                                             |
| **Request store (Firestore)** | Persists payment requests. Serverless, survives Cloud Run cold starts, no connection pooling, authenticates via the runtime service account (ADC). |
| **Chain reader (Alchemy)**    | Read-only access to Base Sepolia. Uses `alchemy_getAssetTransfers` to fetch *parsed* ERC-20 transfers, avoiding manual event-log decoding.         |
| **Next.js frontend**          | Two screens: create-request form and a status/share page. Static-exported, served by Go.                                                           |

---

## 4. Payment verification — lazy / on-demand

**Decision: verify on read, not via a background worker.**

Cloud Run scales to zero, so a long-running background poller would be killed when the instance idles. Instead, verification happens whenever someone looks at a request:

```
GET /api/requests/:id
  1. Load request from Firestore.
  2. If status == "paid": return as-is.
  3. If status == "pending":
       a. Call Alchemy getAssetTransfers:
            toAddress   = request.recipient
            contract    = USDC (Base Sepolia)
            fromBlock   = request.createdBlock
            category    = erc20
       b. Look for a transfer whose rawContract.value == request.amountRaw
          (exact integer compare — NEVER the float `value` field).
       c. On match: persist status="paid" + txHash, return updated.
       d. No match: return pending.
```

The status page client-polls this endpoint every ~6s while pending, so the user sees the flip to ✅ within seconds of paying — without any server-side background process.

**Trade-off:** verification only advances when someone is looking. Acceptable for v1 (the person waiting on payment *is* looking). A future `/sweep` endpoint triggered by Cloud Scheduler (1-min cadence) could update requests proactively.

---

## 5. Disambiguation: the unique-amount trick

Two requests for the same round amount (e.g. both "25 USDC") to the same address are indistinguishable on-chain without a memo. Solution: append a small random suffix in the low decimals at creation time.

```
requested: 25 USDC  →  stored amount: 25.0073  →  amountRaw: "25007300"
```

USDC has **6 decimals**, so the human amount × 10^6 gives the base-unit integer used for matching. This integer is what's compared against `rawContract.value` from the chain.

> This 6-decimals conversion is the most error-prone line in the system (the ERC-20 default many tools assume is 18). It must be unit-tested.

---

## 6. Data model — Firestore `requests`

```
id            string     // nanoid, unguessable; link security relies on this for v1
label         string     // free text, e.g. "design work"
recipient     string     // 0x... payee address (validated on create)
token         "USDC"
chainId       int        // 84532 (Base Sepolia)
amount        string     // display value with unique suffix, e.g. "25.0073"
amountRaw     string     // base-unit integer, e.g. "25007300" (matching key)
createdBlock  int        // chain block at creation; only transfers after this count
status        "pending" | "paid"
txHash        string?    // populated on match
createdAt     timestamp
```

`createdBlock` prevents matching an unrelated *older* transfer when an address is reused.

---

## 7. API contract

```
POST /api/requests
  req:  { label: string, amount: number, recipient: string }
  - validate recipient is a well-formed 0x address
  - compute unique amount + amountRaw (× 10^6)
  - read current block → createdBlock
  - write request to Firestore
  res:  { id, amount, recipient, chainId, eip681Uri }

GET /api/requests/:id
  - load + lazily verify (see §4)
  res:  { id, label, amount, recipient, chainId, status, txHash?, eip681Uri }
```

Frontend uses **relative paths** (`fetch('/api/...')`) — same origin, so no base URL or CORS handling anywhere.

---

## 8. Frontend

- `/` — create form (label, amount, recipient). On submit → POST → redirect to status page.
- `/r?id=<id>` — uses a **query param**, not a `/r/[id]` dynamic segment, because Next static export requires build-time params for dynamic segments. Renders amount, recipient (with copy), an **EIP-681 QR** (`ethereum:<usdc>@<chainId>/transfer?address=<recipient>&uint256=<amountRaw>`) so wallets prefill the transfer, and a live status badge that polls every ~6s.

---

## 9. Deployment

- **Build:** two-stage Docker — Node stage builds Next (`output: 'export'` → `out/`); Go stage embeds `out/` and compiles a static binary.
- **Deploy:** `gcloud run deploy settled --source . --region=<region> --allow-unauthenticated --set-env-vars=ALCHEMY_API_KEY=...,CHAIN_ID=84532`
- **Auth:** Cloud Run runtime service account accesses Firestore via ADC — no key files. Needs `roles/datastore.user`.
- **Secrets:** env var for v1; Secret Manager noted as the production upgrade.

---

## 10. Security & assumptions

- **No auth.** Request links are unguessable IDs (capability URLs). Anyone with the link can view a request — acceptable for v1, not a sensitive-data product.
- **Read-only chain access.** The app never holds keys, never signs, never moves funds. Zero custody risk.
- **Trust boundary:** the recipient address is supplied by the creator; the app doesn't verify ownership of it (the creator pays themselves the consequences of a typo). Documented assumption.
- **Confirmations:** testnet treats first-seen transfer as paid. Mainnet would require N block confirmations before flipping status.

---

## 11. Known limitations / next steps

- Lazy verification only advances on view → add Cloud Scheduler `/sweep`.
- Identical-amount collisions are mitigated, not eliminated → a proper memo/reference field for production.
- Single chain/token → config-driven multi-chain, multi-token.
- Optional payment webhook/email so the creator doesn't have to keep the page open.
- Mainnet flip: chainId + USDC contract + RPC endpoint, plus confirmation-depth handling.