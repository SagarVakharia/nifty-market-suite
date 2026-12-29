import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-4">
      <section className="glass-card rounded-[28px] p-7 sm:p-10 max-w-lg w-full text-center space-y-5">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl glass-subcard text-sky-600 dark:text-sky-300 font-bold text-xl mx-auto">
          404
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Page not found
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            The route you entered does not exist or has moved. Return to your workspace dashboard or sign in to continue.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link href="/" className="glass-cta-dark px-5 py-2.5 rounded-full text-sm font-semibold transition">
            Go to Portfolio
          </Link>
          <Link
            href="/login"
            className="glass-subcard px-5 py-2.5 rounded-full text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-white/80 dark:hover:bg-slate-800/80 transition"
          >
            Sign in
          </Link>
        </div>
      </section>
    </div>
  );
}
