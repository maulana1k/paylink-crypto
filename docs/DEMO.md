# Demo script — paylink Loom walkthrough

A repeatable, one-take script for recording the demo. Target length **~3 minutes**.

---

## Pre-flight (do this BEFORE hitting record)

- [ ] **Wallet ready on Base Sepolia.** MetaMask (extension for an all-laptop recording, or mobile for
      the QR shot) with its network already set to **Base Sepolia** — not Ethereum mainnet.
- [ ] **Funds:** a little **Base Sepolia ETH** for gas + some **test USDC** (Circle faucet,
      `faucet.circle.com`). Confirm both balances on `sepolia.basescan.org`.
- [ ] **Target URL open:** the [live demo](https://paylink-183820388674.asia-southeast1.run.app)
      (deploy first if the latest build isn't live) **or** `localhost:3000`.
- [ ] **One off-camera dry-run** of the full pay → confirm loop, so you know the timing and the wallet
      has enough gas.
- [ ] For a cleaner story, use a **different** address as the request recipient than the wallet you pay
      from (avoids the "Account 1 → Account 1" self-send look). Optional.

> ⚠️ **The #1 live-demo trap:** if the wallet is on Ethereum mainnet, a scanned QR shows the token as
> "Unknown" and demands mainnet gas. Be on **Base Sepolia** first. The **Pay with wallet** button
> switches the network for you — prefer it on desktop.

---

## Scene 1 — Landing (the pitch) · ~30s

Open `/`.

> "This is paylink — request crypto and know the exact second it's paid. No signup, no account, no fees."

- Scroll the hero, **How It Works** (Create → Share → Confirms itself), **Features**, and the dark
  **Built For Getting Paid** block.
- "Running on Base Sepolia testnet for the demo." Click **Create a link**.

## Scene 2 — Create a request · ~30s

On `/create` (form left, dark brand panel right):

> "Three fields, no wallet connection, no login."

- **What's it for?** → `design work`
- **Amount (USDC)** → `25`
- **Receiving address or ENS name** → paste an address (or type `alice.eth` to show ENS resolution).
- "paylink never holds funds — it just watches the chain." Click **Create payment link**.

## Scene 3 — Status / share page · ~30s

You land on `/r?id=…` (QR + link over the animated grid on the left, big counting amount on the right):

> "Here's the request — the amount, and status says *Waiting for payment*."

- Point at the **fancy QR** and the **shareable link** (click copy: "drop this in a DM").
- "The trick is a unique cents-suffix on the amount, so paylink auto-detects the exact transfer
  on-chain — no memo needed."

## Scene 4 — Pay it (the payoff) · ~45s

Pick **one** path:

**Desktop (recommended, all on laptop):**
- Click **Pay with wallet** → MetaMask pops up, already on Base Sepolia, amount + recipient prefilled.
- Confirm. The page re-polls immediately and flips **Waiting → Detected, confirming 1/2**.

**Mobile (QR shot):**
- Scan the QR with the phone wallet (on Base Sepolia), confirm the prefilled USDC transfer.
- Cut back to the laptop — within ~6s it flips on its own.

> "No refresh, no webhook setup. It watched the chain and confirmed itself."

- When it reaches **Confirmed on-chain** (green check), click **Transaction** to show it on BaseScan.

## Scene 5 — Wrap · ~15s

- (Optional) Mention over/underpayment awareness: "a wrong amount shows the exact delta, never a false ✅."
- Click **Create another**.

> "That's paylink — request crypto, share a link, and know the moment it lands."

---

## If something goes wrong on camera

- **"Insufficient ETH" / "Unknown" token** → wallet is on the wrong network. Switch to Base Sepolia.
- **Status not flipping** → confirm you sent the **exact** displayed amount (the trailing decimals are
  the match key); check the tx landed on `sepolia.basescan.org`.
- **QR won't scan** → use the desktop **Pay with wallet** button instead.
