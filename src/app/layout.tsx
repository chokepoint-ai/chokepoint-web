import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

const isNoIndex = process.env.NEXT_PUBLIC_NOINDEX !== "false";

export const metadata: Metadata = {
  title: "ChokePoint AI — Decision & Execution OS",
  description: "Smetti di costruire la cosa sbagliata 10 volte piu' velocemente.",
  robots: isNoIndex ? { index: false, follow: false } : undefined,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="it">
      <body className="bg-slate-950 text-slate-100 antialiased">{children}</body>
    </html>
  );
}
