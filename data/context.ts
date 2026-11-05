import type { ContextEvent, PeerBenchmark, Relationship } from "@/lib/types";
import { calculations } from "@/lib/calculations";
import { marketEvents } from "./market-events";

export const contextEvents: ContextEvent[] = [
  { id: "CX-001-1", caseId: "INV-001", timestamp: "2026-10-14T10:28:10.000", kind: "NEWS", public: true, sourceTier: "TIER1", headline: "Sector peer lowers full-year guidance; semiconductor names trade lower" },
  { id: "CX-004-1", caseId: "INV-004", timestamp: "2026-10-20T11:15:00.000", kind: "NEWS", public: true, sourceTier: "SOCIAL", headline: "Unverified social post claims Brevane Therapeutics is \"in talks\" with a larger acquirer" },
  { id: "CX-004-2", caseId: "INV-004", timestamp: "2026-10-21T07:00:00.000", kind: "ANNOUNCEMENT", public: true, sourceTier: "OFFICIAL", headline: "Brevane Therapeutics agrees to be acquired for $31.50 per share in cash" },
  { id: "CX-004-3", caseId: "INV-004", timestamp: "2026-10-21T07:30:00.000", kind: "FILING", public: true, sourceTier: "OFFICIAL", headline: "Merger filing names Arden Fairlie Partners (AF-9) as financial adviser to the acquirer" },
  { id: "CX-006-1", caseId: "INV-006", timestamp: "2026-10-13T14:30:00.000", kind: "ANNOUNCEMENT", public: true, sourceTier: "OFFICIAL", headline: "Macro data release surprises consensus; index futures move sharply in the first minute" },
];

export const relationships: Relationship[] = [
  { id: "R-003-1", caseId: "INV-003", from: "T-2208", to: "KLRA market-maker registry", type: "REGISTERED_MARKET_MAKER", confidence: 1, source: "REGISTRY" },
  { id: "R-004-1", caseId: "INV-004", from: "T-6630 (account holder)", to: "Person P-112", type: "SHARED_ADDRESS", confidence: 0.45, source: "KYC" },
  { id: "R-004-2", caseId: "INV-004", from: "Person P-112", to: "Arden Fairlie Partners (AF-9)", type: "EMPLOYEE_OF", confidence: 0.9, source: "REGISTRY" },
  { id: "R-004-3", caseId: "INV-004", from: "T-6630 (account holder)", to: "Person P-112", type: "SAME_HOUSEHOLD", confidence: 0.92, source: "KYC (refreshed)" },
  { id: "R-005-1", caseId: "INV-005", from: "A-5501", to: "Holding entity H-77", type: "BENEFICIAL_OWNER", confidence: 0.95, source: "REGISTRY" },
  { id: "R-005-2", caseId: "INV-005", from: "A-5502", to: "Holding entity H-77", type: "BENEFICIAL_OWNER", confidence: 0.95, source: "REGISTRY" },
];

// Subject values are computed from the case's own events so peer comparisons can't drift from the data.
const bundle = (caseId: string, pred: (id: string) => boolean) => ({
  market: marketEvents.filter((e) => e.caseId === caseId && pred(e.id)),
  context: [], relationships: [], peers: [],
});
const spoofOrders = (id: string) => /^E1-C\d-(N|K)\d$/.test(id);
const mmQuotes = (id: string) => id.startsWith("E3-Q");
const r = (x: number) => Math.round(x * 1000) / 1000;

export const peerBenchmarks: PeerBenchmark[] = [
  {
    id: "PB-001-1", caseId: "INV-001", metric: "Cancellation rate of orders ≥ 5,000 shares", unit: "pct",
    subjectValue: r(calculations.cancelRate(bundle("INV-001", spoofOrders))), peerMedian: 0.34, subjectPercentile: 99,
    peerGroup: "All NVTX participants, same window", window: { start: "2026-10-14T10:30:00.000", end: "2026-10-14T10:42:00.000" },
  },
  {
    id: "PB-003-1", caseId: "INV-003", metric: "Quote cancellation rate", unit: "pct",
    subjectValue: r(calculations.cancelRate(bundle("INV-003", mmQuotes))), peerMedian: 0.85, subjectPercentile: 58,
    peerGroup: "Registered KLRA market makers (n=7)", window: { start: "2026-10-15T13:00:00.000", end: "2026-10-15T13:10:00.000" },
  },
  {
    id: "PB-003-2", caseId: "INV-003", metric: "Median quote lifetime (ms)", unit: "ms",
    subjectValue: Math.round(calculations.medianOrderLifetimeMs(bundle("INV-003", mmQuotes))), peerMedian: 3900, subjectPercentile: 63,
    peerGroup: "Registered KLRA market makers (n=7)", window: { start: "2026-10-15T13:00:00.000", end: "2026-10-15T13:10:00.000" },
  },
  {
    id: "PB-004-1", caseId: "INV-004", metric: "Position size vs trader's own 90-day history", unit: "qty",
    subjectValue: calculations.executedQty(bundle("INV-004", (id) => /^E4-B\dX$/.test(id))), peerMedian: 1200, subjectPercentile: 99,
    peerGroup: "T-6630 single-stock buys, trailing 90 days", window: { start: "2026-07-21T00:00:00.000", end: "2026-10-18T23:59:59.000" },
  },
  {
    id: "PB-006-1", caseId: "INV-006", metric: "Order cancellation rate, first minute after release", unit: "pct",
    subjectValue: r(calculations.cancelRate(bundle("INV-006", (id) => id.startsWith("E6-")))), peerMedian: 0.74, subjectPercentile: 61,
    peerGroup: "All HXPR participants, same minute", window: { start: "2026-10-13T14:29:50.000", end: "2026-10-13T14:30:50.000" },
  },
];
