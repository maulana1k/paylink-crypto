import Link from "next/link";
import { BrandMark, NetworkPill } from "./ui";
import Aurora from "../components/reactbits/Aurora";
import BlurText from "../components/reactbits/BlurText";
import ShinyText from "../components/reactbits/ShinyText";
import SpotlightCard from "../components/reactbits/SpotlightCard";

const steps = [
  {
    n: "01",
    title: "Create a request",
    body: "Set a label, an amount, and your address or ENS name. Get a link + QR.",
    card: "card-purple",
    glow: "rgba(255,255,255,0.22)",
    chip: (
      <span className="inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 font-mono text-sm font-semibold text-[var(--c-purple)] shadow-sm">
        25 USDC <span className="text-[var(--muted)]">request</span>
      </span>
    ),
  },
  {
    n: "02",
    title: "Share the link",
    body: "Drop it in a DM, Telegram, or anywhere. The payer's wallet prefills the transfer.",
    card: "card-green",
    glow: "rgba(255,255,255,0.20)",
    chip: (
      <span className="inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 font-mono text-xs text-[var(--c-green)] shadow-sm">
        paylink.app/r?id=…
      </span>
    ),
  },
  {
    n: "03",
    title: "It marks itself paid",
    body: "paylink watches the chain and flips the status to confirmed — automatically.",
    card: "card-coral",
    glow: "rgba(255,255,255,0.32)",
    chip: (
      <span className="inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-emerald-600 shadow-sm">
        confirmed ✅
      </span>
    ),
  },
];

export default function Landing() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-5">
        <BrandMark />
        <div className="flex items-center gap-3">
          <span className="hidden sm:block">
            <NetworkPill />
          </span>
          <Link
            href="/create"
            className="btn-accent px-5 py-2 text-sm font-semibold"
          >
            Create
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center px-6">
        {/* Hero with aurora behind it */}
        <section className="relative w-full">
          <div className="pointer-events-none absolute inset-x-0 -top-24 -z-10 h-[34rem] overflow-hidden opacity-70">
            <Aurora
              colorStops={["#6d28d9", "#ff6b4a", "#3c1a78"]}
              amplitude={0.8}
              blend={0.4}
              speed={0.6}
            />
          </div>

          <div className="flex flex-col items-center pt-14 pb-20 text-center sm:pt-20">
            <span className="net-pill font-mono mb-6">
              on-chain payment requests
            </span>

            <BlurText
              text="Request crypto."
              animateBy="words"
              delay={120}
              className="justify-center text-5xl font-bold leading-[1.05] tracking-tight text-foreground sm:text-7xl"
            />
            <div className="mt-1 text-5xl font-bold leading-[1.05] tracking-tight sm:text-7xl">
              <ShinyText
                text="Know the second it's paid."
                color="#6d28d9"
                shineColor="#ff9a7a"
                speed={4}
                spread={140}
              />
            </div>

            <p className="mt-7 max-w-xl text-base leading-relaxed text-[var(--muted)] sm:text-lg">
              Shareable links that confirm themselves on-chain — no signup, no
              fees.
            </p>

            <div className="mt-9 flex flex-col items-center gap-4">
              <Link
                href="/create"
                className="btn-accent px-8 py-3.5 text-base font-semibold"
              >
                Create a payment link →
              </Link>
              <NetworkPill />
            </div>
          </div>
        </section>

        {/* How it works — colorful bento */}
        <section className="w-full pb-16">
          <h2 className="mb-8 text-center text-xs font-medium uppercase tracking-[0.2em] text-[var(--muted)]">
            How it works
          </h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {steps.map((s) => (
              <SpotlightCard
                key={s.n}
                spotlightColor={s.glow}
                className={`${s.card} flex flex-col rounded-3xl p-7`}
              >
                <span className="font-mono text-sm opacity-70">{s.n}</span>
                <h3 className="mt-3 text-xl font-bold">{s.title}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed opacity-80">
                  {s.body}
                </p>
                <div className="mt-5">{s.chip}</div>
              </SpotlightCard>
            ))}
          </div>

          {/* Feature strip */}
          <SpotlightCard
            spotlightColor="rgba(109,40,217,0.16)"
            className="card-lavender mt-4 flex flex-col items-start gap-3 rounded-3xl p-7 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <h3 className="text-xl font-bold">No signup. No fees.</h3>
              <p className="mt-1 text-sm opacity-80">
                Just USDC on Base Sepolia, paid wallet-to-wallet. paylink only
                watches the chain.
              </p>
            </div>
            <Link
              href="/create"
              className="btn-accent shrink-0 px-6 py-3 text-sm font-semibold"
            >
              Get a link →
            </Link>
          </SpotlightCard>
        </section>
      </main>

      <footer className="mx-auto w-full max-w-5xl px-6 py-8 text-center text-xs text-[var(--muted)]">
        <span className="font-bold text-foreground">paylink</span> · USDC on Base
        Sepolia · zero-signup · open &amp; done
      </footer>
    </div>
  );
}
