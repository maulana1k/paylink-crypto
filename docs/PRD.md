# PRD — "PayLink": Crypto Payment Requests


## 1. One-liner

A zero-signup tool to **request a crypto payment via a shareable link, and automatically know when it's been paid** — verified directly against the blockchain.

**The one job it does well:** turn "did they pay me yet?" from manually refreshing a block explorer into an automatic ✅.

---

## 2. Who it's for & why

- **For:** crypto freelancers, degens, anyone receiving USDC who currently confirms payment by squinting at Basescan.
- **The pain:** sending crypto is solved. *Confirming receipt* is not — you paste your address in a DM, then babysit a block explorer.
- **Why build it despite alternatives:** Request Finance / Coinbase Commerce exist but are heavy — accounts, KYC, fees, dashboards. This is link-and-go: no signup, no fees, open and done.

---

## 3. Scope

### In scope (MVP — ship this)
1. **Create request:** label + amount → generates a shareable link + QR.
2. **Share/pay page:** shows amount, recipient address, copy button, and an EIP-681 QR that prefills the transfer in the payer's wallet.
3. **Auto-detect payment:** status flips `pending → paid` automatically, verified on-chain.
4. **Single chain, single token:** USDC on **Base Sepolia** (testnet).

### Explicitly out of scope (state this in README — it's graded)
- Multi-chain / multi-token → *assumption: validate demand before adding complexity.*
- User accounts / login → *the whole point is zero-signup.*
- Notifications, refunds, fiat conversion, invoicing → *out of the "one job."*
- Production-grade confirmation depth → *testnet demo treats first-seen transfer as paid; mainnet would wait N confirmations.*

---

## 4. Architecture

### Topology — single Cloud Run service
- One Go binary serves **both** the JSON API (`/api/*`) and the static-exported Next.js frontend (everything else).
- Frontend calls the API **same-origin** → no CORS, no second service, no cross-service env wiring.
- One `gcloud run deploy`. One URL.

```
                 ┌─────────────────────────────────────┐
   Browser ───►  │   Cloud Run (single Go service)      │
                 │                                       │
                 │   /api/*   → Go handlers              │
                 │   /*       → embedded Next static     │
                 │                                       │
                 │   ┌──────────┐      ┌──────────────┐  │
                 │   │ Firestore│      │ Alchemy RPC  │  │
                 │   │ (requests)│     │ (Base Sepolia)│ │
                 │   └──────────┘      └──────────────┘  │
                 └─────────────────────────────────────┘
```

### Chain verification — LAZY / on-demand (no background worker)
**Critical design decision:** Cloud Run scales to zero, so a background polling loop gets killed when the instance idles. Instead:

- When the status page loads (and on a ~6s client poll), it calls `GET /api/requests/:id`.
- The Go handler queries the chain **right then** via Alchemy `alchemy_getAssetTransfers`, filtered to the recipient address + USDC contract, from `createdBlock` onward.
- If a transfer matching `amountRaw` is found → update Firestore `status=paid`, store `txHash`, return it.
- Status is effectively *computed live from chain whenever someone looks.*

> README line to use: *"Chose on-demand verification over a background poller because Cloud Run scales to zero — background loops don't survive that."*

### Amount-matching trick (avoids memos/references)
- User requests `25` USDC → system actually requests a **unique tiny suffix** in the low decimals, e.g. `25.0073`.
- Now matching an incoming transfer by exact amount is unambiguous, no on-chain memo needed.
- This is also where the **decimals edge case** lives: USDC = **6 decimals**, so `25.0073` → `amountRaw = "25007300"`. (See AI-usage note in §9 — this is the bug to document.)
- **Match on the raw integer value, never the float.** Alchemy returns both a human-readable `value` (a float — *lossy*) and `rawContract.value` (hex base units — *exact*). Compare `rawContract.value` against `amountRaw`. Matching on the float will eventually mismatch on rounding — don't.

---

## 5. Tech stack

