"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRightUp,
  CheckCircle,
  Copy,
  Wallet,
} from "@solar-icons/react";
import CountUp from "../../components/reactbits/CountUp";
import FancyQR from "../../components/FancyQR";
import ShapeGrid from "../../components/reactbits/ShapeGrid";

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

type EthereumProvider = {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
};

// parseEip681 extracts the token contract, chain, recipient, and base-unit
// amount from an EIP-681 ERC-20 transfer URI.
function parseEip681(uri: string) {
  const m = uri.match(/^ethereum:([^@]+)@(\d+)\/transfer\?(.+)$/);
  if (!m) return null;
  const qs = new URLSearchParams(m[3]);
  const to = qs.get("address");
  const amt = qs.get("uint256");
  if (!to || !amt) return null;
  return { token: m[1], chainId: Number(m[2]), to, amount: BigInt(amt) };
}

// buildTransferData encodes an ERC-20 transfer(address,uint256) call.
function buildTransferData(to: string, amount: bigint): string {
  const addr = to.toLowerCase().replace(/^0x/, "").padStart(64, "0");
  const amt = amount.toString(16).padStart(64, "0");
  return "0xa9059cbb" + addr + amt;
}

function StatusView() {
  const params = useSearchParams();
  const id = params.get("id");
  const resolvedFrom = params.get("from");
  const [data, setData] = useState<RequestData | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const [hasWallet, setHasWallet] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState("");

  useEffect(() => {
    setShareUrl(window.location.href);
    setHasWallet(
      typeof window !== "undefined" &&
      Boolean((window as { ethereum?: unknown }).ethereum),
    );
  }, []);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const res = await fetch(`/api/requests/${id}`);
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`);
      setData(body);
      setError("");
    } catch (err) {
      // Only a failed *initial* load is fatal. Once we have data, a transient
      // polling blip must not blank out the live QR/status view.
      setData((prev) => {
        if (!prev) setError(err instanceof Error ? err.message : String(err));
        return prev;
      });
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
    try {
      await navigator.clipboard.writeText(data.recipient);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked (no permission / insecure context) — no-op rather
      // than flashing a false "copied".
    }
  }

  async function copyLink() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 1500);
    } catch {
      // See copy().
    }
  }

  async function payWithWallet() {
    const eth = (window as { ethereum?: EthereumProvider }).ethereum;
    if (!eth || !data) return;
    const parsed = parseEip681(data.eip681Uri);
    if (!parsed) {
      setPayError("Could not read the payment request.");
      return;
    }
    setPayError("");
    setPaying(true);
    try {
      const accounts = (await eth.request({
        method: "eth_requestAccounts",
      })) as string[];
      const from = accounts[0];

      const wantChain = "0x" + parsed.chainId.toString(16);
      const current = (await eth.request({ method: "eth_chainId" })) as string;
      if (current.toLowerCase() !== wantChain.toLowerCase()) {
        try {
          await eth.request({
            method: "wallet_switchEthereumChain",
            params: [{ chainId: wantChain }],
          });
        } catch (switchErr) {
          if ((switchErr as { code?: number }).code !== 4902) throw switchErr;
          // Chain not in the wallet — add it. A rejection here is about adding
          // the network, not the payment, so report it distinctly.
          try {
            await eth.request({
              method: "wallet_addEthereumChain",
              params: [
                {
                  chainId: wantChain,
                  chainName: "Base Sepolia",
                  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
                  rpcUrls: ["https://sepolia.base.org"],
                  blockExplorerUrls: ["https://sepolia.basescan.org"],
                },
              ],
            });
          } catch (addErr) {
            if ((addErr as { code?: number }).code === 4001) {
              setPayError("You rejected adding Base Sepolia to your wallet.");
            } else {
              setPayError(
                addErr instanceof Error ? addErr.message : String(addErr),
              );
            }
            return;
          }
        }
      }

      await eth.request({
        method: "eth_sendTransaction",
        params: [
          {
            from,
            to: parsed.token,
            data: buildTransferData(parsed.to, parsed.amount),
          },
        ],
      });
      // Submitted — refresh now so the status flips to "detected" without
      // waiting for the next poll tick.
      load();
    } catch (err) {
      const code = (err as { code?: number }).code;
      if (code === 4001) {
        setPayError("Payment cancelled.");
      } else {
        setPayError(err instanceof Error ? err.message : String(err));
      }
    } finally {
      setPaying(false);
    }
  }

  if (!id) return <Centered>Missing request id.</Centered>;
  if (error) return <Centered>{error}</Centered>;
  if (!data) return <Centered>Loading…</Centered>;

  const badge = statusBadge(data);
  const showQR = data.status === "pending";

  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      {/* Left — light pay / confirmation panel over animated grid */}
      <main className="relative flex w-full flex-col items-center justify-center overflow-hidden px-8 py-16 lg:flex-1 lg:px-16">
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

        {showQR ? (
          <div className="relative z-10 flex w-full max-w-md flex-col items-center gap-5">
            {/* QR — floating glass card */}
            <div className="flex aspect-square w-full items-center justify-center rounded-[28px] bg-white/25 p-7 shadow-[0_24px_70px_-28px_rgba(0,0,0,0.35)] ring-1 ring-white/40 backdrop-blur-xl">
              <FancyQR value={data.eip681Uri} size={340} />
            </div>

            {/* Pay with browser wallet (desktop convenience) */}
            {hasWallet && (
              <div className="w-full">
                <button
                  onClick={payWithWallet}
                  disabled={paying}
                  className="btn w-full h-12 justify-center"
                >
                  {paying ? "Confirm in wallet…" : "Pay with wallet"}

                </button>
                {payError && (
                  <p className="mt-2 text-center text-xs text-[var(--down)]">
                    {payError}
                  </p>
                )}
              </div>
            )}

            {/* Link — floating glass field */}
            <button
              onClick={copyLink}
              className="flex w-full items-center justify-between gap-3 rounded-full bg-white/25 px-5 py-4 text-left text-sm shadow-[0_24px_70px_-28px_rgba(0,0,0,0.35)] ring-1 ring-white/40 backdrop-blur-xl transition-colors hover:bg-white/40"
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
          </div>
        ) : (
          <div className="relative z-10 flex flex-col items-center gap-4 rounded-[28px] bg-white/45 px-10 py-12 text-center shadow-[0_24px_70px_-28px_rgba(0,0,0,0.35)] ring-1 ring-black/[0.05] backdrop-blur-xl">
            <div
              className={`animate-pop ${data.status === "confirmed" ? "text-up" : "text-foreground"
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
              className={`h-2 w-2 rounded-full ${badge.dotCls} ${badge.live ? "animate-soft-pulse" : ""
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
        text: `Detected, confirming ${d.confirmations ?? 0}/${d.confirmationsRequired ?? 1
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
