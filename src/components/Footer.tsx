import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-14 pt-8 pb-6 border-t border-slate-200 dark:border-slate-800/80 text-sm text-slate-600 dark:text-slate-400">
      <div className="bg-white dark:bg-[#0b1220]/70 border border-slate-200 dark:border-slate-800/80 rounded-2xl p-6 sm:p-7 space-y-5 shadow-sm dark:shadow-none">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-base font-semibold text-slate-900 dark:text-white">
              Nifty &amp; Portfolio Suite
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              Built by <span className="text-slate-900 dark:text-slate-200 font-medium">Sagar Vakharia</span> ·{" "}
              &copy; 2026 Sagar Vakharia. All rights reserved.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href="https://www.linkedin.com/in/sagar-vakharia-869a4b16a/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-medium bg-slate-100 dark:bg-[#060a14] border border-slate-200 dark:border-slate-700/80 text-slate-800 dark:text-slate-200 hover:border-indigo-400 dark:hover:border-indigo-500/60 hover:text-slate-950 dark:hover:text-white transition"
            >
              <svg
                className="w-4 h-4 text-[#0A66C2]"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
              </svg>
              LinkedIn
            </a>

            <a
              href="https://github.com/SagarVakharia"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-medium bg-slate-100 dark:bg-[#060a14] border border-slate-200 dark:border-slate-700/80 text-slate-800 dark:text-slate-200 hover:border-indigo-400 dark:hover:border-indigo-500/60 hover:text-slate-950 dark:hover:text-white transition"
            >
              <svg
                className="w-4 h-4 text-slate-800 dark:text-slate-200"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M12 2A10 10 0 0 0 2 12c0 4.42 2.87 8.17 6.84 9.5.5.08.66-.23.66-.5v-1.69c-2.77.6-3.36-1.34-3.36-1.34-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.87 1.52 2.34 1.07 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.92 0-1.11.38-2 1.03-2.71-.1-.25-.45-1.29.1-2.64 0 0 .84-.27 2.75 1.02.79-.22 1.65-.33 2.5-.33.85 0 1.71.11 2.5.33 1.91-1.29 2.75-1.02 2.75-1.02.55 1.35.2 2.39.1 2.64.65.71 1.03 1.6 1.03 2.71 0 3.82-2.34 4.66-4.57 4.91.36.31.69.92.69 1.85V21c0 .27.16.59.67.5C19.14 20.16 22 16.42 22 12A10 10 0 0 0 12 2z" />
              </svg>
              GitHub
            </a>

            <a
              href="https://github.com/SagarVakharia/nifty-market-suite"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950/80 hover:text-indigo-900 dark:hover:text-white transition"
            >
              Source Repo ↗
            </a>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          <p>
            <strong className="text-slate-700 dark:text-slate-300">Disclaimer:</strong> Market data, BTST signals, and research ideas are provided strictly for informational and educational purposes only and do not constitute SEBI-registered financial or investment advice.
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 shrink-0 text-slate-500">
            <span>Quotes: Yahoo Finance &amp; ExchangeRate-API</span>
            <Link href="/api/health" className="hover:text-slate-800 dark:hover:text-slate-300 transition">
              API Status
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
