import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { MotionShell, PageTransition } from "@/components/MotionPrimitives";
import { SidebarNav, TopGlassBar } from "@/components/Nav";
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

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('nifty-suite-theme');if(t==='dark'){document.documentElement.classList.add('dark');document.documentElement.style.colorScheme='dark';}else{document.documentElement.classList.remove('dark');document.documentElement.style.colorScheme='light';}}catch(e){document.documentElement.classList.remove('dark');}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen antialiased flex flex-col overflow-x-hidden">
        <ThemeProvider>
          <MotionShell>
            <div className="flex-1 w-full max-w-[1440px] mx-auto p-2.5 sm:p-5 lg:p-6 flex flex-col lg:flex-row gap-3 sm:gap-4 lg:gap-5 overflow-x-hidden">
              <SidebarNav />
              <div className="flex-1 min-w-0 flex flex-col gap-3 sm:gap-4 lg:gap-5">
                <TopGlassBar />
                <main className="glass-stage rounded-[22px] sm:rounded-[26px] p-3.5 sm:p-6 lg:p-7 flex-1 flex flex-col justify-between min-w-0 overflow-x-hidden">
                  <PageTransition>{children}</PageTransition>
                  <Footer />
                </main>
              </div>
            </div>
          </MotionShell>
        </ThemeProvider>
      </body>
    </html>
  );
}
