"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[Application Error Boundary]", error.digest ?? error.name);
  }, [error]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center p-4">
      <section className="glass-card rounded-[28px] p-7 sm:p-10 max-w-lg w-full text-center space-y-5">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl glass-subcard text-rose-600 dark:text-rose-300 font-bold text-xl mx-auto">
          !
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Something went wrong
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            An unexpected error interrupted loading this view. No account data was exposed. Try refreshing or return to your portfolio.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="glass-cta-dark px-5 py-2.5 rounded-full text-sm font-semibold transition"
          >
            Try again
          </button>
          <Link
            href="/"
            className="glass-subcard px-5 py-2.5 rounded-full text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-white/80 dark:hover:bg-slate-800/80 transition"
          >
            Back to Portfolio
          </Link>
        </div>
      </section>
    </div>
  );
}
