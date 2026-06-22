import { ImageResponse } from "next/og";

// Shared editorial brand card used by both opengraph-image and twitter-image.
// Kept in a non-route folder (leading underscore) so it isn't treated as a
// route; the route files supply their own statically-parsed segment config.
export const ogSize = { width: 1200, height: 630 };
export const ogAlt = "paylink — request crypto, know the second it's paid";

export function renderCard() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#f3f2ee",
          padding: 80,
          color: "#111111",
        }}
      >
        {/* Top: brand mark tile + wordmark */}
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 84,
              height: 84,
              borderRadius: 22,
              background: "#111111",
            }}
          >
            <svg
              width="50"
              height="50"
              viewBox="0 0 24 24"
              fill="none"
              stroke="url(#g)"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <defs>
                <linearGradient id="g" x1="0" y1="0" x2="24" y2="24">
                  <stop offset="0" stopColor="#f7e92b" />
                  <stop offset="1" stopColor="#b4f000" />
                </linearGradient>
              </defs>
              <circle cx="12" cy="12" r="9.5" />
              <path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8" />
              <path d="M12 18V6" />
            </svg>
          </div>
          <div style={{ fontSize: 56, fontWeight: 800, letterSpacing: -2 }}>
            paylink
          </div>
        </div>

        {/* Middle: headline */}
        <div
          style={{
            display: "flex",
            fontSize: 76,
            fontWeight: 700,
            lineHeight: 1.05,
            letterSpacing: -2,
            maxWidth: 960,
          }}
        >
          Request crypto. Know the second it&apos;s paid.
        </div>

        {/* Bottom: chip + accent bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 16,
              background: "#111111",
              color: "#f3f2ee",
              borderRadius: 9999,
              padding: "16px 28px",
              fontSize: 28,
            }}
          >
            <div
              style={{
                width: 14,
                height: 14,
                borderRadius: 9999,
                background: "#1f9d57",
              }}
            />
            USDC · Base Sepolia
          </div>
          <div
            style={{
              width: 220,
              height: 18,
              borderRadius: 9999,
              background: "linear-gradient(90deg, #f7e92b, #b4f000)",
            }}
          />
        </div>
      </div>
    ),
    { ...ogSize },
  );
}
