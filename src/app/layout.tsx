import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";

export const metadata: Metadata = {
  title: "CivicAid + AgentLens — Open Agentic Web",
  description:
    "Privacy-first federated public-service agent network (CivicAid) paired with a reusable WWAW manifest validator and PII consent inspector (AgentLens).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased bg-slate-50 text-slate-900">
        {children}
        <Script type="module" src="/runtime.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
