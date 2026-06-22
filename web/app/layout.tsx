import type { Metadata } from "next";
import { Bricolage_Grotesque, JetBrains_Mono } from "next/font/google";
import "./globals.css";

// Bricolage Grotesque — characterful display for the wordmark + big headings.
const display = Bricolage_Grotesque({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["400", "600", "700", "800"],
});

// JetBrains Mono — the editorial workhorse: body, labels, nav, numbers.
const mono = JetBrains_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

const title = "paylink · request crypto, know the second it's paid";
const description =
  "Shareable USDC payment links that confirm themselves on-chain. No signup, no fees.";

export const metadata: Metadata = {
  metadataBase: new URL("https://paylink-183820388674.asia-southeast1.run.app"),
  title,
  description,
  openGraph: {
    title,
    description,
    type: "website",
    siteName: "paylink",
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${mono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
