"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  cachedJsonFetch,
  invalidateClientApiCache,
} from "@/lib/clientApiCache";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { BrokerConnectionStatus, BrokerHolding, BrokerId } from "@/lib/brokerTypes";

interface HoldingsResponse {
  broker: BrokerId;
  holdings: BrokerHolding[];
  fetchedAt: string;
}

const BROKERS: Array<{ id: BrokerId; label: string; description: string }> = [
  {
    id: "upstox",
    label: "Upstox",
    description: "Secure Upstox login and read-only holdings access.",
  },
  {
    id: "zerodha",
    label: "Zerodha Kite",
    description: "Kite Connect login and read-only holdings access.",
  },
  {
    id: "dhan",
    label: "Dhan",
    description: "Dhan consent login and read-only holdings access.",
  },
];

const supabaseConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

function formatCurrency(value: number | null) {
  if (value === null) return "Not available";
  return `₹${value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function AccountPage() {
  const router = useRouter();
  const [dhanClientId, setDhanClientId] = useState("");
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [connections, setConnections] = useState<BrokerConnectionStatus[]>([]);
  const [holdingsByBroker, setHoldingsByBroker] = useState<Partial<Record<BrokerId, BrokerHolding[]>>>({});
  const [demoAccount, setDemoAccount] = useState(false);
  const [busyBroker, setBusyBroker] = useState<BrokerId | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const connectionByBroker = useMemo(
    () => new Map(connections.map((connection) => [connection.broker, connection])),
    [connections]
  );

  const refreshPortfolio = useCallback(async (force = false) => {
    if (force) invalidateClientApiCache("/api/brokers");
    const connectionData = await cachedJsonFetch<
      { connections: BrokerConnectionStatus[]; demoAccount?: boolean } | { error?: string }
    >("/api/brokers/connections", { ttlMs: 20_000, force }).catch(() => null);
    if (!connectionData || !("connections" in connectionData)) {
      setConnections([]);
      setHoldingsByBroker({});
      setDemoAccount(false);
      setStatus(
        connectionData && "error" in connectionData && connectionData.error
          ? connectionData.error
          : "Unable to load broker connection status."
      );
      return;
    }

    setDemoAccount(connectionData.demoAccount === true);
    setConnections(connectionData.connections);
    const activeConnections = connectionData.connections.filter(
      (connection) => connection.connected && !connection.expired
    );
    const results = await Promise.all(
      activeConnections.map(async (connection) => {
        try {
          const data = await cachedJsonFetch<HoldingsResponse | { error?: string }>(
            `/api/brokers/${connection.broker}/holdings`,
            { ttlMs: 20_000, force }
          );
          if (!("holdings" in data)) {
            const label = BROKERS.find((broker) => broker.id === connection.broker)?.label ?? connection.broker;
            setStatus(`${label}: ${"error" in data && data.error ? data.error : "Unable to load holdings."}`);
            return [connection.broker, []] as const;
          }
          return [connection.broker, data.holdings] as const;
        } catch (error) {
          const label = BROKERS.find((broker) => broker.id === connection.broker)?.label ?? connection.broker;
          setStatus(`${label}: ${error instanceof Error ? error.message : "Unable to load holdings."}`);
          return [connection.broker, []] as const;
        }
      })
    );
    setHoldingsByBroker(Object.fromEntries(results) as Partial<Record<BrokerId, BrokerHolding[]>>);
  }, []);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const broker = query.get("broker");
    const result = query.get("connection");
    const label = BROKERS.find((item) => item.id === broker)?.label ?? "Broker";
    if (result === "connected") setStatus(`${label} connected successfully.`);
    else if (result === "cancelled") setStatus(`${label} connection was cancelled.`);
    else if (result === "failed") setStatus(`${label} could not complete the connection. Please try again.`);
    else if (result === "invalid_state") setStatus(`${label} connection could not be verified. Start again.`);
    else if (result === "demo_disabled") setStatus("Broker connections are disabled for the demo account.");
  }, []);

  useEffect(() => {
    if (!supabaseConfigured) {
      setAuthChecking(false);
      return;
    }
    const supabase = createSupabaseBrowserClient();
    let active = true;
    supabase.auth.getUser().then(({ data, error }) => {
      if (!active) return;
      if (error && error.name !== "AuthSessionMissingError") {
        setStatus("Unable to check your sign-in session.");
        setAuthChecking(false);
        return;
      }
      if (!data.user) {
        router.replace("/login?next=%2Faccount");
        return;
      }
      setUserEmail(data.user.email ?? null);
      setAuthChecking(false);
    }).catch(() => {
      if (!active) return;
      setStatus("Unable to check your sign-in session.");
      setAuthChecking(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        setUserEmail(null);
        router.replace("/login?next=%2Faccount");
        return;
      }
      setUserEmail(session.user.email ?? null);
      setAuthChecking(false);
      setConnections([]);
      setHoldingsByBroker({});
      setDemoAccount(false);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [router]);

  useEffect(() => {
    if (userEmail) {
      refreshPortfolio().catch(() => setStatus("Unable to load your connected portfolios."));
    } else {
      setConnections([]);
      setHoldingsByBroker({});
    }
  }, [refreshPortfolio, userEmail]);

  const handleConnect = async (broker: BrokerId) => {
    if (broker === "dhan" && !/^[A-Za-z0-9]{4,24}$/.test(dhanClientId.trim())) {
      setStatus("Enter your Dhan client ID to continue.");
      return;
    }
    setBusyBroker(broker);
    setStatus(null);
    try {
      const response = await fetch(`/api/brokers/${broker}/connect`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: broker === "dhan" ? JSON.stringify({ clientId: dhanClientId.trim() }) : "{}",
      });
      const data = (await response.json()) as { authorizationUrl?: string; error?: string };
      if (!response.ok || !data.authorizationUrl) {
        setStatus(data.error || "Unable to start broker connection.");
        return;
      }
      const authUrl = new URL(data.authorizationUrl);
      const allowedHosts = new Set(["api.upstox.com", "kite.zerodha.com", "auth.dhan.co"]);
      if (authUrl.protocol !== "https:" || !allowedHosts.has(authUrl.hostname.toLowerCase())) {
        setStatus("Blocked unexpected broker authorization URL.");
        return;
      }
      window.location.assign(authUrl.toString());
    } catch {
      setStatus("Unable to start broker connection. Check your network and site configuration.");
    } finally {
      setBusyBroker(null);
    }
  };

  const handleDisconnect = async (broker: BrokerId) => {
    setBusyBroker(broker);
    setStatus(null);
    try {
      const response = await fetch(`/api/brokers/${broker}/connection`, { method: "DELETE" });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || "Unable to disconnect broker.");
      invalidateClientApiCache("/api/brokers");
      setConnections((previous) =>
        previous.map((connection) =>
          connection.broker === broker
            ? { ...connection, connected: false, accountId: null, expiresAt: null, expired: false }
            : connection
        )
      );
      setHoldingsByBroker((previous) => ({ ...previous, [broker]: [] }));
      setStatus(`${BROKERS.find((item) => item.id === broker)?.label ?? "Broker"} disconnected.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Unable to disconnect broker.");
    } finally {
      setBusyBroker(null);
    }
  };

  return (
    <div className="space-y-6">
      <header className="glass-card rounded-[24px] p-5 sm:p-7 space-y-2">
        <p className="text-xs font-semibold tracking-[0.16em] uppercase text-cyan-700 dark:text-cyan-300">
          Account &amp; broker connections
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
          Your trading portfolios
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 max-w-3xl">
          Sign in once, then connect one or more supported brokers. Broker sign-in and consent happen on the broker&apos;s
          own site; this app never asks for your broker password or trading PIN.
        </p>
      </header>

      {!supabaseConfigured ? (
        <section className="glass-card rounded-[24px] p-5 sm:p-7 space-y-2">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Sign-in service needs setup</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            The site administrator must configure Supabase Auth and its server environment variables before users can
            sign in.
          </p>
        </section>
      ) : authChecking ? (
        <section className="glass-card rounded-[24px] p-5 sm:p-7 text-sm text-slate-600 dark:text-slate-300" role="status">
          Checking your account…
        </section>
      ) : userEmail ? (
        <>
          <section className="glass-card rounded-[24px] p-5 sm:p-7 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Signed in as {userEmail}</h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  Connect multiple brokers; each connection is stored separately for your account.
                </p>
              </div>
            </div>
            {demoAccount && (
              <div className="glass-subcard rounded-2xl border border-amber-400/40 p-4 text-sm text-slate-800 dark:text-slate-100">
                <strong>Demo account:</strong> The portfolio below contains fictional sample data for product
                demonstrations. It is not connected to a broker, does not show live prices, and cannot be used to trade.
              </div>
            )}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              {BROKERS.map((broker) => {
                const connection = connectionByBroker.get(broker.id);
                const connected = connection?.connected ?? false;
                return (
                  <article key={broker.id} className="glass-subcard rounded-2xl p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-slate-900 dark:text-white">{broker.label}</h3>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{broker.description}</p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                        connected && !connection?.expired
                          ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                          : "bg-slate-500/10 text-slate-600 dark:text-slate-300"
                      }`}>
                        {demoAccount && connected
                          ? "Sample data"
                          : connected
                          ? (connection?.expired ? "Reconnect needed" : "Connected")
                          : "Not connected"}
                      </span>
                    </div>
                    {!demoAccount && broker.id === "dhan" && (
                      <label className="block space-y-1">
                        <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">Dhan Client ID</span>
                        <input
                          inputMode="text"
                          autoComplete="off"
                          value={dhanClientId}
                          onChange={(event) => setDhanClientId(event.target.value)}
                          placeholder="Your Dhan client ID"
                          className="w-full px-3 py-2 rounded-xl bg-white/50 dark:bg-slate-950/30 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                        />
                      </label>
                    )}
                    {connected && (
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">
                        {demoAccount
                          ? "Fictional example; no broker account is connected."
                          : connection?.expired
                          ? "The broker token has expired."
                          : connection?.accountId
                          ? `Account: ${connection.accountId}`
                          : `Connected${connection?.connectedAt ? ` · ${new Date(connection.connectedAt).toLocaleString()}` : ""}`}
                      </p>
                    )}
                    {!demoAccount && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busyBroker !== null || (broker.id === "dhan" && !dhanClientId.trim())}
                          onClick={() => handleConnect(broker.id)}
                          className="glass-cta-dark px-3.5 py-2 rounded-full text-xs font-semibold disabled:opacity-50"
                        >
                          {busyBroker === broker.id ? "Opening..." : connected ? "Reconnect" : "Connect"}
                        </button>
                        {connected && (
                          <button
                            type="button"
                            disabled={busyBroker !== null}
                            onClick={() => handleDisconnect(broker.id)}
                            className="px-3.5 py-2 rounded-full text-xs font-semibold text-slate-800 dark:text-slate-100 border border-white/30 disabled:opacity-50"
                          >
                            Disconnect
                          </button>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>

          {connections.filter((connection) => connection.connected).map((connection) => {
            const broker = BROKERS.find((item) => item.id === connection.broker);
            const holdings = holdingsByBroker[connection.broker] ?? [];
            const totals = holdings.reduce(
              (sum, holding) => ({
                marketValue: sum.marketValue + (holding.marketValue ?? 0),
                investedValue: sum.investedValue + holding.investedValue,
                pnl: sum.pnl + (holding.pnl ?? 0),
              }),
              { marketValue: 0, investedValue: 0, pnl: 0 }
            );
            return (
              <section key={connection.broker} className="glass-card rounded-[24px] p-5 sm:p-7 space-y-3">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                      {demoAccount ? "Sample portfolio" : `${broker?.label ?? connection.broker} holdings`}
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                      {demoAccount
                        ? "Fictional sample data for demonstration only."
                        : connection.expired
                        ? "Reconnect to refresh this account."
                        : "Read-only long-term holdings."}
                    </p>
                  </div>
                  {!demoAccount && !connection.expired && (
                    <button
                      type="button"
                      onClick={() => refreshPortfolio(true).catch(() => setStatus("Unable to refresh holdings."))}
                      className="text-xs font-semibold text-sky-700 dark:text-sky-300 hover:underline"
                    >
                      Refresh holdings
                    </button>
                  )}
                </div>
                {!connection.expired && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {[
                        ["Market value", totals.marketValue],
                        ["Invested value", totals.investedValue],
                        ["Unrealized P&L", totals.pnl],
                      ].map(([label, amount]) => (
                        <div key={label} className="glass-subcard rounded-2xl p-4">
                          <div className="text-xs text-slate-600 dark:text-slate-300">{label}</div>
                          <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                            {formatCurrency(Number(amount))}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="overflow-x-auto rounded-2xl border border-white/20">
                      <table className="w-full min-w-[760px] text-left text-xs">
                        <thead className="bg-white/35 dark:bg-slate-900/35 text-slate-700 dark:text-slate-200">
                          <tr>
                            {["Instrument", "Qty", "Avg. price", "Last price", "Market value", "P&L", "Day %"].map((heading) => (
                              <th key={heading} className="px-3 py-3 font-semibold">{heading}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {holdings.map((holding) => (
                            <tr key={`${holding.exchange}:${holding.ticker}`} className="border-t border-white/15 text-slate-800 dark:text-slate-100">
                              <td className="px-3 py-3">
                                <div className="font-bold">{holding.ticker}</div>
                                <div className="text-[11px] opacity-70">{holding.name}</div>
                              </td>
                              <td className="px-3 py-3 tabular-nums">{holding.quantity}</td>
                              <td className="px-3 py-3 tabular-nums">{formatCurrency(holding.averagePrice)}</td>
                              <td className="px-3 py-3 tabular-nums">{formatCurrency(holding.lastPrice)}</td>
                              <td className="px-3 py-3 tabular-nums">{formatCurrency(holding.marketValue)}</td>
                              <td className={`px-3 py-3 tabular-nums ${holding.pnl === null ? "" : holding.pnl >= 0 ? "text-emerald-600 dark:text-emerald-300" : "text-rose-600 dark:text-rose-300"}`}>
                                {formatCurrency(holding.pnl)}
                              </td>
                              <td className="px-3 py-3 tabular-nums">
                                {holding.dayChangePercentage === null ? "—" : `${holding.dayChangePercentage.toFixed(2)}%`}
                              </td>
                            </tr>
                          ))}
                          {holdings.length === 0 && (
                            <tr>
                              <td className="px-3 py-5 text-slate-600 dark:text-slate-300" colSpan={7}>
                                No long-term holdings were returned by this broker.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </section>
            );
          })}
        </>
      ) : null}

      {status && (
        <div className="glass-subcard rounded-2xl px-4 py-3 text-sm text-slate-800 dark:text-slate-100" role="status">
          {status}
        </div>
      )}
      <p className="text-xs text-slate-600 dark:text-slate-300">
        Portfolio access is read-only. This app cannot place, modify, or cancel trades. Each broker requires its own
        approved API app and integration; unsupported brokers are not automatically compatible.
      </p>
    </div>
  );
}
