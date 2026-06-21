"use client";

import { QRCodeSVG } from "qrcode.react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { BrandMark, NetworkPill } from "../ui";
import CountUp from "../../components/reactbits/CountUp";
import TiltedCard from "../../components/reactbits/TiltedCard";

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
        <div className="glass w-full max-w-lg rounded-[2rem] p-8 text-center sm:p-10">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-[var(--muted)]">
            {data.label || "Payment request"}
          </p>

          {/* Huge amount */}
          <div className="mt-3 flex items-baseline justify-center gap-2 font-mono font-bold tracking-tight">
            <CountUp
              to={Number(data.amount)}
              duration={1.1}
              className="text-accent text-6xl sm:text-7xl"
            />
            <span className="text-xl text-[var(--muted)] sm:text-2xl">USDC</span>
          </div>

          {data.status === "confirmed" && (
            <div className="animate-pop mt-6 text-7xl" aria-hidden>
              ✅
            </div>
          )}

          <div
            className={`mt-6 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ${badge.cls}`}
          >
            <span className={badge.live ? "animate-soft-pulse" : ""}>
              {badge.text}
            </span>
          </div>

          {showQR && (
            <>
              {/* Shareable link — primary action */}
              <div className="mt-8 text-left">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                  Shareable link
                </span>
                <button
                  onClick={copyLink}
                  className="mt-2 flex w-full items-center justify-between gap-2 rounded-2xl border-2 border-violet-300 bg-violet-50 px-4 py-3 text-left font-mono text-sm transition-colors hover:border-violet-400"
                >
                  <span className="truncate text-foreground">{shareUrl}</span>
                  <span className="text-accent shrink-0 font-semibold">
                    {linkCopied ? "copied" : "copy link"}
                  </span>
                </button>
                <p className="mt-2 text-xs text-[var(--muted)]">
                  Send this link — it confirms itself on-chain when paid.
                </p>
              </div>

              {/* QR with stacked + tilt card effect */}
              <div className="mt-10 flex flex-col items-center">
                <div className="relative w-fit">
                  <div
                    aria-hidden
                    className="card-coral absolute inset-0 -rotate-3 rounded-[1.75rem]"
                  />
                  <div
                    aria-hidden
                    className="card-purple absolute inset-0 rotate-3 rounded-[1.75rem]"
                  />
                  <TiltedCard
                    rotateAmplitude={10}
                    scaleOnHover={1.05}
                    className="rounded-[1.75rem] bg-white p-5 shadow-2xl shadow-violet-900/20"
                  >
                    <QRCodeSVG value={data.eip681Uri} size={224} />
                  </TiltedCard>
                </div>
                <p className="mt-4 text-xs text-[var(--muted)]">
                  Or scan with a wallet to pay
                </p>
              </div>
            </>
          )}

          {/* Recipient */}
          <div className="mt-8 text-left">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
              Send to{resolvedFrom ? ` · resolved from ${resolvedFrom}` : ""}
            </span>
            <button
              onClick={copy}
              className="mt-2 flex w-full items-center justify-between gap-2 rounded-2xl border border-[var(--hairline)] bg-[#faf6f0] px-4 py-3 text-left font-mono text-xs transition-colors hover:border-violet-300"
            >
              <span className="truncate text-foreground">{data.recipient}</span>
              <span className="text-accent shrink-0 font-semibold">
                {copied ? "copied" : "copy"}
              </span>
            </button>
          </div>

          {data.txHash && (
            <a
              href={`https://sepolia.basescan.org/tx/${data.txHash}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent mt-6 inline-block font-mono text-sm font-semibold hover:underline"
            >
              View transaction ↗
            </a>
          )}

          <div className="mt-8 border-t border-[var(--hairline)] pt-6">
            <Link
              href="/create"
              className="text-sm text-[var(--muted)] transition-colors hover:text-foreground"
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
  const green = "bg-emerald-100 text-emerald-700";
  const violet = "bg-violet-100 text-violet-700";
  const red = "bg-red-100 text-red-700";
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
