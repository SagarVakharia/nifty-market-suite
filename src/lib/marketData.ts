export interface Headline {
  title: string;
  source: string;
  url: string;
}

export interface StockItem {
  ticker: string;
  exchange: string;
  name: string;
  sector: string;
  source: string;
  price: number;
  prevClose: number;
  change1M: number;
  pct1M: number;
  change1D: number;
  pct1D: number;
  pe: number;
  divYield: number | null;
  low52: number;
  high52: number;
  series: number[];
  headlines: Headline[];
}

export const DATES = [
  "Oct 28", "Oct 29", "Oct 30", "Nov 02", "Nov 03", "Nov 04", "Nov 05", "Nov 06",
  "Nov 09", "Nov 11", "Nov 12", "Nov 13", "Nov 16", "Nov 17", "Nov 18", "Nov 19",
  "Nov 20", "Nov 23", "Nov 25", "Nov 26", "Nov 27"
];

const RAW_STOCKS = [
  {
    ticker: "HDFCBANK", exchange: "NSE", name: "HDFC Bank Ltd", sector: "Banking & Finance",
    source: "CDSL e-Voting & NSDL Ballot",
    price: 857.25, prevClose: 862.00, change1M: 171.95, pct1M: 25.09,
    pe: 16.51, divYield: 1.52, low52: 669.20, high52: 1017.50,
    series: [685.30, 683.30, 692.80, 700.00, 725.50, 736.70, 760.00, 788.25, 798.15, 806.60, 812.30, 804.00, 816.50, 814.95, 808.15, 821.80, 846.00, 817.80, 846.20, 862.00, 857.25],
    headlines: [
      { title: "Rallies ~25% in Nov on FPI inflows & 18.8% YoY deposit growth, reclaiming #2 market cap", source: "Kotak Neo", url: "https://www.kotakneo.com/news/stocks/hdfc-bank-regains-indias-second-largest-market-cap-position-in-november-on-strong-fundamentals/" }
    ]
  },
  {
    ticker: "BEL", exchange: "NSE", name: "Bharat Electronics Ltd", sector: "Defence & Power",
    source: "Dividend Credit & e-Voting",
    price: 411.45, prevClose: 404.50, change1M: 48.10, pct1M: 13.24,
    pe: 47.04, divYield: 0.45, low52: 354.55, high52: 473.45,
    series: [363.35, 370.00, 369.90, 376.50, 380.10, 398.00, 395.10, 396.00, 394.55, 399.00, 404.80, 400.85, 401.40, 399.55, 395.80, 404.20, 402.00, 395.80, 404.30, 404.50, 411.45],
    headlines: [
      { title: "Top Nifty 50 gainer on Nov 27 (+1.72%) despite broader market dip", source: "Angel One", url: "https://www.angelone.in/news/market-updates/top-gainers-and-losers-on-november-27-2026-bharat-electronics-and-jsw-steel-gain-while-shriram-finance-drops-over-3" },
      { title: "Wins ₹619 Cr defence orders; order book stands at ₹68,717 Cr", source: "Kotak Neo", url: "https://www.kotakneo.com/news/stocks/bel-shares-in-focus-after-619-crore-order-win/" }
    ]
  },
  {
    ticker: "HINDZINC", exchange: "NSE", name: "Hindustan Zinc Ltd", sector: "Metals & Mining",
    source: "CDSL e-Voting & Q2 Letter",
    price: 545.00, prevClose: 526.60, change1M: 38.20, pct1M: 7.54,
    pe: 11.06, divYield: 2.02, low52: 472.65, high52: 733.00,
    series: [506.80, 516.50, 505.80, 518.00, 526.50, 550.15, 570.75, 568.10, 575.95, 579.00, 567.35, 554.85, 550.20, 550.00, 527.00, 529.00, 521.60, 528.95, 519.70, 526.60, 545.00],
    headlines: [
      { title: "Shares rally on Nov 27 as silver and base metal prices rebound", source: "Upstox", url: "https://upstox.com/news/market-news/stocks/hindustan-zinc-vedanta-aluminium-vedanta-group-shares-rally-on-nov-27-check-details/article-204074/" },
      { title: "Board clears ₹80,000 Cr expansion to raise capacity from 1.1 to 2.0 MTPA", source: "HDFC Sky", url: "https://hdfcsky.com/news/hindustan-zinc-board-clears-rs-80000-cr-expansion-to-augment-capacity-from-1-1-mtpa-to-2-0-mtpa" }
    ]
  },
  {
    ticker: "BHEL", exchange: "NSE", name: "Bharat Heavy Electricals Ltd", sector: "Defence & Power",
    source: "Final Dividend Intimation",
    price: 421.95, prevClose: 418.95, change1M: 16.65, pct1M: 4.11,
    pe: 51.07, divYield: 0.33, low52: 239.17, high52: 464.00,
    series: [405.30, 401.95, 387.60, 394.95, 400.00, 423.85, 418.10, 418.80, 422.95, 432.00, 431.20, 436.30, 430.10, 430.65, 421.70, 435.00, 433.65, 415.70, 413.50, 418.95, 421.95],
    headlines: [
      { title: "Clinches Power Grid NOA for Barmer-II HVDC synchronous condensers", source: "Dayco India", url: "https://daycoindia.com/news.php" },
      { title: "Q2 FY27 net profit jumped 120% YoY to ₹810 Cr on 24% revenue growth", source: "Kotak Neo", url: "https://www.kotakneo.com/news/stocks/bhel-share-price-in-focus-as-company-announces-q2-fy27-results/" }
    ]
  },
  {
    ticker: "SAIL", exchange: "NSE", name: "Steel Authority of India Ltd", sector: "Metals & Mining",
    source: "Final Dividend Intimation",
    price: 163.95, prevClose: 160.96, change1M: 1.95, pct1M: 1.20,
    pe: 12.07, divYield: 1.43, low52: 124.00, high52: 209.70,
    series: [162.00, 161.00, 161.00, 165.30, 167.50, 170.49, 172.30, 171.60, 169.59, 175.48, 177.70, 176.20, 168.75, 171.31, 164.00, 164.43, 164.11, 162.00, 161.10, 160.96, 163.95],
    headlines: [
      { title: "Q2 FY27 PAT surged 315% YoY to ₹1,774 Cr as debt fell, though coking coal costs weighed on margins", source: "Investing.com", url: "https://www.investing.com/news/company-news/sail-q2-fy27-slides-profit-surges-315-as-debt-falls-shares-drop-4-93CH-4977530" }
    ]
  },
  {
    ticker: "NMDC", exchange: "NSE", name: "NMDC Ltd", sector: "Metals & Mining",
    source: "68th AGM e-Voting Notice",
    price: 67.96, prevClose: 67.24, change1M: 0.46, pct1M: 0.68,
    pe: 8.04, divYield: 5.15, low52: 65.15, high52: 97.49,
    series: [67.50, 67.54, 67.34, 68.42, 68.20, 69.90, 70.41, 70.40, 71.50, 71.70, 71.07, 69.80, 68.92, 69.30, 68.24, 68.20, 68.90, 67.40, 66.69, 67.24, 67.96],
    headlines: [
      { title: "LIC stake disclosure filed Nov 18; Q2 FY27 revenue up 4.1% YoY to ₹6,638 Cr", source: "Economic Times", url: "https://economictimes.indiatimes.com/nmdc-ltd/stocksupdate/companyid-11633.cms" }
    ]
  },
  {
    ticker: "ALLCARGO", exchange: "NSE", name: "Allcargo Logistics Ltd", sector: "Logistics",
    source: "NSDL Postal Ballot",
    price: 9.12, prevClose: 9.13, change1M: -0.06, pct1M: -0.66,
    pe: 41.45, divYield: null, low52: 7.11, high52: 14.22,
    series: [9.16, 9.46, 9.26, 9.72, 9.77, 9.65, 10.09, 9.85, 9.86, 10.06, 10.03, 9.86, 9.81, 9.74, 9.76, 9.59, 9.40, 9.24, 9.09, 9.13, 9.10],
    headlines: [
      { title: "Returned to profitability in Q2 FY27 with ₹19 Cr PAT vs ₹5 Cr loss YoY; revenue up 3.4%", source: "Allcargo Press", url: "https://www.allcargologistics.com/insights/news-press-releases/allcargo-logistics-q2-results-co-posts-rs-19-crore-profit-revenue-rises-3-4" }
    ]
  },
  {
    ticker: "IFCI", exchange: "NSE", name: "IFCI Ltd", sector: "Banking & Finance",
    source: "33rd AGM Notice",
    price: 58.55, prevClose: 57.35, change1M: -0.41, pct1M: -0.70,
    pe: 87.87, divYield: null, low52: 46.23, high52: 107.50,
    series: [58.96, 58.26, 54.67, 57.76, 57.54, 59.42, 61.35, 61.31, 61.64, 63.26, 63.29, 62.21, 62.07, 61.73, 59.73, 61.38, 59.82, 58.77, 57.67, 57.35, 58.55],
    headlines: [
      { title: "Q2 FY27 consolidated PAT rose 1.85% YoY to ₹323.26 Cr on ₹733.04 Cr revenue", source: "Univest", url: "https://univest.in/blogs/ifci-q2-results-fy27-pat-323-crore" }
    ]
  },
  {
    ticker: "IRBINVIT", exchange: "BSE: 540526", name: "IRB InvIT Fund", sector: "Infrastructure",
    source: "CDSL e-Voting & Distribution",
    price: 60.75, prevClose: 61.14, change1M: -0.86, pct1M: -1.40,
    pe: 25.69, divYield: 10.45, low52: 57.06, high52: 65.39,
    series: [61.61, 61.88, 61.84, 63.02, 60.86, 59.78, 60.57, 60.79, 61.42, 61.05, 61.00, 61.27, 61.27, 60.82, 60.69, 60.73, 60.47, 60.42, 60.63, 61.14, 60.75],
    headlines: [
      { title: "Announced Q2 FY27 distribution of ₹1.625/unit; postal ballot e-voting opens Nov 29", source: "IRB Infra", url: "https://www.irb.co.in/home/2018/02/14/irb-infras-spv-achieves-financial-closure-for-its-project-of-6-laning-of-90-kms/" }
    ]
  },
  {
    ticker: "BAJAJHIND", exchange: "NSE", name: "Bajaj Hindusthan Sugar Ltd", sector: "Consumer & Agri",
    source: "NSDL EGM Notice",
    price: 17.55, prevClose: 17.16, change1M: -0.27, pct1M: -1.52,
    pe: 14.25, divYield: null, low52: 14.85, high52: 26.00,
    series: [17.82, 18.05, 17.24, 17.67, 18.07, 18.83, 18.90, 18.59, 18.81, 18.45, 18.24, 18.35, 18.02, 17.79, 16.97, 17.63, 16.97, 16.47, 15.95, 17.16, 17.55],
    headlines: [
      { title: "Board approved 100% divestment of Singapore unit BH(S)PL for $6.26M on Nov 11", source: "Multibagg", url: "https://www.multibagg.ai/market-pulse/articles/bajaj-hindusthan-sugar-subsidiary-sale-announcement-cmwbtxit9001p2mnpy7orws9z" }
    ]
  },
  {
    ticker: "IDEA", exchange: "NSE", name: "Vodafone Idea Ltd", sector: "Telecom & Tech",
    source: "NSDL Ballot & CDSL e-Voting",
    price: 11.55, prevClose: 11.60, change1M: -0.31, pct1M: -2.61,
    pe: 3.37, divYield: null, low52: 8.13, high52: 15.79,
    series: [11.86, 12.12, 11.83, 12.25, 12.26, 12.55, 12.89, 12.76, 12.67, 12.88, 12.97, 12.57, 12.53, 12.30, 12.10, 12.11, 12.15, 11.91, 11.69, 11.60, 11.55],
    headlines: [
      { title: "Skipped Mumbai spectrum renewal; seeks extension in other circles ahead of auction", source: "Business Standard", url: "https://www.business-standard.com/markets/vodafone-idea-ltd-share-price-23040/news" },
      { title: "Q2 FY27 loss widened to ₹5,975 Cr while ARPU jumped ~10% YoY to ₹198", source: "Economic Times", url: "https://economictimes.indiatimes.com/vodafone-idea-ltd/stocksupdate/companyid-3154.cms" }
    ]
  },
  {
    ticker: "HFCL", exchange: "NSE", name: "HFCL Ltd", sector: "Telecom & Tech",
    source: "Dividend Credit & 39th AGM",
    price: 172.48, prevClose: 164.27, change1M: -70.33, pct1M: -28.97,
    pe: 30.29, divYield: 0.12, low52: 59.82, high52: 282.25,
    series: [242.81, 243.46, 231.29, 219.73, 217.30, 228.16, 221.74, 210.66, 206.47, 212.38, 210.02, 205.47, 195.20, 188.19, 197.50, 194.44, 188.00, 178.60, 169.95, 164.27, 172.48],
    headlines: [
      { title: "Rebounded +5.00% on Nov 27 after ~29% monthly slide amid AI & data-centre small-cap sell-off", source: "India Infoline", url: "https://www.indiainfoline.com/news/companies/why-hfcl-shares-are-going-down" }
    ]
  }
];