| Layer       | Choice                                                 | Notes                                                            |
| ----------- | ------------------------------------------------------ | ---------------------------------------------------------------- |
| Backend     | Go (stdlib `net/http` or `chi`)                        | serves API + static files                                        |
| Frontend    | Next.js (App Router) + TS + Tailwind                   | `output: 'export'` (static)                                      |
| DB          | Firestore (Native mode)                                | persists across cold starts; ADC auth on Cloud Run, no key files |
| Chain reads | Alchemy free tier, `alchemy_getAssetTransfers`         | returns *parsed* ERC-20 transfers — no manual log decoding       |
| QR          | EIP-681 URI (`ethereum:<usdc>@<chainId>/transfer?...`) | wallets prefill the transfer; fallback to plain-address QR       |
| Deploy      | Cloud Run (single service, `--source .` build)         | one command                                                      |

### Chain config (Base Sepolia → flip to mainnet later)
| Key                 | Base Sepolia (demo)                          | Base mainnet (flip)                          |
| ------------------- | -------------------------------------------- | -------------------------------------------- |
| chainId             | `84532`                                      | `8453`                                       |
| USDC contract       | `0x036CbD53842c5426634e7929541eC2318f3dCF7e` | `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913` |
| RPC                 | Alchemy Base Sepolia                         | Alchemy Base Mainnet                         |
| Testnet USDC faucet | Circle faucet (link in README)               | n/a                                          |

---

## 6. Data model — Firestore collection `requests`

```
id            string     // nanoid, unguessable (link security = obscurity, OK for MVP)
label         string     // "design work"
recipient     string     // 0x... payee address
token         "USDC"
chainId       int        // 84532
amount        string     // "25.0007" (display, with unique suffix)
amountRaw     string     // "25000700" (6-decimal base units, used for matching)
createdBlock  int        // current block at creation — only scan transfers after this
status        "pending" | "paid"
txHash        string?    // filled when matched
createdAt     timestamp
```

`createdBlock` matters: it stops you from matching an unrelated *old* transfer to a reused address.

---

## 7. API

```
POST /api/requests
  body: { label: string, amount: number, recipient: string }
  - validates recipient is a 0x address
  - computes unique amount (random suffix in the low decimals, e.g. 25 -> 25.0073)
  - queries current block number, stores as createdBlock
  - writes to Firestore
  resp: { id, amount, recipient, chainId, eip681Uri }

GET /api/requests/:id
  - reads request from Firestore
  - if status == pending: query Alchemy getAssetTransfers (toAddress=recipient,
    contract=USDC, fromBlock=createdBlock, category=erc20),
    match rawContract.value == amountRaw (exact integer compare, NOT the float)
  - if match found: update status=paid + txHash, return updated
  resp: { id, label, amount, recipient, chainId, status, txHash?, eip681Uri }
```

Keep it to these two endpoints. No more.

---

## 8. Frontend pages (static-export friendly)

- `/` — create form (label, amount, recipient address). On submit → POST → redirect to status page.
- `/r?id=<id>` — **use a query param, not a `/r/[id]` dynamic segment.** Static export hates dynamic segments (needs build-time params); a query param keeps export clean. Shows amount, recipient + copy, QR, and live status badge. Client-polls `GET /api/requests/:id` every ~6s while pending.

Keep UI minimal and clean — you're a backend-strong candidate, don't sink hours into design. Tailwind, one accent color, mobile-friendly. Functional > fancy.

> Frontend calls the API with **relative paths** (`fetch('/api/requests')`) — same origin as the Go server, so no API base URL, no CORS config, nothing to set per environment.

---

## 9. AI-usage note (the "AI got it wrong, I caught it" story)

This is a graded README item and a core thing the job tests. Don't fabricate — you'll genuinely hit one of these. Most likely candidate:

> **AI wrote the amount-matching logic ignoring USDC's 6 decimals** (it assumed 18, the ERC-20 default it sees most in training data). A `25.0007` request became `25000700000000000000` instead of `25000700`, so no transfer ever matched and status stayed `pending` forever. Caught it by logging the raw on-chain transfer value next to my computed `amountRaw` and seeing the magnitude mismatch.

Alternative if you hit a different one: AI matching on amount only and **not verifying the recipient address** in the transfer (would mark paid on any USDC transfer of that amount anywhere). Document whichever actually bites you.

---

## 10. Deploy steps (GCP)

