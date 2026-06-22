import Link from "next/link";
import {
  ArrowRightUp,
  Wallet,
  ShareCircle,
  Pulse,
  Hashtag,
  ShieldCheck,
  WadOfMoney,
  Global,
  Plain,
  ChatRound,
  Letter,
} from "@solar-icons/react";
import ShapeGrid from "../components/reactbits/ShapeGrid";
import { BrandMark } from "./ui";
import { IsoCoins, IsoCard, IsoVault } from "./_landing/iso";

function Cta({
  href,
  children,
  invert = false,
}: {
  href: string;
  children: React.ReactNode;
  invert?: boolean;
}) {
  return (
    <Link href={href} className={`btn ${invert ? "btn-invert" : ""}`}>
      {children}
      <span className="btn__key" aria-hidden>
        <ArrowRightUp size={16} weight="Linear" />
      </span>
    </Link>
  );
}

function NavCta({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="btn-nav">
      {children}
      <ArrowRightUp size={15} weight="Linear" />
    </Link>
  );
}

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="tag">
      <span className="tag__all">All</span>
      {children}
    </span>
  );
}

const steps = [
  {
    n: "STEP 1.",
    title: "CREATE A REQUEST",
    icon: <Wallet size={22} weight="Linear" />,
    body: "Set a label, an amount, and your address or ENS name. You get a shareable link and a QR.",
  },
  {
    n: "STEP 2.",
    title: "SHARE THE LINK",
    icon: <ShareCircle size={22} weight="Linear" />,
    body: "Drop it in a DM or anywhere. The payer's wallet prefills the USDC transfer.",
  },
  {
    n: "STEP 3.",
    title: "IT CONFIRMS ITSELF",
    icon: <Pulse size={22} weight="Linear" />,
    body: "paylink watches the chain and flips the status to confirmed, automatically.",
  },
];

const builtFor = [
  {
    icon: <Hashtag size={20} weight="Linear" />,
    title: "Exact-amount matching",
    body: "A unique cents-suffix makes every request auto-detectable on-chain.",
  },
  {
    icon: <ShieldCheck size={20} weight="Linear" />,
    title: "No signup, no fees",
    body: "Wallet-to-wallet USDC. paylink never holds funds; it only watches.",
  },
  {
    icon: <WadOfMoney size={20} weight="Linear" />,
    title: "Over / underpayment aware",
    body: "A wrong amount shows the exact delta, never a false confirmation.",
  },
  {
    icon: <Global size={20} weight="Linear" />,
    title: "ENS names resolved",
    body: "Send to alice.eth, resolved on Ethereum mainnet before the link is made.",
  },
];

