import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "White & Gold AI Solutions — Leads API",
  description:
    "Secure REST API for real-estate leads in the Greater Toronto Area.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
