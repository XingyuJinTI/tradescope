import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { DemoStateProvider } from "@/lib/demo-state";
import { Shell } from "@/components/shared/Shell";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "TradeScope — Surveillance investigation workbench (demo)",
  description: "From surveillance alert to an explainable, evidence-backed analyst decision. Concept demo with 100% synthetic data.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#0b1b33" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
      <body className="bg-slate-50 text-slate-900">
        <DemoStateProvider>
          <Shell>{children}</Shell>
        </DemoStateProvider>
      </body>
    </html>
  );
}
