import type { Metadata } from "next";
import { AppFrame } from "@/components/AppFrame";
import { AuthProvider } from "@/components/AuthProvider";
import { MotionShell } from "@/components/MotionPrimitives";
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
          <AuthProvider>
            <MotionShell>
              <AppFrame>{children}</AppFrame>
            </MotionShell>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
