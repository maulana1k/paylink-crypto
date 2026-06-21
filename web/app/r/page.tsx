"use client";

import { QRCodeSVG } from "qrcode.react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { BrandMark, NetworkPill } from "../ui";

type Status = "pending" | "detected" | "confirmed" | "underpaid" | "overpaid";

type RequestData = {
  id: string;
  label?: string;
  amount: string;
  recipient: string;
  chainId: number;
  status: Status;
  txHash?: string;
  confirmations?: number;
  confirmationsRequired?: number;
  delta?: string;
  eip681Uri: string;
};

function StatusView() {
  const params = useSearchParams();
  const id = params.get("id");
  const resolvedFrom = params.get("from");
  const [data, setData] = useState<RequestData | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [shareUrl, setShareUrl] = useState("");

  useEffect(() => {
    setShareUrl(window.location.href);
  }, []);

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

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!data || (data.status !== "pending" && data.status !== "detected"))
      return;
    const t = setInterval(load, 6000);
    return () => clearInterval(t);
  }, [data, load]);

  async function copy() {
    if (!data) return;
    await navigator.clipboard.writeText(data.recipient);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function copyLink() {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 1500);
  }

  if (!id) return <Centered>Missing request id.</Centered>;
  if (error) return <Centered>⚠️ {error}</Centered>;
  if (!data) return <Centered>Loading…</Centered>;

  const badge = statusBadge(data);
  const showQR = data.status === "pending";

  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-5">
        <BrandMark />
        <NetworkPill />
      </header>

      <main className="flex flex-1 items-center justify-center p-6">
        <div className="glass w-full max-w-md rounded-2xl p-7 text-center">
          <p className="text-xs uppercase tracking-wider text-[var(--muted)]">
            {data.label || "Payment request"}
          </p>
          <p className="mt-2 font-mono text-4xl font-bold tracking-tight">
            <span className="text-accent">{data.amount}</span>{" "}
            <span className="text-lg text-[var(--muted)]">USDC</span>
          </p>

          {data.status === "confirmed" && (
            <div className="animate-pop mt-5 text-6xl" aria-hidden>
              ✅
            </div>
          )}

          <div
            className={`mt-5 inline-flex items-center gap-2 rounded-full border border-white/10 px-3.5 py-1.5 text-sm font-medium ${badge.cls}`}
          >
            <span className={badge.live ? "animate-soft-pulse" : ""}>
              {badge.text}
            </span>
          </div>

          {showQR && (
            <>
              <div className="mt-7 text-left">
                <span className="text-xs font-medium uppercase tracking-wider text-[var(--muted)]">
                  Shareable link
                </span>
                <button
                  onClick={copyLink}
                  className="mt-1.5 flex w-full items-center justify-between gap-2 rounded-xl border border-violet-400/30 bg-violet-500/[0.06] px-3 py-2.5 text-left font-mono text-xs transition-colors hover:border-violet-400/60"
                >
                  <span className="truncate">{shareUrl}</span>
                  <span className="shrink-0 text-accent">
                    {linkCopied ? "copied" : "copy link"}
                  </span>
                </button>
                <p className="mt-1.5 text-xs text-[var(--muted)]">
                  Send this link — it confirms itself on-chain when paid.
                </p>
              </div>

              <div className="mt-6 flex flex-col items-center">
                <div className="rounded-2xl bg-white p-3 shadow-lg shadow-violet-500/10">
                  <QRCodeSVG value={data.eip681Uri} size={184} />
                </div>
                <p className="mt-2 text-xs text-[var(--muted)]">
                  Or scan with a wallet to pay
                </p>
              </div>
            </>
          )}

          <div className="mt-7 text-left">
            <span className="text-xs font-medium uppercase tracking-wider text-[var(--muted)]">
              Send to{resolvedFrom ? ` · resolved from ${resolvedFrom}` : ""}
            </span>
            <button
              onClick={copy}
              className="mt-1.5 flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--card-border)] bg-white/[0.03] px-3 py-2.5 text-left font-mono text-xs transition-colors hover:border-violet-400/50"
            >
              <span className="truncate">{data.recipient}</span>
              <span className="shrink-0 text-accent">
                {copied ? "copied" : "copy"}
              </span>
            </button>
          </div>

          {data.txHash && (
            <a
              href={`https://sepolia.basescan.org/tx/${data.txHash}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent mt-5 inline-block font-mono text-sm hover:underline"
            >
              View transaction ↗
            </a>
          )}

          <div className="mt-7 border-t border-white/10 pt-5">
            <Link
              href="/create"
              className="text-xs text-[var(--muted)] hover:text-foreground"
            >
              ← Create another
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

function statusBadge(d: RequestData): {
  text: string;
  cls: string;
  live: boolean;
} {
  const green = "bg-emerald-500/10 text-emerald-300";
  const violet = "bg-violet-500/10 text-violet-200";
  const red = "bg-red-500/10 text-red-300";
  switch (d.status) {
    case "confirmed":
      return { text: "Confirmed on-chain", cls: green, live: false };
    case "detected":
      return {
        text: `Detected · confirming ${d.confirmations ?? 0}/${
          d.confirmationsRequired ?? 1
        }`,
        cls: violet,
        live: true,
      };
    case "underpaid":
      return {
        text: `Underpaid by ${d.delta?.replace("-", "")} USDC`,
        cls: red,
        live: false,
      };
    case "overpaid":
      return { text: `Overpaid by ${d.delta} USDC`, cls: red, live: false };
    default:
      return { text: "Waiting for payment…", cls: violet, live: true };
  }
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex flex-1 items-center justify-center p-6 text-sm text-[var(--muted)]">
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
