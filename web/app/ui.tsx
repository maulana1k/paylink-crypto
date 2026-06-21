import Link from "next/link";

// NetworkPill renders a wallet-chip style badge for the active network.
export function NetworkPill() {
  return (
    <span className="net-pill font-mono">
      <span className="net-dot" aria-hidden />
      Base Sepolia testnet
    </span>
  );
}

// BrandMark is the wordmark, linking home.
export function BrandMark() {
  return (
    <Link
      href="/"
      className="text-xl font-bold tracking-tight text-foreground"
    >
      paylink
    </Link>
  );
}
