"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function Home() {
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
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-md">
        <header className="mb-8 text-center">
          <h1 className="text-3xl font-bold tracking-tight text-indigo-600">
            paylink
          </h1>
          <p className="mt-1 text-sm text-foreground/60">
            Request USDC. Know when it&apos;s settled.
          </p>
        </header>

        <form
          onSubmit={onSubmit}
          className="space-y-4 rounded-2xl border border-black/10 p-6 dark:border-white/15"
        >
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
              className={inputClass}
            />
          </Field>

          <Field label="Your receiving address or ENS name">
            <input
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              required
              placeholder="0x… or alice.eth"
              className={`${inputClass} font-mono`}
            />
          </Field>

          {error && (
            <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-400">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 font-medium text-white transition-colors hover:bg-indigo-500 disabled:opacity-60"
          >
            {submitting ? "Creating…" : "Create payment link"}
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-foreground/40">
          USDC on Base Sepolia · no signup, no fees
        </p>
      </div>
    </main>
  );
}

const inputClass =
  "w-full rounded-xl border border-black/15 bg-transparent px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-white/20";

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium uppercase tracking-wider text-foreground/50">
        {label}
      </span>
      {children}
    </label>
  );
}
