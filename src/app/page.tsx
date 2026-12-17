"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Line } from "react-chartjs-2";
import { ensureChartsRegistered } from "@/components/ChartRegistry";
import { DATES, STOCKS, type StockItem } from "@/lib/marketData";

ensureChartsRegistered();

type SortKey = "m1_desc" | "m1_asc" | "d1_desc" | "div_desc" | "name_asc";

function fmtPct(v: number) {
  return `${v > 0 ? "+" : ""}${v.toFixed(2)}%`;
}

function fmtPrice(v: number) {
  return `₹${v.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function PortfolioPage() {
  const [activeSector, setActiveSector] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("m1_desc");
  const [moverMode, setMoverMode] = useState<"1m" | "1d">("1m");
  const [usdInr, setUsdInr] = useState<{ rate: number; source: string }>({ rate: 92.9955, source: "snapshot" });

  useEffect(() => {
    fetch("/api/fx")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.usdInr) setUsdInr({ rate: d.usdInr, source: d.source ?? "live" });
      })
      .catch(() => {});
  }, []);

  const sectors = useMemo(
    () => ["All", ...Array.from(new Set(STOCKS.map((s) => s.sector)))],
    []
  );

  const movers = useMemo(() => {
    const sorted = [...STOCKS].sort((a, b) =>
      moverMode === "1m" ? b.pct1M - a.pct1M : b.pct1D - a.pct1D
    );
    return {
      topGainer: sorted[0],
      runnerGainer: sorted[1],
      topLoser: sorted[sorted.length - 1],
      runnerLoser: sorted[sorted.length - 2],
    };
  }, [moverMode]);

  const filteredStocks = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = STOCKS.filter((s) => {
      const matchesSector = activeSector === "All" || s.sector === activeSector;
      const matchesSearch =
        !q ||
        s.ticker.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.sector.toLowerCase().includes(q);
      return matchesSector && matchesSearch;
    });

    return [...list].sort((a, b) => {
      if (sortKey === "m1_desc") return b.pct1M - a.pct1M;
      if (sortKey === "m1_asc") return a.pct1M - b.pct1M;
      if (sortKey === "d1_desc") return b.pct1D - a.pct1D;
      if (sortKey === "div_desc") return (b.divYield ?? -1) - (a.divYield ?? -1);
      return a.ticker.localeCompare(b.ticker);
    });
  }, [activeSector, searchTerm, sortKey]);

  const getMoverVal = (s: StockItem) => (moverMode === "1m" ? s.pct1M : s.pct1D);

  return (
    <div className="space-y-6">
      {/* Compact Global Pulse & USD/INR Strip */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-[#0b1220] rounded-xl border border-slate-800/90 p-3">
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
            <span>🇺🇸 S&amp;P 500</span>
            <span>Nov 27</span>
          </div>
          <div className="text-base font-bold text-white tabular-nums mt-1">7,297.49</div>
          <div className="text-xs font-semibold text-emerald-400 tabular-nums">+1.60% (+114.71)</div>
        </div>

        <div className="bg-[#0b1220] rounded-xl border border-slate-800/90 p-3">
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
            <span>🇺🇸 Nasdaq</span>
            <span>Nov 27</span>
          </div>
          <div className="text-base font-bold text-white tabular-nums mt-1">24,129.50</div>
          <div className="text-xs font-semibold text-emerald-400 tabular-nums">+2.31% (+543.70)</div>
        </div>

        <div className="bg-[#0b1220] rounded-xl border border-slate-800/90 p-3">
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
            <span>🇸🇬 STI (SGX)</span>
            <span>Nov 27</span>
          </div>
          <div className="text-base font-bold text-white tabular-nums mt-1">4,995.23</div>
          <div className="text-xs font-semibold text-emerald-400 tabular-nums">+0.66% (+32.59)</div>
        </div>

        <div className="bg-[#0b1220] rounded-xl border border-slate-800/90 p-3">
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
            <span>🇩🇪 DAX</span>
            <span>Nov 27</span>
          </div>
          <div className="text-base font-bold text-white tabular-nums mt-1">25,441.24</div>
          <div className="text-xs font-semibold text-emerald-400 tabular-nums">+0.90% (+225.72)</div>
        </div>

        <div className="bg-[#0b1220] rounded-xl border border-slate-800/90 p-3">
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
            <span>💱 USD / INR</span>
            <span className="capitalize">{usdInr.source}</span>
          </div>
          <div className="text-base font-bold text-white tabular-nums mt-1">₹{usdInr.rate.toFixed(2)}</div>
          <div className="text-xs font-semibold text-rose-400 tabular-nums">+0.59% vs Nov 26</div>
        </div>

        <Link
          href="/btst"
          className="text-left bg-indigo-950/50 hover:bg-indigo-950/80 rounded-xl border border-indigo-500/40 p-3 transition"
        >
          <div className="flex items-center justify-between text-[11px] font-semibold text-indigo-300">
            <span>🇮🇳 Nifty Mon Open</span>
            <span>Signal →</span>
          </div>
          <div className="text-base font-bold text-white tabular-nums mt-1">Gap-Up Bias</div>
          <div className="text-xs font-semibold text-emerald-400 tabular-nums">GIFT Nifty +175.7 pts</div>
        </Link>
      </section>

      {/* What Moved Most + Upcoming Earnings & Events */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-[#0b1220] rounded-2xl border border-slate-800/90 p-4 lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              What Moved Most
            </h2>
            <div className="flex items-center gap-1 bg-[#060a14] border border-slate-800 p-0.5 rounded-lg text-xs">
              <button
                type="button"
                onClick={() => setMoverMode("1m")}
                className={`px-2.5 py-1 rounded-md font-medium transition ${
                  moverMode === "1m"
                    ? "bg-indigo-600 text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                1-Month
              </button>
              <button
                type="button"
                onClick={() => setMoverMode("1d")}
                className={`px-2.5 py-1 rounded-md font-medium transition ${
                  moverMode === "1d"
                    ? "bg-indigo-600 text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                1-Day (Nov 27)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-emerald-950/30 border border-emerald-500/30">
              <div className="text-xs font-semibold text-emerald-400 uppercase tracking-wide mb-2">
                Top {moverMode === "1m" ? "1M" : "1D"} Gainers
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-bold text-white text-sm">{movers.topGainer.ticker}</span>
                    <span className="text-xs text-slate-400 ml-1.5">{fmtPrice(movers.topGainer.price)}</span>
                  </div>
                  <span className="text-sm font-bold text-emerald-400 tabular-nums">
                    {fmtPct(getMoverVal(movers.topGainer))}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-medium">
                    {movers.runnerGainer.ticker} · {fmtPrice(movers.runnerGainer.price)}
                  </span>
                  <span className="font-semibold text-emerald-400 tabular-nums">
                    {fmtPct(getMoverVal(movers.runnerGainer))}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-rose-950/30 border border-rose-500/30">
              <div className="text-xs font-semibold text-rose-400 uppercase tracking-wide mb-2">
                Top {moverMode === "1m" ? "1M" : "1D"} Decliners
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-bold text-white text-sm">{movers.topLoser.ticker}</span>
                    <span className="text-xs text-slate-400 ml-1.5">{fmtPrice(movers.topLoser.price)}</span>
                  </div>
                  <span className="text-sm font-bold text-rose-400 tabular-nums">
                    {fmtPct(getMoverVal(movers.topLoser))}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-medium">
                    {movers.runnerLoser.ticker} · {fmtPrice(movers.runnerLoser.price)}
                  </span>
                  <span className="font-semibold text-rose-400 tabular-nums">
                    {fmtPct(getMoverVal(movers.runnerLoser))}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-[#0b1220] rounded-2xl border border-slate-800/90 p-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
            Upcoming Earnings &amp; Events
          </h2>
          <div className="space-y-2.5 text-sm">
            <div className="p-2.5 rounded-xl bg-amber-950/30 border border-amber-500/30">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-amber-300">Q3 FY27 Earnings Cycle</span>
                <span className="text-xs font-medium text-amber-400">Jan–Feb 2027</span>
              </div>
              <p className="text-xs text-amber-200/80 mt-0.5">
                Q2 FY27 results wrapped in Oct–Nov 2026. Next: <span className="font-semibold">NMDC</span> est. Feb 8–9, 2027.
              </p>
            </div>
            <ul className="space-y-1.5 text-xs text-slate-300">
              <li className="flex items-center justify-between py-1 border-b border-slate-800/80">
                <span><strong className="text-white">HINDZINC</strong> · CDSL e-Voting</span>
                <span className="font-medium text-slate-400">Closes Dec 3, 2026</span>
              </li>
              <li className="flex items-center justify-between py-1 border-b border-slate-800/80">
                <span><strong className="text-white">BAJAJHIND</strong> · EGM</span>
                <span className="font-medium text-slate-400">Dec 14, 2026</span>
              </li>
              <li className="flex items-center justify-between py-1">
                <span><strong className="text-white">IRBINVIT</strong> · Postal Ballot e-Voting</span>
                <span className="font-medium text-slate-400">Nov 29–Dec 28</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Portfolio Holdings Filter & Grid */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-xl font-bold text-white">Portfolio Holdings ({STOCKS.length} Stocks)</h2>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-950/60 text-amber-300 border border-amber-500/30">
              Weekend Snapshot · Nov 27–29, 2026
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter ticker or company..."
              className="px-3 py-1.5 text-sm bg-[#0b1220] border border-slate-700/80 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 w-full sm:w-56"
            />
            <select
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
              className="px-3 py-1.5 text-sm bg-[#0b1220] border border-slate-700/80 rounded-lg text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="m1_desc">Sort: 1M % (High → Low)</option>
              <option value="m1_asc">Sort: 1M % (Low → High)</option>
              <option value="d1_desc">Sort: 1D % (High → Low)</option>
              <option value="div_desc">Sort: Dividend Yield</option>
              <option value="name_asc">Sort: Ticker (A → Z)</option>
            </select>
          </div>
        </div>

        {/* Sector Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {sectors.map((sec) => {
            const active = sec === activeSector;
            return (
              <button
                key={sec}
                type="button"
                onClick={() => setActiveSector(sec)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                  active
                    ? "bg-indigo-600 text-white"
                    : "bg-[#0b1220] border border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white"
                }`}
              >
                {sec}
              </button>
            );
          })}
        </div>

        {filteredStocks.length === 0 ? (
          <div className="text-center py-12 bg-[#0b1220] rounded-2xl border border-slate-800 text-slate-400 text-sm">
            No matching stocks found. Try clearing your search or selecting &ldquo;All&rdquo; sectors.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredStocks.map((s) => {
              const up1M = s.pct1M >= 0;
              const up1D = s.pct1D >= 0;
              const stroke = up1M ? "#10b981" : "#fb7185";
              const fill = up1M ? "rgba(16, 185, 129, 0.12)" : "rgba(251, 113, 133, 0.12)";

              return (
                <article
                  key={s.ticker}
                  className="bg-[#0b1220] rounded-2xl border border-slate-800/90 hover:border-slate-700 p-4 flex flex-col justify-between transition shadow-lg shadow-black/20"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-bold text-white">{s.ticker}</h3>
                          <span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                            {s.exchange}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">{s.name}</p>
                      </div>

                      <div className="text-right">
                        <div className="text-lg font-bold text-white tabular-nums">{fmtPrice(s.price)}</div>
                        <div
                          className={`text-xs font-medium tabular-nums ${
                            up1D ? "text-emerald-400" : "text-rose-400"
                          }`}
                        >
                          1D: {s.change1D >= 0 ? "+" : ""}
                          {s.change1D.toFixed(2)} ({fmtPct(s.pct1D)})
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 mt-2.5">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-indigo-950/80 text-indigo-300 border border-indigo-500/30">
                          {s.sector}
                        </span>
                        <span className="text-[11px] text-slate-500">via {s.source}</span>
                      </div>
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded-md border tabular-nums ${
                          up1M
                            ? "bg-emerald-950/60 text-emerald-400 border-emerald-500/30"
                            : "bg-rose-950/60 text-rose-400 border-rose-500/30"
                        }`}
                      >
                        1M: {fmtPct(s.pct1M)}
                      </span>
                    </div>

                    <div className="relative h-24 mt-3">
                      <Line
                        data={{
                          labels: DATES,
                          datasets: [
                            {
                              data: s.series,
                              borderColor: stroke,
                              backgroundColor: fill,
                              borderWidth: 2,
                              fill: true,
                              tension: 0.25,
                              pointRadius: 0,
                              pointHoverRadius: 4,
                            },
                          ],
                        }}
                        options={{
                          responsive: true,
                          maintainAspectRatio: false,
                          plugins: {
                            legend: { display: false },
                            tooltip: {
                              mode: "index",
                              intersect: false,
                              callbacks: {
                                label: (ctx) => ` ₹${Number(ctx.parsed.y).toFixed(2)}`,
                              },
                            },
                          },
                          scales: {
                            x: { display: false },
                            y: {
                              display: true,
                              ticks: { maxTicksLimit: 3, font: { size: 10 }, color: "#64748b" },
                              grid: { color: "rgba(30, 41, 59, 0.5)" },
                            },
                          },
                        }}
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-2 mt-3 pt-2.5 border-t border-slate-800/80 text-xs">
                      <div>
                        <span className="text-slate-500 block">P/E</span>
                        <span className="font-semibold text-slate-200 tabular-nums">{s.pe.toFixed(2)}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Div Yield</span>
                        <span className="font-semibold text-slate-200 tabular-nums">
                          {s.divYield !== null ? `${s.divYield.toFixed(2)}%` : "—"}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">52W Range</span>
                        <span className="font-semibold text-slate-200 tabular-nums">
                          ₹{s.low52.toFixed(0)}–{s.high52.toFixed(0)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-slate-800/80 space-y-1.5">
                    {s.headlines.map((h) => (
                      <a
                        key={h.url}
                        href={h.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block text-xs text-slate-400 hover:text-indigo-300 leading-snug"
                      >
                        <span className="font-medium text-slate-200">{h.source}:</span> {h.title} ↗
                      </a>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
