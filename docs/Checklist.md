# Pre-Flight Checklist — "Settled"

> Complete everything here **before** opening Claude Code, so the build session never stalls waiting on a key, account, or faucet.

---

## ⏰ FIRST: lock your deadline
- [ ] **My 48h deadline is: `____________` (exact date + time).** Write it here now. Everything else is moot if you submit at hour 49.

---

## 🚰 Test funds — DO THIS FIRST (faucets are slow & rate-limit)
You **cannot prove it works** without testnet USDC to pay yourself. Start the faucets dripping while you set up everything else.

- [ ] Create a **throwaway MetaMask wallet** (never use one holding real funds)
- [ ] **Add the Base Sepolia network** to MetaMask (chainId `84532`)
- [ ] Get **Base Sepolia ETH** for gas — use the **Coinbase Developer Platform faucet** (Alchemy's may require you to hold mainnet ETH)
- [ ] Get **Base Sepolia USDC** from the **Circle faucet** (`faucet.circle.com`) — grab a chunk, they throttle
- [ ] **Import the USDC token** in MetaMask (paste the contract address) — funds won't show otherwise
- [ ] **Verify funds landed** on `sepolia.basescan.org` (search your address) — not just MetaMask
- [ ] Note: testnet USDC must sit in the wallet that will *send* the payment; the request recipient is whatever address you watch (self-send is fine for testing)

---

## 🔑 Accounts & keys
- [ ] **Alchemy** account → create an app on **Base Sepolia** network → copy the API key
- [ ] **GCP project** created, billing enabled, project ID noted
- [ ] **GitHub** repo created (public, empty), cloned locally
- [ ] `gcloud` CLI installed + `gcloud auth login`
- [ ] `gcloud auth application-default login` (so Claude Code can test Firestore locally)

---

## ☁️ GCP setup (don't skip the Firestore DB creation)
- [ ] Enable APIs: `gcloud services enable run.googleapis.com cloudbuild.googleapis.com firestore.googleapis.com`
- [ ] **Create the Firestore database** (not just enable the API):
      `gcloud firestore databases create --location=<region> --type=firestore-native`
- [ ] ⚠️ **Firestore location is permanent** — set it to match your Cloud Run region, get it right the first time

---

## ⚙️ Local environment
- [ ] **Go** installed (`go version`)
- [ ] **Node 20 LTS** installed (`node -v`) — not 18.0, Next.js is picky
- [ ] Docker optional — `gcloud run deploy --source .` lets Cloud Build handle it

---

## 🔒 Repo & secret hygiene
- [ ] `.gitignore` with `.env`, `node_modules`, Go build artifacts — **before first commit**
- [ ] Alchemy key lives in `.env` (local) + `--set-env-vars` (deploy) — **never committed**
- [ ] Tell Claude Code: **commit at each milestone, do NOT squash** — "real commit history" is graded

---

## 🗂️ Decisions to lock (so Claude Code doesn't guess)
- [ ] Product name (keep "Settled" or rename now, not halfway through)
- [ ] GCP region picked and reused everywhere (e.g. `us-central1`, or `asia-southeast1` for Indonesia)
- [ ] Confirm: Base Sepolia, USDC, single chain — in the PRD, don't let it drift

---

## 🚀 How to drive Claude Code
- [ ] Feed it `PRD-Settled.md` up front
- [ ] First instruction: **hello-world that deploys to Cloud Run before any features** — de-risk the live link in hour 1
- [ ] Follow §11 build order; **pause after deploy works and open the live URL yourself**
- [ ] Watch the Alchemy matching logic for the **6-decimals bug** — your real risk *and* your README AI story
- [ ] At the hard part (chain matching): have it **log the raw Alchemy JSON first**, inspect the real shape together, *then* write the matcher

---

## ✅ Final sanity before kickoff
- [ ] Re-read §13 Definition of Done in the PRD — build toward it
- [ ] Have a screen recorder ready (Loom or anything) for the walkthrough
- [ ] Set a **soft alarm at hour 7** — if Alchemy matching is still fighting you, switch to the **paste-tx-hash fallback** and keep shipping