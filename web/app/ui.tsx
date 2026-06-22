import Link from "next/link";

// NetworkPill renders a small status pill for the active network.
export function NetworkPill() {
  return (
    <span className="net-pill">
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
      className="font-display text-xl font-bold tracking-tight text-foreground"
    >
      Paylink
    </Link>
  );
}