export const STOCKS: StockItem[] = RAW_STOCKS.map(s => ({
  ...s,
  change1D: +(s.price - s.prevClose).toFixed(2),
  pct1D: +(((s.price - s.prevClose) / s.prevClose) * 100).toFixed(2),
}));

export const GLOBAL_CHARTS_DATA = {
  us: {
    labels: ["Nov 16", "Nov 17", "Nov 18", "Nov 19", "Nov 20", "Nov 23", "Nov 24", "Nov 25", "Nov 27"],
    values: [7416.59, 7340.53, 7323.63, 7175.83, 6910.39, 7237.17, 7201.09, 7182.78, 7297.49],
    color: "#10b981",
  },
  de: {
    labels: ["Nov 16", "Nov 17", "Nov 18", "Nov 19", "Nov 20", "Nov 23", "Nov 24", "Nov 25", "Nov 26", "Nov 27"],
    values: [26598.64, 26045.37, 25736.24, 25463.81, 24802.78, 25337.27, 25017.81, 24702.13, 25215.52, 25441.24],
    color: "#38bdf8",
  },
  sg: {
    labels: ["Nov 20", "Nov 23", "Nov 24", "Nov 25", "Nov 26", "Nov 27"],
    values: [4975.17, 4953.81, 4958.87, 4930.83, 4962.64, 4995.23],
    color: "#818cf8",
  },
  fx: {
    labels: ["Nov 20", "Nov 21", "Nov 23", "Nov 24", "Nov 25", "Nov 26", "Nov 27", "Nov 28", "Nov 29"],
    values: [92.6492, 92.6730, 92.9152, 92.8066, 92.2376, 92.4499, 92.9955, 92.9955, 92.9955],
    color: "#fb7185",
  },
};