```bash
# one-time project setup
gcloud config set project <PROJECT_ID>
gcloud services enable run.googleapis.com cloudbuild.googleapis.com firestore.googleapis.com
gcloud firestore databases create --location=<region> --type=firestore-native

# grant Cloud Run runtime SA Firestore access (usually default compute SA)
# roles/datastore.user

# deploy (Dockerfile in repo root, two-stage: node build → go build)
gcloud run deploy settled \
  --source . \
  --region=<region> \
  --allow-unauthenticated \
  --set-env-vars=ALCHEMY_API_KEY=<key>,CHAIN_ID=84532
```

> Better practice (mention in README, do if time): put `ALCHEMY_API_KEY` in Secret Manager instead of an env var.

**Dockerfile:** two-stage —
1. `node` stage: `npm ci && npm run build` → produces Next `out/`.
2. `golang` stage: copy `out/` in, `go:embed` it (or copy into image), build static binary.
3. Final slim image runs the Go binary; Go serves `/api/*` + static files with SPA fallback to `index.html`.

---

## 11. Build order / timeline (~10h)

| Hrs  | Task                                                                                                | De-risks                                           |
| ---- | --------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| 0–1  | Repo init, scaffold Next + Go, **deploy a hello-world to Cloud Run FIRST**                          | kills the "live link broken at the end" risk early |
| 1–3  | Go: Firestore setup, `POST /api/requests`, unique-amount + createdBlock logic                       | core backend                                       |
| 3–6  | Go: `GET /api/requests/:id` + Alchemy getAssetTransfers matching                                    | the hard part                                      |
| 6–8  | Next: create form, `/r` status page, QR, client poll                                                | frontend                                           |
| 8–9  | Wire static export into Go, full deploy, **end-to-end test a real testnet payment on the LIVE url** | proof it works                                     |
| 9–10 | README + Loom + buffer for the thing that breaks                                                    | submission                                         |

**Commit as you go — real, messy, human history.** They asked for it on purpose. Don't squash.

---

## 12. README checklist (Owen's exact questions — pre-thought answers)

- **What it is / how to run:** §1 + run steps from §10.
- **Who it's for / the one job:** §2.
- **Why this problem / worth solving:** §2 — confirming receipt is the unsolved annoyance.
- **What's out there / why anyway:** Request Finance & Coinbase Commerce exist but heavy (accounts/KYC/fees); this is zero-signup link-and-go.
- **In scope / out / why:** §3.
- **Where you didn't have answers / assumptions:** exact-amount matching is enough for MVP; production needs a unique memo/reference to disambiguate identical amounts; testnet treats first-seen transfer as paid, mainnet needs N confirmations.
- **3 questions you'd ask a real user:**
  1. Do you reuse one receiving address, or want a fresh one per request?
  2. How do you handle two people owing you the exact same amount?
  3. Would you trust an auto-detected ✅, or want a manual "mark as paid" override?
- **How you'd know it's working / next:** metric = % of requests that reach `paid` *without the creator opening a block explorer*. Next: mainnet flip, multi-token, optional email/webhook on payment, confirmation-depth config.

---

## 13. Definition of done (from Owen — verify before sending)
- [ ] Live Cloud Run URL opens and works
- [ ] Repo runs from the README
- [ ] Real testnet payment flips status to paid (shown in Loom)
- [ ] Public GitHub repo, real commit history
- [ ] README covers all of §12
- [ ] AI-usage note (§9) with a real caught bug
- [ ] Submitted within the 48h window

---

## 14. Beyond MVP (v1.1)

> The MVP shipped fast. These additions deepen the *one job* and signal depth (web3, system design, GCP, taste) **without** diluting the focused-product story. Rules: each ships as its own commit, and you re-test the live URL after every one. If something gets risky, drop it — a working demo beats a broken feature.

### Build order (lowest risk first)
1. Chain-read caching → 2. Confirmation + over/underpayment states → 3. Cloud Scheduler sweep → 4. Basename/ENS resolution → 5. Link unfurl → 6. Polish pass.

---

