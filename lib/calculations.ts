import type { ContextEvent, MarketEvent, PeerBenchmark, Relationship } from "./types";

/** The resolved records an evidence metric is computed over. */
export type EventBundle = {
  market: MarketEvent[];
  context: ContextEvent[];
  relationships: Relationship[];
  peers: PeerBenchmark[];
};

const t = (iso: string) => new Date(iso).getTime();
const byTime = <T extends { timestamp: string }>(xs: T[]) => [...xs].sort((a, b) => t(a.timestamp) - t(b.timestamp));
const median = (xs: number[]) => {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const of = (b: EventBundle, kind: MarketEvent["kind"]) => b.market.filter((e) => e.kind === kind);
const sum = (xs: number[]) => xs.reduce((a, x) => a + x, 0);

/**
 * Every number shown in the UI comes from one of these functions applied to the
 * evidence's referenced events. Nothing numeric is hard-coded in copy.
 */
export const calculations = {
  /** Cancelled orders ÷ new orders (by order ID). */
  cancelRate(b: EventBundle) {
    const news = new Set(of(b, "NEW").map((e) => e.orderId));
    const cancels = new Set(of(b, "CANCEL").map((e) => e.orderId).filter((id) => news.has(id)));
    return news.size ? cancels.size / news.size : NaN;
  },
  /** Median ms from NEW to CANCEL/EXECUTE for each order. */
  medianOrderLifetimeMs(b: EventBundle) {
    const opened = new Map(of(b, "NEW").map((e) => [e.orderId, t(e.timestamp)]));
    const lifetimes: number[] = [];
    for (const e of byTime(b.market)) {
      if ((e.kind === "CANCEL" || e.kind === "EXECUTE") && opened.has(e.orderId)) {
        lifetimes.push(t(e.timestamp) - opened.get(e.orderId)!);
        opened.delete(e.orderId);
      }
    }
    return median(lifetimes);
  },
  orderCount: (b: EventBundle) => of(b, "NEW").length,
  executionCount: (b: EventBundle) => of(b, "EXECUTE").length,
  displayedQty: (b: EventBundle) => sum(of(b, "NEW").map((e) => e.quantity ?? 0)),
  executedQty: (b: EventBundle) => sum(of(b, "EXECUTE").map((e) => e.quantity ?? 0)),
  avgOrderSize(b: EventBundle) {
    const n = of(b, "NEW");
    return n.length ? sum(n.map((e) => e.quantity ?? 0)) / n.length : NaN;
  },
  /** Shares displayed (orders later cancelled) per share executed. */
  displayToFillRatio(b: EventBundle) {
    const cancelled = new Set(of(b, "CANCEL").map((e) => e.orderId));
    const displayed = sum(of(b, "NEW").filter((e) => cancelled.has(e.orderId)).map((e) => e.quantity ?? 0));
    const filled = calculations.executedQty(b);
    return filled ? displayed / filled : NaN;
  },
  /** Median ms between each execution and the next cancellation. */
  fillToCancelMs(b: EventBundle) {
    const evs = byTime(b.market);
    const gaps: number[] = [];
    evs.forEach((e, i) => {
      if (e.kind !== "EXECUTE") return;
      const c = evs.slice(i + 1).find((x) => x.kind === "CANCEL");
      if (c) gaps.push(t(c.timestamp) - t(e.timestamp));
    });
    return median(gaps);
  },
  /** Share of executions on the opposite side to the orders that were cancelled. */
  oppositeSideShare(b: EventBundle) {
    const cancelled = new Set(of(b, "CANCEL").map((e) => e.orderId));
    const sides = of(b, "NEW").filter((e) => cancelled.has(e.orderId)).map((e) => e.side);
    const sells = sides.filter((s) => s === "SELL").length;
    const cancelSide = sells >= sides.length - sells ? "SELL" : "BUY";
    const ex = of(b, "EXECUTE");
    return ex.length ? ex.filter((e) => e.side !== cancelSide).length / ex.length : NaN;
  },
  /** Peak (ask − bid) / (ask + bid) across book snapshots. Positive = ask-heavy. */
  bookImbalanceMax(b: EventBundle) {
    const s = of(b, "SNAPSHOT").map((e) => ((e.askDepth ?? 0) - (e.bidDepth ?? 0)) / ((e.askDepth ?? 0) + (e.bidDepth ?? 0) || 1));
    return s.length ? s.reduce((a, x) => (Math.abs(x) > Math.abs(a) ? x : a), 0) : NaN;
  },
  /** Mid-price change first → last snapshot, in basis points. */
  midMoveBps(b: EventBundle) {
    const s = byTime(of(b, "SNAPSHOT"));
    if (s.length < 2) return NaN;
    const a = s[0].midPrice!, z = s[s.length - 1].midPrice!;
    return ((z - a) / a) * 10_000;
  },
  /** min(buy orders, sell orders) ÷ max — 100% means perfectly two-sided. */
  twoSidedBalance(b: EventBundle) {
    const n = of(b, "NEW");
    const buys = n.filter((e) => e.side === "BUY").length;
    const sells = n.length - buys;
    return Math.max(buys, sells) ? Math.min(buys, sells) / Math.max(buys, sells) : NaN;
  },
  distinctPriceLevels: (b: EventBundle) => new Set(of(b, "NEW").map((e) => e.price)).size,
  /** Net shares bought − sold across executions (0 = no change in position). */
  netPosition: (b: EventBundle) => sum(of(b, "EXECUTE").map((e) => (e.side === "BUY" ? 1 : -1) * (e.quantity ?? 0))),
  executedNotional: (b: EventBundle) => sum(of(b, "EXECUTE").map((e) => (e.price ?? 0) * (e.quantity ?? 0))),
  /** Sell proceeds − buy cost. */
  netCashFlow: (b: EventBundle) =>
    sum(of(b, "EXECUTE").map((e) => (e.side === "SELL" ? 1 : -1) * (e.price ?? 0) * (e.quantity ?? 0))),
  /** Hours from the first execution to the earliest official public announcement. */
  hoursBeforePublic(b: EventBundle) {
    const ex = byTime(of(b, "EXECUTE"));
    const pub = byTime(b.context.filter((c) => c.sourceTier === "OFFICIAL" && c.public));
    if (!ex.length || !pub.length) return NaN;
    return (t(pub[0].timestamp) - t(ex[0].timestamp)) / 3_600_000;
  },
  /** Product of confidences along a relationship path. */
  pathConfidence: (b: EventBundle) => (b.relationships.length ? b.relationships.reduce((a, r) => a * r.confidence, 1) : NaN),
  peerSubjectValue: (b: EventBundle) => b.peers[0]?.subjectValue ?? NaN,
  peerMedian: (b: EventBundle) => b.peers[0]?.peerMedian ?? NaN,
  peerPercentile: (b: EventBundle) => b.peers[0]?.subjectPercentile ?? NaN,
};

export type MetricFn = keyof typeof calculations;
