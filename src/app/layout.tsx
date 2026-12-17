import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { Nav } from "@/components/Nav";
import { ThemeProvider } from "@/components/ThemeProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nifty & Portfolio Suite | Sagar Vakharia",
  description:
    "Multi-route stock portfolio, global markets, GIFT Nifty, BTST command center & daily research dashboard by Sagar Vakharia.",
  authors: [
    {
      name: "Sagar Vakharia",
      url: "https://www.linkedin.com/in/sagar-vakharia-869a4b16a/",
    },
  ],
  creator: "Sagar Vakharia",
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('nifty-suite-theme');if(t==='light'){document.documentElement.classList.remove('dark');document.documentElement.style.colorScheme='light';}else{document.documentElement.classList.add('dark');document.documentElement.style.colorScheme='dark';}}catch(e){document.documentElement.classList.add('dark');}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="bg-slate-50 dark:bg-[#060a14] text-slate-900 dark:text-slate-100 min-h-screen antialiased flex flex-col overflow-x-hidden">
        <ThemeProvider>
          <div className="h-1 w-full bg-gradient-to-r from-indigo-500 via-emerald-400 to-cyan-400" />
          <main className="flex-1 w-full min-w-0 max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-10">
            <Nav />
            {children}
            <Footer />
          </main>
        </ThemeProvider>
      </body>
    </html>
  );
}