### 14.1 Cache / rate-limit chain reads
**Why:** every 6s poll currently hits Alchemy; this protects the free tier and shows production thinking.
**Acceptance:**
- [ ] Per-request chain checks are throttled (e.g. don't re-query Alchemy more than once per ~5s for the same request, even under rapid polling).
- [ ] Cache the last-checked block / result in memory or Firestore; serve cached status between checks.
- [ ] Once a request is `paid`, no further chain calls are made for it.

### 14.2 Confirmation states + over/underpayment detection
**Why:** moves past the happy-path binary; shows you understand finality and edge cases.
**Acceptance:**
- [ ] Status model becomes `pending → detected (seen, low/0 conf) → confirmed (≥ N blocks)`. N is config (testnet can use 1–2).
- [ ] If the matched transfer amount ≠ requested `amountRaw`, surface it: `underpaid by X` / `overpaid by X` instead of a false ✅.
- [ ] UI reflects each state distinctly (e.g. "Detected, confirming…" then "Confirmed").

### 14.3 Cloud Scheduler sweep
**Why:** closes the documented "lazy-only verification advances only on view" gap; more GCP surface + system-design signal.
**Acceptance:**
- [ ] A `POST /api/sweep` endpoint that updates all `pending`/`detected` requests against the chain.
- [ ] Cloud Scheduler job hits it every 1 min (its minimum cadence).
- [ ] Endpoint is **protected** — not open to the public internet. Use Scheduler with an OIDC token, or a shared-secret header checked by the handler. Document which.
- [ ] Lazy on-read verification still works; the sweep is a proactive backup, not a replacement.

### 14.4 Basename / ENS resolution
**Why:** for a *Base* web3 shop, supporting Base's own identity primitive is a strong "knows the ecosystem" signal. Low risk, high on-brand value.
**Acceptance:**
- [ ] Create form accepts a name (`maulana.base.eth` or `name.eth`) **or** a raw `0x` address.
- [ ] Names resolve to a `0x` address; the resolved address is stored as `recipient` and shown to the user for confirmation ("paying to 0x… resolved from name").
- [ ] Invalid / unresolvable names show a clear error, not a silent failure.

> **Gotcha to flag for Claude Code:** identity lives on *mainnet* even though payment is on testnet. Resolve `.eth` against **Ethereum mainnet** ENS, and `.base.eth` against **Base mainnet** — not Base Sepolia. Use a separate read-only mainnet RPC (an Alchemy mainnet endpoint) for resolution only. The actual USDC transfer still happens on Base Sepolia.

### 14.5 Link unfurl / OG preview
**Why:** the product *is* a shareable link, and degen payments live in Telegram/Discord/DMs — a clean unfurl is high-leverage product sense.
**Acceptance:**
- [ ] When the `/r?id=<id>` link is shared, the unfurl shows request-specific text, e.g. *"Maulana is requesting 25 USDC — design work."*
- [ ] (Bonus) A dynamically generated OG image showing amount + label + status.

> **Architecture note for Claude Code:** the frontend is a static export, so it can't render per-request `<meta og:*>` tags on its own. Have the **Go server special-case the `/r` route**: fetch the request by `id`, inject per-request OG/Twitter meta tags into the served HTML, then return it (other routes still serve the static files unchanged). The bonus OG *image* can be a small Go handler that renders an SVG→PNG per request. Don't blindly serve static index.html for `/r` if you want the unfurl.

### 14.6 Taste polish
**Why:** the JD explicitly grades taste; cheap to win.
**Acceptance:**
- [ ] Clean loading / empty / error states everywhere (invalid address, request not found, network error).
- [ ] Mobile-first layout; QR and copy button work well on a phone.
- [ ] A subtle, satisfying "paid" confirmation moment (tasteful, not spammy).

---

## 15. Roadmap — deliberately NOT building (document, don't ship)

Listing these in the README shows the same judgment as building them, without the risk or scope-dilution:
- **Multi-chain / multi-token** — config-driven chain + token registry.
- **Accounts / creator dashboard** — would trade away the zero-signup value; could be a lightweight "my requests" via browser-stored IDs instead.
- **Fiat conversion / on-ramp.**
- **Payment webhooks / email notifications** — so the creator can close the tab.
- **AI smart-request parsing** — natural language ("ask Andi for 50 for the logo") → label + amount via an LLM. On-brand for an AI-forward shop; left out of v1.1 to avoid an extra dependency, noted as a clear next step.

> When you ship any of §14, move it out of the README's "what's next" and into a short **"Shipped beyond MVP"** note — demonstrates iteration velocity (their "bias to action" value).