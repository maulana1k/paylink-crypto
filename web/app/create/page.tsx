"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BrandMark, NetworkPill } from "../ui";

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
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-5">
        <BrandMark />
        <NetworkPill />
      </header>

      <main className="flex flex-1 items-center justify-center p-6">
        <div className="w-full max-w-md">
          <header className="mb-8 text-center">
            <h1 className="text-2xl font-bold tracking-tight">
              New payment request
            </h1>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Request USDC. Know the second it&apos;s paid.
            </p>
          </header>

          <form onSubmit={onSubmit} className="glass space-y-5 rounded-2xl p-6">
            <Field label="What's it for?">
              <input
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                required
                placeholder="design work"
                className={inputClass}
              />
            </Field>

            <Field label="Amount (USDC)">
              <input
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                type="number"
                min="1"
                step="1"
                placeholder="25"
                className={`${inputClass} font-mono`}
              />
            </Field>

            <Field label="Receiving address or ENS name">
              <input
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                required
                placeholder="0x… or alice.eth"
                className={`${inputClass} font-mono`}
              />
            </Field>

            {error && (
              <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn-accent w-full rounded-xl px-4 py-3 font-semibold"
            >
              {submitting ? "Creating…" : "Create payment link"}
            </button>
          </form>

          <p className="mt-4 text-center text-xs text-[var(--muted)]">
            No signup, no fees · a unique cents-suffix makes each request
            auto-detectable.
          </p>
        </div>
      </main>
    </div>
  );
}

const inputClass =
  "w-full rounded-xl border border-[var(--card-border)] bg-white/[0.03] px-3 py-2.5 text-sm outline-none transition-colors placeholder:text-white/25 focus:border-violet-400/60";

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[var(--muted)]">
        {label}
      </span>
      {children}
    </label>
  );
}
