import Link from "next/link";
import { BrandMark, NetworkPill } from "./ui";

const steps = [
  {
    n: "01",
    title: "Create a request",
    body: "Set a label, an amount, and your address or ENS name. Get a link + QR.",
  },
  {
    n: "02",
    title: "Share the link",
    body: "Drop it in a DM, Telegram, or anywhere. The payer's wallet prefills the transfer.",
  },
  {
    n: "03",
    title: "It marks itself paid",
    body: "paylink watches the chain and flips the status to confirmed — automatically.",
  },
];

export default function Landing() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-5">
        <BrandMark />
        <NetworkPill />
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center px-6">
        {/* Hero */}
        <section className="flex flex-col items-center pt-16 pb-20 text-center sm:pt-24">
          <span className="net-pill font-mono mb-6">on-chain payment requests</span>
          <h1 className="max-w-3xl text-4xl font-bold leading-[1.1] tracking-tight sm:text-6xl">
            Request crypto.{" "}
            <span className="text-accent">Know the second it&apos;s paid.</span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-[var(--muted)] sm:text-lg">
            Shareable links that confirm themselves on-chain — no signup, no fees.
          </p>
          <div className="mt-10 flex flex-col items-center gap-4">
            <Link
              href="/create"
              className="btn-accent rounded-xl px-8 py-3.5 text-base font-semibold"
            >
              Create a payment link →
            </Link>
            <NetworkPill />
          </div>
        </section>

        {/* How it works */}
        <section className="w-full pb-24">
          <h2 className="mb-8 text-center text-xs font-medium uppercase tracking-[0.2em] text-[var(--muted)]">
            How it works
          </h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {steps.map((s) => (
              <div key={s.n} className="glass rounded-2xl p-6">
                <span className="text-accent font-mono text-sm">{s.n}</span>
                <h3 className="mt-3 text-lg font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
                  {s.body}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="mx-auto w-full max-w-5xl px-6 py-8 text-center text-xs text-[var(--muted)]">
        USDC on Base Sepolia · zero-signup · open &amp; done
      </footer>
    </div>
  );
}
