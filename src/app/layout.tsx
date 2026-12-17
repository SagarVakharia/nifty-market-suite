import type { Metadata } from "next";
import { Nav } from "@/components/Nav";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nifty & Portfolio Suite | Next.js + Node.js",
  description: "Multi-route stock portfolio, global markets, GIFT Nifty, BTST command center & daily research dashboard",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="bg-[#060a14] text-slate-100 min-h-screen antialiased">
        <div className="h-1 w-full bg-gradient-to-r from-indigo-500 via-emerald-400 to-cyan-400" />
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
          <Nav />
          {children}
        </main>
      </body>
    </html>
  );
}