export const GIFT_NIFTY_SERIES = {
  labels: ["09:00", "11:00", "13:00", "15:30", "18:00", "20:00", "22:00", "23:30", "01:30"],
  values: [25995.5, 25972.0, 25948.0, 25920.5, 25895.0, 25884.0, 25868.5, 25879.0, 25875.0],
};

export interface ResearchPick {
  ticker: string;
  name: string;
  sector: string;
  cmp: number;
  buyZone: string;
  target: number;
  stopLoss: number;
  upsidePct: number;
  horizon: string;
  rr: string;
  thesis: string;
  color: string;
}

export const LONG_TERM_PICKS: ResearchPick[] = [
  {
    ticker: "VBL",
    name: "Varun Beverages Ltd",
    sector: "Consumer Staples",
    cmp: 392.75,
    buyZone: "₹385 – ₹398",
    target: 597,
    stopLoss: 345,
    upsidePct: 52,
    horizon: "9–15M",
    rr: "3.3x",
    thesis: "International volume scale-up across Africa & summer season restocking tailwinds with margin expansion.",
    color: "#10b981",
  },
  {
    ticker: "ICICIAMC",
    name: "ICICI Prudential AMC",
    sector: "Asset Management",
    cmp: 2713,
    buyZone: "₹2,650 – ₹2,740",
    target: 3527,
    stopLoss: 2460,
    upsidePct: 30,
    horizon: "9–15M",
    rr: "3.2x",
    thesis: "Sustained SIP book inflows & equity AUM share gains driving high-ROE operating leverage.",
    color: "#6366f1",
  },
  {
    ticker: "BAJFINANCE",
    name: "Bajaj Finance Ltd",
    sector: "NBFC / Lending",
    cmp: 940,
    buyZone: "₹920 – ₹950",
    target: 1175,
    stopLoss: 865,
    upsidePct: 25,
    horizon: "9–15M",
    rr: "3.1x",
    thesis: "Stabilizing credit costs and 25%+ AUM growth ahead of RBI rate-easing cycle.",
    color: "#3b82f6",
  },
  {
    ticker: "INDHOTEL",
    name: "Indian Hotels Company",
    sector: "Hospitality",
    cmp: 813,
    buyZone: "₹795 – ₹820",
    target: 1000,
    stopLoss: 745,
    upsidePct: 23,
    horizon: "9–15M",
    rr: "2.8x",
    thesis: "Peak Q3-Q4 ARR occupancy cycle & asset-light management contract additions.",
    color: "#0ea5e9",
  },
  {
    ticker: "BAJAJ-AUTO",
    name: "Bajaj Auto Ltd",
    sector: "Automobiles",
    cmp: 10588,
    buyZone: "₹10,350 – ₹10,650",
    target: 12600,
    stopLoss: 9700,
    upsidePct: 19,
    horizon: "9–15M",
    rr: "2.3x",
    thesis: "CNG two-wheeler leadership, Chetak EV scale, and export market recovery.",
    color: "#8b5cf6",
  },
  {
    ticker: "COALINDIA",
    name: "Coal India Ltd",
    sector: "Metals & Energy",
    cmp: 390,
    buyZone: "₹380 – ₹395",
    target: 457,
    stopLoss: 355,
    upsidePct: 17,
    horizon: "9–15M",
    rr: "1.9x",
    thesis: "Defensive cash generation, ~6% dividend yield cushion, and power demand steady.",
    color: "#f59e0b",
  },
];