export default function Landing() {
  return (
    <div className="flex flex-1 flex-col">
      {/* Nav */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
        <BrandMark />
        <nav className="hidden items-center gap-6 text-sm text-muted md:flex">
          <span className="nav-pill text-foreground">Home</span>
          <a href="#how" className="hover:text-foreground">
            How It Works
          </a>
          <a href="#features" className="hover:text-foreground">
            Features
          </a>
          <Link href="/create" className="hover:text-foreground">
            Create
          </Link>
        </nav>
        <NavCta href="/create">Create a link</NavCta>
      </header>

      {/* Hero — full-bleed slow grid */}
      <section className="relative w-full overflow-hidden">
        <div className="absolute inset-0" aria-hidden>
          <ShapeGrid
            direction="diagonal"
            speed={0.3}
            squareSize={52}
            shape="square"
            borderColor="rgba(0,0,0,0.09)"
            hoverFillColor="rgba(0,0,0,0.05)"
          />
        </div>

        <div className="relative mx-auto flex max-w-4xl flex-col items-center px-6 py-28 text-center">
          <Tag>On-chain payments</Tag>
          <h1 className="font-display mt-8 max-w-3xl text-5xl font-bold leading-[1.04] sm:text-7xl">
            Request crypto. Know the second it&apos;s paid.
          </h1>
          <p className="mt-6 max-w-md text-sm leading-relaxed text-muted">
            Shareable USDC payment links that confirm themselves on-chain. No
            signup, no fees.
          </p>
          <div className="mt-9">
            <Cta href="/create">Create a link</Cta>
          </div>
          <div className="mt-12 flex items-center gap-6 text-xs tracking-widest text-muted">
            <span>REQUEST</span>
            <span className="h-1 w-1 rounded-full bg-[var(--hairline-strong)]" />
            <span>SHARE</span>
            <span className="h-1 w-1 rounded-full bg-[var(--hairline-strong)]" />
            <span>CONFIRM</span>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto w-full max-w-6xl px-6 py-20 text-center">
        <div className="flex justify-center">
          <Tag>How It Works</Tag>
        </div>
        <h2 className="font-display mt-7 text-4xl font-bold sm:text-6xl">
          Inside The Flow
        </h2>
        <p className="mx-auto mt-4 max-w-md text-sm text-muted">
          paylink turns a plain amount into a self-confirming on-chain request.
        </p>

        <div className="mt-14 grid gap-5 text-left md:grid-cols-3">
          {steps.map((s) => (
            <div key={s.n} className="card p-7">
              <p className="text-sm">
                <span className="text-label">{s.n}</span>{" "}
                <span className="text-foreground">{s.title}</span>
              </p>
              <div className="mt-6 icon-frame">{s.icon}</div>
              <p className="mt-6 text-sm leading-relaxed text-muted">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto w-full max-w-6xl px-6 py-20">
        <Tag>Architecture</Tag>
        <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <h2 className="font-display max-w-xl text-4xl font-bold leading-tight sm:text-5xl">
            Built To Settle Itself
          </h2>
          <p className="max-w-sm text-sm text-muted">
            Three things make a paylink request resolve on its own, with no
            dashboard to babysit.
          </p>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-3">
          <FeatureCard
            art={<IsoCoins className="h-44 w-full" />}
            label="EXACT-AMOUNT MATCHING"
            body="A unique cents-suffix tags every request so the exact transfer is detected on-chain."
          />
          <FeatureCard
            highlight
            art={<IsoCard className="h-44 w-full" />}
            label="SELF-CONFIRMING"
            body="Status moves from pending to confirmed automatically as the chain settles."
          />
          <FeatureCard
            art={<IsoVault className="h-44 w-full" />}
            label="NON-CUSTODIAL"
            body="Funds move wallet-to-wallet. paylink only reads the chain, never holds USDC."
          />
        </div>
      </section>

      {/* Built for — dark contrast block */}
      <section className="mx-auto w-full max-w-6xl px-6 py-10">
        <div className="rounded-[28px] bg-foreground px-8 py-14 text-background lg:px-14">
          <div className="grid gap-12 lg:grid-cols-2">
            <div>
              <h2 className="font-display text-4xl font-bold leading-tight sm:text-5xl">
                Built For Getting Paid
              </h2>
              <p className="mt-5 max-w-sm text-sm leading-relaxed text-background/60">
                Everything a freelancer or seller needs to request USDC and know
                the moment it lands, without an account.
              </p>
              <div className="mt-10">
                <Cta href="/create" invert>
                  Create a link
                </Cta>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {builtFor.map((f) => (
                <div key={f.title} className="rounded-2xl bg-white/5 p-6">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10">
                    {f.icon}
                  </span>
                  <h3 className="mt-5 text-base font-bold">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-background/55">
                    {f.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Footer — accent band with CTA */}
      <footer className="grad-lime">
        <div className="mx-auto w-full max-w-6xl px-6 py-14">
          <div className="flex flex-col gap-6 border-b border-black/10 pb-12 sm:flex-row sm:items-end sm:justify-between">
            <h2 className="font-display max-w-md text-3xl font-bold sm:text-4xl">
              Request your first payment in seconds.
            </h2>
            <Cta href="/create">Create a payment link</Cta>
          </div>

          <div className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <span className="font-display text-2xl font-bold">paylink</span>
              <p className="mt-4 max-w-xs text-sm text-foreground/70">
                Shareable USDC payment links that confirm themselves on Base
                Sepolia.
              </p>
            </div>
            <FooterCol
              title="Product"
              links={["Create a link", "How it works", "Features"]}
            />
            <FooterCol title="Resources" links={["GitHub", "Docs", "Base"]} />
            <div>
              <p className="text-sm font-bold">Stay in touch</p>
              <div className="mt-4 flex gap-2">
                {[Plain, ChatRound, Letter].map((Icon, i) => (
                  <span
                    key={i}
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-black/10"
                  >
                    <Icon size={16} weight="Linear" />
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FeatureCard({
  art,
  label,
  body,
  highlight = false,
}: {
  art: React.ReactNode;
  label: string;
  body: string;
  highlight?: boolean;
}) {
  return (
    <div className="card overflow-hidden">
      <div
        className={`flex items-center justify-center p-8 ${
          highlight ? "grad-lime" : ""
        }`}
      >
        {art}
      </div>
      <div className={`p-7 ${highlight ? "bg-foreground text-background" : ""}`}>
        <p className="text-sm font-bold tracking-wide">{label}</p>
        <p
          className={`mt-2 text-sm leading-relaxed ${
            highlight ? "text-background/70" : "text-muted"
          }`}
        >
          {body}
        </p>
      </div>
    </div>
  );
}

function FooterCol({ title, links }: { title: string; links: string[] }) {
  return (
    <div>
      <p className="text-sm font-bold">{title}</p>
      <ul className="mt-4 space-y-2 text-sm text-foreground/70">
        {links.map((l) => (
          <li key={l}>
            <Link href="/create" className="hover:text-foreground">
              {l}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
