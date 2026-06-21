"use client";

import { QRCodeSVG } from "qrcode.react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";

type RequestData = {
  id: string;
  label?: string;
  amount: string;
  recipient: string;
  chainId: number;
  status: "pending" | "paid";
  txHash?: string;
  eip681Uri: string;
};

function StatusView() {
  const id = useSearchParams().get("id");
  const [data, setData] = useState<RequestData | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const res = await fetch(`/api/requests/${id}`);
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`);
      setData(body);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [id]);

  // Initial load + poll every 6s while pending.
  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!data || data.status === "paid") return;
    const t = setInterval(load, 6000);
    return () => clearInterval(t);
  }, [data, load]);

  async function copy() {
    if (!data) return;
    await navigator.clipboard.writeText(data.recipient);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  if (!id) return <Centered>Missing request id.</Centered>;
  if (error) return <Centered>⚠️ {error}</Centered>;
  if (!data) return <Centered>Loading…</Centered>;

  const paid = data.status === "paid";

  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-black/10 p-6 text-center dark:border-white/15">
        <p className="text-xs uppercase tracking-wider text-foreground/50">
          {data.label || "Payment request"}
        </p>
        <p className="mt-1 text-4xl font-bold tracking-tight">
          {data.amount} <span className="text-lg text-foreground/50">USDC</span>
        </p>

        <div
          className={`mt-4 inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium ${
            paid
              ? "bg-green-500/10 text-green-700 dark:text-green-400"
              : "bg-amber-500/10 text-amber-700 dark:text-amber-400"
          }`}
        >
          {paid ? "✅ Paid" : "⏳ Waiting for payment…"}
        </div>

        {!paid && (
          <div className="mt-6 flex justify-center">
            <div className="rounded-xl bg-white p-3">
              <QRCodeSVG value={data.eip681Uri} size={180} />
            </div>
          </div>
        )}

        <div className="mt-6 text-left">
          <span className="text-xs font-medium uppercase tracking-wider text-foreground/50">
            Send to
          </span>
          <button
            onClick={copy}
            className="mt-1 flex w-full items-center justify-between gap-2 rounded-xl border border-black/15 px-3 py-2 text-left font-mono text-xs hover:border-indigo-500 dark:border-white/20"
          >
            <span className="truncate">{data.recipient}</span>
            <span className="shrink-0 text-indigo-600">
              {copied ? "copied" : "copy"}
            </span>
          </button>
        </div>

        {paid && data.txHash && (
          <a
            href={`https://sepolia.basescan.org/tx/${data.txHash}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-block text-sm text-indigo-600 hover:underline"
          >
            View transaction ↗
          </a>
        )}

        <div className="mt-6 border-t border-black/10 pt-4 dark:border-white/15">
          <Link href="/" className="text-xs text-foreground/50 hover:underline">
            ← Create another
          </Link>
        </div>
      </div>
    </main>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex flex-1 items-center justify-center p-6 text-sm text-foreground/60">
      {children}
    </main>
  );
}

export default function StatusPage() {
  return (
    <Suspense fallback={<Centered>Loading…</Centered>}>
      <StatusView />
    </Suspense>
  );
}
