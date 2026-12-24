import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ClearMux — Private Invoice Uniqueness & Muxed Repayment Router on Stellar",
  description:
    "Prevent invoice double-financing without exposing lender books. Built on Stellar Protocol 25 (Poseidon2) and Protocol 30 (W... Muxed Contract Addresses).",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="antialiased selection:bg-emerald-500/30 selection:text-emerald-200">
        {children}
      </body>
    </html>
  );
}
