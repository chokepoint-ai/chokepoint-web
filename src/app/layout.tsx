import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "ChokePoint AI — Decision & Execution OS",
  description: "Smetti di costruire la cosa sbagliata 10 volte piu' velocemente.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="it">
      <body className="bg-slate-950 text-slate-100 antialiased">{children}</body>
    </html>
  );
}
