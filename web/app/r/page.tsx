"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRightUp,
  CheckCircle,
  Copy,
} from "@solar-icons/react";
import CountUp from "../../components/reactbits/CountUp";
import FancyQR from "../../components/FancyQR";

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
  if (error) return <Centered>{error}</Centered>;
  if (!data) return <Centered>Loading…</Centered>;

  const badge = statusBadge(data);
  const showQR = data.status === "pending";

  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      {/* Left — light pay / confirmation panel */}
      <main className="flex w-full flex-col items-center justify-center px-8 py-16 lg:flex-1 lg:px-16">
        {showQR ? (
          <div className="w-full max-w-md">
            <span className="text-xs tracking-wider text-muted">
              SHAREABLE LINK
            </span>
            <button
              onClick={copyLink}
              className="mt-2.5 flex w-full items-center justify-between gap-3 rounded-2xl bg-black/[0.05] px-4 py-3.5 text-left text-sm transition-colors hover:bg-black/[0.08]"
            >
              <span className="truncate">{shareUrl}</span>
              <span className="flex shrink-0 items-center gap-1.5 font-medium">
                {linkCopied ? (
                  <CheckCircle size={16} weight="Bold" />
                ) : (
                  <Copy size={16} weight="Linear" />
                )}
                {linkCopied ? "copied" : "copy"}
              </span>
            </button>

            <div className="mt-9 flex flex-col items-center">
              <div className="rounded-3xl bg-white p-6 shadow-[0_20px_60px_-24px_rgba(0,0,0,0.4)]">
                <FancyQR value={data.eip681Uri} size={232} />
              </div>
              <p className="mt-5 text-center text-sm text-muted">
                Scan with a wallet to pay, or share the link above.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4 text-center">
            <div
              className={`animate-pop ${
                data.status === "confirmed" ? "text-up" : "text-foreground"
              }`}
              aria-hidden
            >
              <CheckCircle size={84} weight="Bold" />
            </div>
            <p className="font-display text-2xl font-bold">{badge.text}</p>
            <p className="max-w-xs text-sm text-muted">
              {data.status === "confirmed"
                ? "The payment settled on-chain. You're all set."
                : "Payment seen on-chain. Check the amount on the right."}
            </p>
          </div>
        )}
      </main>

      {/* Right — dark request summary */}
      <aside className="flex w-full flex-col justify-between gap-10 bg-foreground px-8 py-12 text-background lg:w-[46%] lg:px-16 lg:py-16">
        <Link href="/" className="font-display text-xl font-bold">
          paylink
        </Link>

        <div className="flex flex-col gap-7">
          <p className="text-xs tracking-wider text-background/50">
            {(data.label || "PAYMENT REQUEST").toUpperCase()}
          </p>

          <div className="flex items-baseline gap-3">
            <CountUp
              to={Number(data.amount)}
              duration={0.5}
              className="font-display text-6xl font-bold tracking-tight sm:text-7xl"
            />
            <span className="text-xl text-background/50">USDC</span>
          </div>

          <div className="inline-flex w-fit items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-sm">
            <span
              className={`h-2 w-2 rounded-full ${badge.dotCls} ${
                badge.live ? "animate-soft-pulse" : ""
              }`}
              aria-hidden
            />
            <span className={badge.cls}>{badge.text}</span>
          </div>

          <div>
            <span className="text-xs tracking-wider text-background/50">
              SEND TO{resolvedFrom ? ` · FROM ${resolvedFrom.toUpperCase()}` : ""}
            </span>
            <button
              onClick={copy}
              className="mt-2.5 flex w-full items-center justify-between gap-3 rounded-2xl bg-white/10 px-4 py-3.5 text-left text-sm transition-colors hover:bg-white/[0.16]"
            >
              <span className="truncate">{data.recipient}</span>
              <span className="flex shrink-0 items-center gap-1.5 font-medium">
                {copied ? (
                  <CheckCircle size={16} weight="Bold" />
                ) : (
                  <Copy size={16} weight="Linear" />
                )}
                {copied ? "copied" : "copy"}
              </span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-sm">
          <Link
            href="/create"
            className="inline-flex items-center gap-1.5 text-background/60 transition-colors hover:text-background"
          >
            <ArrowLeft size={16} weight="Linear" />
            Create another
          </Link>
          {data.txHash && (
            <a
              href={`https://sepolia.basescan.org/tx/${data.txHash}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-medium hover:underline"
            >
              Transaction
              <ArrowRightUp size={16} weight="Bold" />
            </a>
          )}
        </div>
      </aside>
    </div>
  );
}

function statusBadge(d: RequestData): {
  text: string;
  cls: string;
  dotCls: string;
  live: boolean;
} {
  switch (d.status) {
    case "confirmed":
      return {
        text: "Confirmed on-chain",
        cls: "text-up",
        dotCls: "bg-up",
        live: false,
      };
    case "detected":
      return {
        text: `Detected, confirming ${d.confirmations ?? 0}/${
          d.confirmationsRequired ?? 1
        }`,
        cls: "text-background",
        dotCls: "bg-[var(--label)]",
        live: true,
      };
    case "underpaid":
      return {
        text: `Underpaid by ${d.delta?.replace("-", "")} USDC`,
        cls: "text-down",
        dotCls: "bg-down",
        live: false,
      };
    case "overpaid":
      return {
        text: `Overpaid by ${d.delta} USDC`,
        cls: "text-down",
        dotCls: "bg-down",
        live: false,
      };
    default:
      return {
        text: "Waiting for payment…",
        cls: "text-background",
        dotCls: "bg-background/60",
        live: true,
      };
  }
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex flex-1 items-center justify-center p-6 text-sm text-muted">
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
