"use client";

import { usePathname } from "next/navigation";
import { Footer } from "@/components/Footer";
import { PageTransition } from "@/components/MotionPrimitives";
import { SidebarNav, TopGlassBar } from "@/components/Nav";

export function AppFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const isAuthPage =
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password";

  if (isAuthPage) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center px-3 py-8">
        <PageTransition>{children}</PageTransition>
      </div>
    );
  }

  return (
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
  );
}