export const SWING_SETUPS: ResearchPick[] = [
  {
    ticker: "TEXRAIL",
    name: "Texmaco Rail & Engineering",
    sector: "Railways & Infra",
    cmp: 124.85,
    buyZone: "₹122 – ₹125",
    target: 138,
    stopLoss: 118,
    upsidePct: 10.5,
    horizon: "2–10D",
    rr: "1.9x",
    thesis: "Volume breakout (+5.76% session) above 20-DMA with fresh wagon order momentum.",
    color: "#10b981",
  },
  {
    ticker: "GOKEX",
    name: "Gokaldas Exports Ltd",
    sector: "Textiles",
    cmp: 793.65,
    buyZone: "₹780 – ₹798",
    target: 865,
    stopLoss: 752,
    upsidePct: 9.0,
    horizon: "2–10D",
    rr: "1.7x",
    thesis: "Strong +7.65% follow-through bar supported by US apparel restocking & rupee tailwind.",
    color: "#6366f1",
  },
  {
    ticker: "DWARKESH",
    name: "Dwarikesh Sugar Industries",
    sector: "Consumer & Agri",
    cmp: 49.42,
    buyZone: "₹48.20 – ₹49.60",
    target: 54.50,
    stopLoss: 46.80,
    upsidePct: 10.3,
    horizon: "2–10D",
    rr: "1.9x",
    thesis: "Momentum reversal (+7.90%) from multi-week base on ethanol diversion optimism.",
    color: "#3b82f6",
  },
  {
    ticker: "CHOICEIN",
    name: "Choice International Ltd",
    sector: "Financial Services",
    cmp: 770.45,
    buyZone: "₹758 – ₹774",
    target: 830,
    stopLoss: 735,
    upsidePct: 7.7,
    horizon: "2–10D",
    rr: "1.7x",
    thesis: "Tight consolidation near highs with rising relative strength vs Nifty Smallcap.",
    color: "#0ea5e9",
  },
  {
    ticker: "NMDC",
    name: "NMDC Ltd",
    sector: "Metals & Mining",
    cmp: 67.96,
    buyZone: "₹66.00 – ₹67.50 (Dip)",
    target: 74.00,
    stopLoss: 64.50,
    upsidePct: 8.9,
    horizon: "2–10D",
    rr: "1.7x",
    thesis: "Dip-buy zone near 200-DMA support; base metals & China stimulus rebound play.",
    color: "#f59e0b",
  },
  {
    ticker: "BEL",
    name: "Bharat Electronics Ltd",
    sector: "Defence & Power",
    cmp: 411.45,
    buyZone: "₹405 – ₹412",
    target: 438,
    stopLoss: 396,
    upsidePct: 6.5,
    horizon: "2–10D",
    rr: "1.7x",
    thesis: "Top Nifty 50 gainer (+1.72%) with ₹619 Cr fresh order win; strong institutional bid.",
    color: "#10b981",
  },
];
