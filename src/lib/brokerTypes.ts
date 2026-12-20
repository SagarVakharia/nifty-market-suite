export type BrokerId = "upstox" | "zerodha" | "dhan";

export interface BrokerHolding {
  ticker: string;
  name: string;
  exchange: string;
  quantity: number;
  averagePrice: number;
  lastPrice: number | null;
  investedValue: number;
  marketValue: number | null;
  pnl: number | null;
  dayChangePercentage: number | null;
}

export interface BrokerConnectionStatus {
  broker: BrokerId;
  connected: boolean;
  accountId: string | null;
  expiresAt: string | null;
  expired: boolean;
  connectedAt: string | null;
}
