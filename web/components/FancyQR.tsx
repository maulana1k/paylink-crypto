"use client";

import { useEffect, useRef } from "react";

// Styled QR via qr-code-styling: rounded dots, extra-rounded finder squares,
// and an orange accent on the finder dots. Dynamic-imported in an effect so the
// DOM-touching lib never runs during static prerender.
export default function FancyQR({
  value,
  size = 240,
}: {
  value: string;
  size?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const qrRef = useRef<any>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { default: QRCodeStyling } = await import("qr-code-styling");
      if (cancelled || !ref.current) return;
      qrRef.current = new QRCodeStyling({
        width: size,
        height: size,
        type: "svg",
        data: value,
        margin: 0,
        qrOptions: { errorCorrectionLevel: "M" },
        dotsOptions: {
          type: "rounded",
          gradient: {
            type: "linear",
            rotation: 0.8,
            colorStops: [
              { offset: 0, color: "#161616" },
              { offset: 1, color: "#3a3a3a" },
            ],
          },
        },
        cornersSquareOptions: { type: "extra-rounded", color: "#111111" },
        cornersDotOptions: { type: "dot", color: "#ff5b29" },
        backgroundOptions: { color: "transparent" },
      });
      ref.current.innerHTML = "";
      qrRef.current.append(ref.current);
    })();
    return () => {
      cancelled = true;
    };
  }, [size]);

  useEffect(() => {
    if (qrRef.current) qrRef.current.update({ data: value });
  }, [value]);

  return (
    <div ref={ref} style={{ width: size, height: size }} aria-label="Payment QR" />
  );
}
