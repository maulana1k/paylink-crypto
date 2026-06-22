import { ImageResponse } from "next/og";

// Apple touch icon — same brand mark as icon.tsx, sized to Apple's 180×180 with
// a touch more breathing room. Statically generated at build time.
export const dynamic = "force-static";
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#111111",
          borderRadius: 40,
        }}
      >
        <svg
          width="104"
          height="104"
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
    ),
    { ...size },
  );
}
