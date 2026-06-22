"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, ArrowRightUp } from "@solar-icons/react";

export default function CreatePage() {
  const router = useRouter();
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [recipient, setRecipient] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label,
          amount: Number(amount),
          recipient: recipient.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      const from = data.resolvedFrom
        ? `&from=${encodeURIComponent(data.resolvedFrom)}`
        : "";
      router.push(`/r?id=${data.id}${from}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      {/* Left — form (light) */}
      <main className="flex w-full items-center justify-center px-8 py-16 lg:flex-1 lg:px-16">
        <form onSubmit={onSubmit} className="w-full max-w-md space-y-7">
          <Field label="WHAT'S IT FOR?">
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              required
              placeholder="design work"
              className="input"
            />
          </Field>

          <Field label="AMOUNT (USDC)">
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              type="number"
              min="1"
              step="1"
              placeholder="25"
              className="input"
            />
          </Field>

          <Field label="RECEIVING ADDRESS OR ENS NAME">
            <input
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              required
              placeholder="0x… or alice.eth"
              className="input"
            />
          </Field>

          {error && <p className="text-sm text-[var(--down)]">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="btn w-full h-14 justify-center"
          >
            <span className="font-semibold tracking-wide">
              {submitting ? "Creating…" : "Create payment link"}
            </span>
            <ArrowRight className="ml-2 h-5 w-5" />
          </button>

          <p className="text-center text-xs text-muted">
            paylink never holds funds. It only watches the chain.
          </p>
        </form>
      </main>

      {/* Right — dark brand / summary */}
      <aside className="flex w-full flex-col justify-between gap-10 bg-foreground px-8 py-12 text-background lg:w-[46%] lg:px-16 lg:py-16">
        <div className="flex items-center justify-between">
          <Link href="/" className="font-display text-xl font-bold">
            paylink
          </Link>
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs text-background/80">
            <span className="h-2 w-2 rounded-full bg-up" />
            Base Sepolia
          </span>
        </div>

        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-3 pr-5 text-sm">
            <span className="rounded-full bg-background px-2.5 py-0.5 font-bold text-foreground">
              New
            </span>
            Payment request
          </span>
          <h1 className="font-display mt-7 text-4xl font-bold leading-[1.08] sm:text-5xl">
            Request USDC. Know the second it&apos;s paid.
          </h1>
          <p className="mt-6 max-w-sm text-sm leading-relaxed text-background/60">
            A unique cents-suffix makes each request auto-detectable on-chain.
            No signup, no fees.
          </p>
        </div>

        <div className="flex items-center gap-5 text-xs tracking-widest text-background/45">
          <span>REQUEST</span>
          <span className="h-1 w-1 rounded-full bg-background/30" />
          <span>SHARE</span>
          <span className="h-1 w-1 rounded-full bg-background/30" />
          <span>CONFIRM</span>
        </div>
      </aside>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-2.5 block text-xs tracking-wider text-muted">
        {label}
      </span>
      {children}
    </label>
  );
}
