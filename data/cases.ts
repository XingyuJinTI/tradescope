/**
 * Hand-authored investigation content. Copy is qualitative; every number the UI
 * shows comes from a MetricSpec computed over the referenced events.
 */
import type { Evidence, FollowUpQuestion, Hypothesis, Investigation, MetricSpec, ReplayStep, Signal, SignalDirection } from "@/lib/types";
import { between, idsWhere, marketEvents } from "./market-events";

const m = (label: string, fn: MetricSpec["fn"], eventIds: string[], format: MetricSpec["format"]): MetricSpec => ({ label, fn, eventIds, format });
const ts = (id: string) => marketEvents.find((e) => e.id === id)!.timestamp;
const shift = (iso: string, d: number) => {
  const x = new Date(new Date(iso).getTime() + d);
  const p = (n: number, l = 2) => String(n).padStart(l, "0");
  return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}T${p(x.getHours())}:${p(x.getMinutes())}:${p(x.getSeconds())}.${p(x.getMilliseconds(), 3)}`;
};

export const investigations: Investigation[] = [
  {
    id: "INV-001", title: "Repeated large-order cancellations around small fills", scenario: "Potential spoofing",
    instrument: "NVTX", instrumentName: "Novatex Semiconductor", traderId: "T-4471", alertType: "Spoofing",
    alertTime: "2026-10-14T10:42:05.000", updatedAt: "2026-11-05T09:12:00.000", severity: "HIGH", recommendation: "ESCALATE", fidelity: "FULL",
    rationale: "The trader repeatedly displayed large sell orders, bought small quantities at the bid, then cancelled the sell orders moments later. A peer comparison shows the behaviour was not market-wide, and sector news does not explain the trader-specific timing. Observed behaviour is consistent with spoofing; intent has not been established.",
  },
  {
    id: "INV-002", title: "Stacked bids withdrawn after a sell execution", scenario: "Potential layering",
    instrument: "ORCQ", instrumentName: "Orcaquant Systems", traderId: "T-3189", alertType: "Layering",
    alertTime: "2026-10-16T11:12:30.000", updatedAt: "2026-11-04T16:40:00.000", severity: "HIGH", recommendation: "ESCALATE", fidelity: "LIGHT",
    rationale: "Buy orders were layered across consecutive price levels, shifting the visible book toward buyers. The trader then sold at the offer and withdrew every layered bid. Only one occurrence is in scope, so pattern frequency is unknown.",
  },
  {
    id: "INV-003", title: "High quote cancellation rate from market-making desk", scenario: "Legitimate market making",
    instrument: "KLRA", instrumentName: "Kalera Foods", traderId: "T-2208", alertType: "Excessive cancellations",
    alertTime: "2026-10-15T13:10:20.000", updatedAt: "2026-11-05T08:30:00.000", severity: "MEDIUM", recommendation: "CLOSE", fidelity: "FULL",
    rationale: "The cancellation rate that triggered the alert is in line with other registered market makers in the same instrument. Quotes are continuous, two-sided and at the touch, fills occur on both sides, and there is no price pressure. The alert reflects normal market-making behaviour.",
  },
  {
    id: "INV-004", title: "Concentrated purchases ahead of acquisition announcement", scenario: "Possible insider dealing",
    instrument: "BRVN", instrumentName: "Brevane Therapeutics", traderId: "T-6630", alertType: "Pre-announcement trading",
    alertTime: "2026-10-21T10:05:00.000", updatedAt: "2026-11-05T10:02:00.000", severity: "HIGH", recommendation: "FURTHER_REVIEW", fidelity: "FULL",
    rationale: "The trader built an unusually large position before a cash acquisition was announced and sold it the same morning. Two of the three purchases preceded any public rumor. A possible link to the acquirer's adviser rests on a shared-address match only, which is a material gap.",
  },
  {
    id: "INV-005", title: "Recurring crosses between commonly owned accounts", scenario: "Potential wash trading",
    instrument: "TQLM", instrumentName: "Torqlume Holdings", traderId: "A-5501 / A-5502", alertType: "Wash trading",
    alertTime: "2026-10-17T16:00:00.000", updatedAt: "2026-11-03T14:15:00.000", severity: "HIGH", recommendation: "ESCALATE", fidelity: "LIGHT",
    rationale: "Two accounts with the same beneficial owner repeatedly traded with each other, alternating direction so that neither position changed. This creates reported volume without a change in ownership. An internal portfolio transfer is possible but undocumented.",
  },
  {
    id: "INV-006", title: "Cancellation spike during macro data release", scenario: "Volatility-driven cancellations",
    instrument: "HXPR", instrumentName: "Hexapoint Retail", traderId: "T-7012", alertType: "Excessive cancellations",
    alertTime: "2026-10-13T14:31:00.000", updatedAt: "2026-11-02T11:20:00.000", severity: "LOW", recommendation: "CLOSE", fidelity: "LIGHT",
    rationale: "The cancellations coincided with a market-wide macro surprise, and the trader's cancellation rate was close to the median of all participants in that minute. No orders executed, so there was no benefit from the cancellations.",
  },
];

/* ═════════════════════════════ INV-001 ═════════════════════════════ */
const c1 = (k: number) => idsWhere("INV-001", (e) => e.id.startsWith(`E1-C${k}-`));
const allCycles = [1, 2, 3, 4].flatMap(c1);
const bigOrders = idsWhere("INV-001", (e) => /^E1-C\d-(N|K)\d$/.test(e.id));
const fills1 = idsWhere("INV-001", (e) => /^E1-C\d-X$/.test(e.id));
const passive1 = idsWhere("INV-001", (e) => e.id.startsWith("E1-P"));
const snapsInCycles = [1, 2, 3, 4].flatMap((k) =>
  idsWhere("INV-001", (e) => e.kind === "SNAPSHOT" && between(shift(ts(`E1-C${k}-N1`), -2000), shift(ts(`E1-C${k}-K3`), 2000))(e)),
);
const allSnaps1 = idsWhere("INV-001", (e) => e.kind === "SNAPSHOT");

const cycleEvidence = (k: number, ord: string): Evidence => ({
  id: `EV-001-0${k}`, caseId: "INV-001", title: `Cycle ${k}: large sell orders, small buy fill, rapid cancel`,
  observation: `${ord} sequence: three large sell orders were posted just above the best ask, a small buy order filled at the bid, and all three sell orders were cancelled shortly after the fill.`,
  eventIds: c1(k), signalIds: ["S1-1", "S1-2", "S1-3"], sourceAgent: "Trading Behaviour Agent",
  metrics: [m("Shares displayed per share filled", "displayToFillRatio", c1(k), "x"), m("Fill → first cancel", "fillToCancelMs", c1(k), "ms"), m("Shares bought", "executedQty", c1(k), "qty")],
});

const ev001: Evidence[] = [
  cycleEvidence(1, "First"), cycleEvidence(2, "Second"), cycleEvidence(3, "Third"), cycleEvidence(4, "Fourth"),
  {
    id: "EV-001-05", caseId: "INV-001", title: "Every large sell order was cancelled", sourceAgent: "Trading Behaviour Agent",
    observation: "None of the large sell orders traded. Each was cancelled within seconds of being placed, far shorter than the trader's ordinary orders.",
    eventIds: bigOrders, signalIds: ["S1-1"],
    metrics: [m("Cancellation rate", "cancelRate", bigOrders, "pct"), m("Median order lifetime", "medianOrderLifetimeMs", bigOrders, "ms"), m("Large orders placed", "orderCount", bigOrders, "num")],
  },
  {
    id: "EV-001-06", caseId: "INV-001", title: "Every fill was on the opposite side", sourceAgent: "Trading Behaviour Agent",
    observation: "All of the trader's executions in these cycles were buys, while all the cancelled orders were sells.",
    eventIds: allCycles, signalIds: ["S1-2", "S1-3"],
    metrics: [m("Opposite-side share of fills", "oppositeSideShare", allCycles, "pct"), m("Cycles (fills)", "executionCount", allCycles, "num"), m("Displayed per share filled", "displayToFillRatio", allCycles, "x")],
  },
  {
    id: "EV-001-07", caseId: "INV-001", title: "Ask-side depth spiked while the orders rested", sourceAgent: "Market Context Agent",
    observation: "Book snapshots taken during each cycle show displayed ask depth rising sharply and returning to normal once the orders were cancelled.",
    eventIds: [...bigOrders, ...snapsInCycles], signalIds: ["S1-4"],
    metrics: [m("Peak book imbalance (ask-heavy +)", "bookImbalanceMax", snapsInCycles, "pct"), m("Mid-price move across cycles", "midMoveBps", snapsInCycles, "bps")],
    limitations: ["Snapshots are sampled every 2 seconds; intra-snapshot depth is not observed."],
  },
  {
    id: "EV-001-08", caseId: "INV-001", title: "Sector news shortly before the activity", sourceAgent: "Market Context Agent",
    observation: "A sector peer cut guidance just before the window opened, which could explain some selling interest and order withdrawals in the stock.",
    eventIds: ["CX-001-1", ...allSnaps1], signalIds: ["S1-5"],
    metrics: [m("Mid-price move, full window", "midMoveBps", allSnaps1, "bps")],
    limitations: ["News explains a direction of travel, not the trader-specific place–fill–cancel timing.", "Cycles continue well after the news-driven move."],
  },
  {
    id: "EV-001-09", caseId: "INV-001", title: "Trader's other orders rested normally", sourceAgent: "Trading Behaviour Agent",
    observation: "Three small passive orders placed in the same window rested for minutes before filling or being cancelled, which is ordinary behaviour.",
    eventIds: passive1, signalIds: ["S1-6"],
    metrics: [m("Median order lifetime", "medianOrderLifetimeMs", passive1, "ms"), m("Orders", "orderCount", passive1, "num")],
  },
  {
    id: "EV-001-10", caseId: "INV-001", title: "Peer comparison: pattern was not market-wide", sourceAgent: "Market Context Agent",
    observation: "Compared with all NVTX participants in the same window, this trader's cancellation rate for large orders is an outlier. Other participants did not withdraw large orders at a similar rate.",
    eventIds: ["PB-001-1"], signalIds: ["S1-5"],
    metrics: [m("Subject cancellation rate", "peerSubjectValue", ["PB-001-1"], "pct"), m("Peer median", "peerMedian", ["PB-001-1"], "pct"), m("Subject percentile", "peerPercentile", ["PB-001-1"], "pctile")],
  },
];

const sig001: Signal[] = [
  { id: "S1-1", caseId: "INV-001", name: "Large orders cancelled right after an opposite-side fill", direction: "SUPPORTING", method: "RULE", sourceAgent: "Trading Behaviour Agent",
    summary: "Large sell orders were withdrawn almost immediately after each small buy executed.", evidenceIds: ["EV-001-01", "EV-001-02", "EV-001-03", "EV-001-04", "EV-001-05"],
    stat: m("Median fill → cancel", "fillToCancelMs", allCycles, "ms") },
  { id: "S1-2", caseId: "INV-001", name: "Fills only on the opposite side", direction: "SUPPORTING", method: "RULE", sourceAgent: "Trading Behaviour Agent",
    summary: "Every execution was a buy; every cancelled order was a sell.", evidenceIds: ["EV-001-06", "EV-001-01", "EV-001-02", "EV-001-03", "EV-001-04"],
    stat: m("Opposite-side fills", "oppositeSideShare", allCycles, "pct") },
  { id: "S1-3", caseId: "INV-001", name: "Pattern repeated across the window", direction: "SUPPORTING", method: "RULE", sourceAgent: "Trading Behaviour Agent",
    summary: "The same place–fill–cancel sequence recurred several times within twelve minutes.", evidenceIds: ["EV-001-06", "EV-001-01", "EV-001-02", "EV-001-03", "EV-001-04"],
    stat: m("Repeated cycles", "executionCount", fills1, "num") },
  { id: "S1-4", caseId: "INV-001", name: "Order book tilted toward sellers during cycles", direction: "SUPPORTING", method: "RULE", sourceAgent: "Market Context Agent",
    summary: "Displayed ask depth spiked while the large orders rested, then normalised after cancellation.", evidenceIds: ["EV-001-07"],
    stat: m("Peak imbalance", "bookImbalanceMax", snapsInCycles, "pct") },
  { id: "S1-5", caseId: "INV-001", name: "Sector news may explain some volatility", direction: "INCONCLUSIVE", method: "AI", sourceAgent: "Market Context Agent",
    summary: "Guidance cut at a sector peer is a plausible benign driver, but peers did not show the same cancellation behaviour.", evidenceIds: ["EV-001-08", "EV-001-10"],
    stat: m("Percentile vs peers", "peerPercentile", ["PB-001-1"], "pctile") },
  { id: "S1-6", caseId: "INV-001", name: "Trader's other orders look ordinary", direction: "MITIGATING", method: "RULE", sourceAgent: "Trading Behaviour Agent",
    summary: "Small passive orders in the same window rested for minutes, consistent with normal trading.", evidenceIds: ["EV-001-09"],
    stat: m("Median lifetime", "medianOrderLifetimeMs", passive1, "ms") },
];

/* ═════════════════════════════ INV-003 ═════════════════════════════ */
const quotes3 = idsWhere("INV-003", (e) => e.id.startsWith("E3-Q"));
const newQuotes3 = idsWhere("INV-003", (e) => e.id.startsWith("E3-Q") && e.kind === "NEW");
const buyFills3 = idsWhere("INV-003", (e) => /^E3-Q\d+-BX$/.test(e.id));
const sellFills3 = idsWhere("INV-003", (e) => /^E3-Q\d+-SX$/.test(e.id));
const snaps3 = idsWhere("INV-003", (e) => e.kind === "SNAPSHOT");
const sample3 = idsWhere("INV-003", (e) => /^E3-Q00[12]-/.test(e.id));

const ev003: Evidence[] = [
  { id: "EV-003-01", caseId: "INV-003", title: "Raw alert: high cancellation rate", sourceAgent: "Trading Behaviour Agent",
    observation: "Most of the desk's quotes were cancelled rather than traded. This is the statistic that triggered the alert.",
    eventIds: quotes3, signalIds: ["S3-1"], metrics: [m("Cancellation rate", "cancelRate", quotes3, "pct"), m("Quotes posted", "orderCount", quotes3, "num")] },
  { id: "EV-003-02", caseId: "INV-003", title: "Quotes are short-lived", sourceAgent: "Trading Behaviour Agent",
    observation: "Quotes typically lived only a few seconds before being replaced.",
    eventIds: quotes3, signalIds: ["S3-1"], metrics: [m("Median quote lifetime", "medianOrderLifetimeMs", quotes3, "ms")],
    limitations: ["Short quote lifetimes are typical of electronic market making and are not suspicious in isolation."] },
  { id: "EV-003-03", caseId: "INV-003", title: "Quotes are continuous and two-sided", sourceAgent: "Trading Behaviour Agent",
    observation: "Every refresh posted a bid and an offer of equal size at the touch. There were no large orders away from the best prices.",
    eventIds: newQuotes3, signalIds: ["S3-2", "S3-5"], metrics: [m("Two-sided balance", "twoSidedBalance", newQuotes3, "pct"), m("Average quote size", "avgOrderSize", newQuotes3, "qty")] },
  { id: "EV-003-04", caseId: "INV-003", title: "Fills on the buy side", sourceAgent: "Trading Behaviour Agent",
    observation: "The desk's bids were hit throughout the window.",
    eventIds: buyFills3, signalIds: ["S3-4"], metrics: [m("Buy fills", "executionCount", buyFills3, "num"), m("Shares bought", "executedQty", buyFills3, "qty")] },
  { id: "EV-003-05", caseId: "INV-003", title: "Fills on the sell side", sourceAgent: "Trading Behaviour Agent",
    observation: "The desk's offers were lifted throughout the window, balancing the buy fills.",
    eventIds: sellFills3, signalIds: ["S3-4"], metrics: [m("Sell fills", "executionCount", sellFills3, "num"), m("Shares sold", "executedQty", sellFills3, "qty")] },
  { id: "EV-003-06", caseId: "INV-003", title: "Cancel rate in line with registered market makers", sourceAgent: "Market Context Agent",
    observation: "Against the other registered market makers in KLRA over the same window, the desk's cancellation rate sits near the middle of the distribution.",
    eventIds: ["PB-003-1"], signalIds: ["S3-3"],
    metrics: [m("Subject cancellation rate", "peerSubjectValue", ["PB-003-1"], "pct"), m("Peer median", "peerMedian", ["PB-003-1"], "pct"), m("Subject percentile", "peerPercentile", ["PB-003-1"], "pctile")] },
  { id: "EV-003-07", caseId: "INV-003", title: "Quote lifetime in line with peers", sourceAgent: "Market Context Agent",
    observation: "Quote lifetimes are comparable to other registered market makers.",
    eventIds: ["PB-003-2"], signalIds: ["S3-3"],
    metrics: [m("Subject median lifetime", "peerSubjectValue", ["PB-003-2"], "ms"), m("Peer median", "peerMedian", ["PB-003-2"], "ms"), m("Subject percentile", "peerPercentile", ["PB-003-2"], "pctile")] },
  { id: "EV-003-08", caseId: "INV-003", title: "No price pressure or book tilt", sourceAgent: "Market Context Agent",
    observation: "The mid-price stayed in a narrow range and the visible book stayed balanced throughout the window.",
    eventIds: snaps3, signalIds: ["S3-4"], metrics: [m("Mid-price move", "midMoveBps", snaps3, "bps"), m("Peak book imbalance", "bookImbalanceMax", snaps3, "pct")] },
  { id: "EV-003-09", caseId: "INV-003", title: "Sample quote refresh", sourceAgent: "Trading Behaviour Agent",
    observation: "Each refresh cancels the previous bid and offer and posts a new pair at the current touch — a standard quoting loop.",
    eventIds: sample3, signalIds: ["S3-2"] },
  { id: "EV-003-10", caseId: "INV-003", title: "Registered market maker for KLRA", sourceAgent: "Entity Intelligence Agent",
    observation: "The synthetic market-maker registry lists the desk as a registered market maker in KLRA.",
    eventIds: ["R-003-1"], signalIds: ["S3-2"], metrics: [m("Registry match confidence", "pathConfidence", ["R-003-1"], "conf")],
    limitations: ["Quoting obligations (spread, uptime) are not verified in this dataset."] },
];

const sig003: Signal[] = [
  { id: "S3-1", caseId: "INV-003", name: "High cancellation rate (alert trigger)", direction: "SUPPORTING", method: "RULE", sourceAgent: "Trading Behaviour Agent",
    summary: "Most quotes were cancelled — the raw statistic behind the alert.", evidenceIds: ["EV-003-01", "EV-003-02"], stat: m("Cancellation rate", "cancelRate", quotes3, "pct") },
  { id: "S3-2", caseId: "INV-003", name: "Continuous two-sided quoting", direction: "MITIGATING", method: "RULE", sourceAgent: "Trading Behaviour Agent",
    summary: "Equal-sized bids and offers at the touch, refreshed continuously by a registered market maker.", evidenceIds: ["EV-003-03", "EV-003-09", "EV-003-10"], stat: m("Two-sided balance", "twoSidedBalance", newQuotes3, "pct") },
  { id: "S3-3", caseId: "INV-003", name: "In line with registered market-maker peers", direction: "MITIGATING", method: "RULE", sourceAgent: "Market Context Agent",
    summary: "Cancellation rate and quote lifetime sit near the peer median.", evidenceIds: ["EV-003-06", "EV-003-07"], stat: m("Percentile vs peers", "peerPercentile", ["PB-003-1"], "pctile") },
  { id: "S3-4", caseId: "INV-003", name: "Fills on both sides, no price pressure", direction: "MITIGATING", method: "RULE", sourceAgent: "Market Context Agent",
    summary: "Bids and offers both traded and the price did not move in the desk's favour.", evidenceIds: ["EV-003-04", "EV-003-05", "EV-003-08"], stat: m("Mid-price move", "midMoveBps", snaps3, "bps") },
  { id: "S3-5", caseId: "INV-003", name: "No large orders away from the touch", direction: "MITIGATING", method: "AI", sourceAgent: "Trading Behaviour Agent",
    summary: "Quote sizes are small and uniform, unlike the large displayed orders typical of spoofing.", evidenceIds: ["EV-003-03"], stat: m("Avg quote size", "avgOrderSize", newQuotes3, "qty") },
];

/* ═════════════════════════════ INV-004 ═════════════════════════════ */
const b1 = ["E4-B1N", "E4-B1X"], b2 = ["E4-B2N", "E4-B2X"], b3 = ["E4-B3N", "E4-B3X"];
const buys4 = ["E4-B1X", "E4-B2X", "E4-B3X"];
const allFills4 = [...buys4, "E4-S1X"];
const snaps4 = idsWhere("INV-004", (e) => e.kind === "SNAPSHOT");
const aroundAnn = [snaps4[27], snaps4[28]]; // last D-1 snapshot, first D0 snapshot

const ev004: Evidence[] = [
  { id: "EV-004-01", caseId: "INV-004", title: "First purchase, two days before the announcement", sourceAgent: "Trading Behaviour Agent",
    observation: "The trader opened a BRVN position with no prior activity in the stock, before any public information about a deal.",
    eventIds: [...b1, "CX-004-2"], signalIds: ["S4-1", "S4-2"], metrics: [m("Hours before announcement", "hoursBeforePublic", ["E4-B1X", "CX-004-2"], "hrs"), m("Notional", "executedNotional", ["E4-B1X"], "usd")] },
  { id: "EV-004-02", caseId: "INV-004", title: "Second purchase, before any public rumor", sourceAgent: "Trading Behaviour Agent",
    observation: "The trader added to the position the next morning, still before the first public rumor appeared.",
    eventIds: [...b2, "CX-004-2"], signalIds: ["S4-1", "S4-2"], metrics: [m("Hours before announcement", "hoursBeforePublic", ["E4-B2X", "CX-004-2"], "hrs"), m("Notional", "executedNotional", ["E4-B2X"], "usd")] },
  { id: "EV-004-03", caseId: "INV-004", title: "Third purchase, after a social-media rumor", sourceAgent: "Market Context Agent",
    observation: "The final purchase came hours after an unverified social post claimed the company was in talks. This purchase could be explained by the public rumor.",
    eventIds: [...b3, "CX-004-1"], signalIds: ["S4-5"], metrics: [m("Notional", "executedNotional", ["E4-B3X"], "usd")] },
  { id: "EV-004-04", caseId: "INV-004", title: "Announcement re-priced the stock", sourceAgent: "Market Context Agent",
    observation: "A cash acquisition was announced before the open. The stock gapped up to near the offer price.",
    eventIds: [...aroundAnn, "CX-004-2"], signalIds: ["S4-1"], metrics: [m("Price move across announcement", "midMoveBps", aroundAnn, "bps")] },
  { id: "EV-004-05", caseId: "INV-004", title: "Position sold the morning of the announcement", sourceAgent: "Trading Behaviour Agent",
    observation: "The trader sold the full position shortly after the open on announcement day.",
    eventIds: [...allFills4, "E4-S1N"], signalIds: ["S4-1"], metrics: [m("Realised gain", "netCashFlow", allFills4, "usd"), m("Net position after sale", "netPosition", allFills4, "qty")] },
  { id: "EV-004-06", caseId: "INV-004", title: "Unusually large for this trader", sourceAgent: "Trading Behaviour Agent",
    observation: "The position is far larger than the trader's typical single-stock purchase over the trailing 90 days.",
    eventIds: ["PB-004-1", ...buys4], signalIds: ["S4-3"],
    metrics: [m("Position (shares)", "peerSubjectValue", ["PB-004-1"], "qty"), m("Trader's 90-day median", "peerMedian", ["PB-004-1"], "qty"), m("Percentile", "peerPercentile", ["PB-004-1"], "pctile")] },
  { id: "EV-004-07", caseId: "INV-004", title: "Possible link to the acquirer's adviser", sourceAgent: "Entity Intelligence Agent",
    observation: "KYC data shows the account holder shares an address with a person employed by the firm later named as the acquirer's financial adviser.",
    eventIds: ["R-004-1", "R-004-2", "CX-004-3"], signalIds: ["S4-4"], metrics: [m("Path confidence", "pathConfidence", ["R-004-1", "R-004-2"], "conf")],
    limitations: ["Shared-address match only; a household relationship is not confirmed.", "No communications or access-log data in scope."] },
  { id: "EV-004-08", caseId: "INV-004", title: "Rumor timing versus purchases", sourceAgent: "Market Context Agent",
    observation: "Two of the three purchases occurred before the first public rumor, so the rumor explains only part of the trading.",
    eventIds: ["CX-004-1", ...buys4], signalIds: ["S4-5", "S4-2"] },
  { id: "EV-004-09", caseId: "INV-004", title: "Household link confirmed by refreshed KYC", sourceAgent: "Entity Intelligence Agent", revealedBy: "FQ-004-1",
    observation: "Refreshed KYC lists the adviser's employee as a member of the account holder's household. A plausible information path now exists.",
    eventIds: ["R-004-3", "R-004-2"], signalIds: ["S4-4"], metrics: [m("Path confidence", "pathConfidence", ["R-004-3", "R-004-2"], "conf")],
    limitations: ["A plausible path is not evidence that information was passed."] },
];

const sig004: Signal[] = [
  { id: "S4-1", caseId: "INV-004", name: "Accumulation ahead of price-sensitive news", direction: "SUPPORTING", method: "RULE", sourceAgent: "Trading Behaviour Agent",
    summary: "A new position was built before the deal and exited on announcement day.", evidenceIds: ["EV-004-01", "EV-004-02", "EV-004-04", "EV-004-05"], stat: m("Realised gain", "netCashFlow", allFills4, "usd") },
  { id: "S4-2", caseId: "INV-004", name: "Purchases preceded public information", direction: "SUPPORTING", method: "RULE", sourceAgent: "Trading Behaviour Agent",
    summary: "The first purchase came well before the announcement and before any rumor.", evidenceIds: ["EV-004-01", "EV-004-02", "EV-004-08"], stat: m("Hours before announcement", "hoursBeforePublic", ["E4-B1X", "CX-004-2"], "hrs") },
  { id: "S4-3", caseId: "INV-004", name: "Out of character for this trader", direction: "SUPPORTING", method: "RULE", sourceAgent: "Trading Behaviour Agent",
    summary: "Position size is at the extreme of the trader's own history.", evidenceIds: ["EV-004-06"], stat: m("Percentile vs own history", "peerPercentile", ["PB-004-1"], "pctile") },
  { id: "S4-4", caseId: "INV-004", name: "Possible connection to deal adviser", direction: "INCONCLUSIVE", method: "AI", sourceAgent: "Entity Intelligence Agent",
    summary: "A shared address links the account holder to an employee of the acquirer's adviser; the link is unconfirmed.", evidenceIds: ["EV-004-07", "EV-004-09"], stat: m("Path confidence", "pathConfidence", ["R-004-1", "R-004-2"], "conf") },
  { id: "S4-5", caseId: "INV-004", name: "Public rumor explains part of the trading", direction: "MITIGATING", method: "AI", sourceAgent: "Market Context Agent",
    summary: "The final purchase followed a public social-media rumor.", evidenceIds: ["EV-004-03", "EV-004-08"] },
];

/* ═════════════════════════════ Light cases ═════════════════════════════ */
const layers2 = idsWhere("INV-002", (e) => /^E2-L\dN$/.test(e.id));
const snaps2 = idsWhere("INV-002", (e) => e.kind === "SNAPSHOT" && between("2026-10-16T11:11:58.000", "2026-10-16T11:12:06.000")(e));
const seq2 = idsWhere("INV-002", (e) => e.traderId === "T-3189");
const buyLegs5 = ["E5-X1B", "E5-X2B", "E5-X3B", "E5-X4B"];
const all5 = idsWhere("INV-005", () => true);
const a5501 = idsWhere("INV-005", (e) => e.traderId === "A-5501");
const all6 = idsWhere("INV-006", (e) => e.kind !== "SNAPSHOT");
const afterRelease6 = idsWhere("INV-006", (e) => e.kind === "SNAPSHOT" && between("2026-10-13T14:30:00.000", "2026-10-13T14:31:00.000")(e));

const evLight: Evidence[] = [
  { id: "EV-002-01", caseId: "INV-002", title: "Buy orders stacked at successive price levels", sourceAgent: "Trading Behaviour Agent",
    observation: "Equal-sized buy orders were placed one tick apart within half a second.", eventIds: layers2, signalIds: ["S2-1", "S2-4"],
    metrics: [m("Price levels", "distinctPriceLevels", layers2, "num"), m("Shares displayed", "displayedQty", layers2, "qty")] },
  { id: "EV-002-02", caseId: "INV-002", title: "Bid-side depth surged while the orders rested", sourceAgent: "Market Context Agent",
    observation: "The visible book tilted sharply toward buyers and the mid-price ticked up, then reverted after cancellation.", eventIds: snaps2, signalIds: ["S2-2"],
    metrics: [m("Peak imbalance (bid-heavy −)", "bookImbalanceMax", snaps2, "pct")] },
  { id: "EV-002-03", caseId: "INV-002", title: "Sell fill, then every layered bid cancelled", sourceAgent: "Trading Behaviour Agent",
    observation: "The trader sold at the offer and withdrew all layered bids moments later.", eventIds: seq2, signalIds: ["S2-3", "S2-4"],
    metrics: [m("Fill → first cancel", "fillToCancelMs", seq2, "ms"), m("Opposite-side fills", "oppositeSideShare", seq2, "pct")] },
  { id: "EV-005-01", caseId: "INV-005", title: "Repeated crosses between two accounts", sourceAgent: "Trading Behaviour Agent",
    observation: "The two accounts were on opposite sides of each other's trades every time, alternating direction.", eventIds: all5, signalIds: ["S5-1"],
    metrics: [m("Crosses", "executionCount", buyLegs5, "num"), m("Shares crossed", "executedQty", buyLegs5, "qty")] },
  { id: "EV-005-02", caseId: "INV-005", title: "Accounts share a beneficial owner", sourceAgent: "Entity Intelligence Agent",
    observation: "Registry data lists the same holding entity as beneficial owner of both accounts.", eventIds: ["R-005-1", "R-005-2"], signalIds: ["S5-2"],
    metrics: [m("Path confidence", "pathConfidence", ["R-005-1", "R-005-2"], "conf")] },
  { id: "EV-005-03", caseId: "INV-005", title: "No net change in position", sourceAgent: "Trading Behaviour Agent",
    observation: "After all crosses, account A-5501 holds exactly what it started with.", eventIds: a5501, signalIds: ["S5-3"],
    metrics: [m("Net position change (A-5501)", "netPosition", a5501, "qty")] },
  { id: "EV-005-04", caseId: "INV-005", title: "Possible internal portfolio transfer", sourceAgent: "Entity Intelligence Agent",
    observation: "Commonly owned accounts sometimes rebalance between themselves, but no transfer instruction is on file.", eventIds: buyLegs5, signalIds: ["S5-4"],
    limitations: ["Transfer instructions are not part of this dataset."] },
  { id: "EV-006-01", caseId: "INV-006", title: "Cancellation spike after macro release", sourceAgent: "Trading Behaviour Agent",
    observation: "Most of the trader's resting orders were cancelled within seconds of the release.", eventIds: [...all6, "CX-006-1"], signalIds: ["S6-1"],
    metrics: [m("Cancellation rate", "cancelRate", all6, "pct")] },
  { id: "EV-006-02", caseId: "INV-006", title: "Market-wide stress at the same moment", sourceAgent: "Market Context Agent",
    observation: "A macro surprise moved the whole market: the stock fell sharply and displayed depth thinned on both sides. Withdrawing resting orders is a normal risk response.", eventIds: ["CX-006-1", ...afterRelease6], signalIds: ["S6-2"],
    metrics: [m("Mid-price move, first minute", "midMoveBps", afterRelease6, "bps")] },
  { id: "EV-006-03", caseId: "INV-006", title: "In line with all participants that minute", sourceAgent: "Market Context Agent",
    observation: "The trader's cancellation rate was close to the median of all HXPR participants in the same minute.", eventIds: ["PB-006-1"], signalIds: ["S6-3"],
    metrics: [m("Subject cancellation rate", "peerSubjectValue", ["PB-006-1"], "pct"), m("Peer median", "peerMedian", ["PB-006-1"], "pct"), m("Percentile", "peerPercentile", ["PB-006-1"], "pctile")] },
  { id: "EV-006-04", caseId: "INV-006", title: "No executions — no benefit from cancelling", sourceAgent: "Trading Behaviour Agent",
    observation: "None of the trader's orders executed, so the cancellations could not have supported an opposite-side trade.", eventIds: all6, signalIds: ["S6-4"],
    metrics: [m("Executions", "executionCount", all6, "num")] },
];

const sigLight: Signal[] = [
  { id: "S2-1", caseId: "INV-002", name: "Orders layered across multiple price levels", direction: "SUPPORTING", method: "RULE", sourceAgent: "Trading Behaviour Agent", summary: "Stacked equal-sized bids one tick apart.", evidenceIds: ["EV-002-01"], stat: m("Price levels", "distinctPriceLevels", layers2, "num") },
  { id: "S2-2", caseId: "INV-002", name: "Book imbalance shifted toward buyers", direction: "SUPPORTING", method: "RULE", sourceAgent: "Market Context Agent", summary: "Visible depth tilted to the bid while the layers rested.", evidenceIds: ["EV-002-02"], stat: m("Peak imbalance", "bookImbalanceMax", snaps2, "pct") },
  { id: "S2-3", caseId: "INV-002", name: "Opposite-side fill followed by cancellation", direction: "SUPPORTING", method: "RULE", sourceAgent: "Trading Behaviour Agent", summary: "Sold at the offer, then pulled every layer.", evidenceIds: ["EV-002-03"], stat: m("Fill → cancel", "fillToCancelMs", seq2, "ms") },
  { id: "S2-4", caseId: "INV-002", name: "Single occurrence in reviewed window", direction: "INCONCLUSIVE", method: "AI", sourceAgent: "Investigation Agent", summary: "Only one sequence is in scope; frequency over time is unknown.", evidenceIds: ["EV-002-01", "EV-002-03"] },
  { id: "S5-1", caseId: "INV-005", name: "Repeated crosses between the same two accounts", direction: "SUPPORTING", method: "RULE", sourceAgent: "Trading Behaviour Agent", summary: "The accounts traded only with each other, alternating direction.", evidenceIds: ["EV-005-01"], stat: m("Crosses", "executionCount", buyLegs5, "num") },
  { id: "S5-2", caseId: "INV-005", name: "Common beneficial owner", direction: "SUPPORTING", method: "RULE", sourceAgent: "Entity Intelligence Agent", summary: "Both accounts roll up to the same holding entity.", evidenceIds: ["EV-005-02"], stat: m("Path confidence", "pathConfidence", ["R-005-1", "R-005-2"], "conf") },
  { id: "S5-3", caseId: "INV-005", name: "No change in beneficial position", direction: "SUPPORTING", method: "RULE", sourceAgent: "Trading Behaviour Agent", summary: "Volume printed without any change in ownership.", evidenceIds: ["EV-005-03"], stat: m("Net position change", "netPosition", a5501, "qty") },
  { id: "S5-4", caseId: "INV-005", name: "Possible internal portfolio transfer", direction: "INCONCLUSIVE", method: "AI", sourceAgent: "Entity Intelligence Agent", summary: "A benign rebalancing is possible but undocumented.", evidenceIds: ["EV-005-04"] },
  { id: "S6-1", caseId: "INV-006", name: "Cancellation spike (alert trigger)", direction: "SUPPORTING", method: "RULE", sourceAgent: "Trading Behaviour Agent", summary: "Most resting orders were cancelled within seconds.", evidenceIds: ["EV-006-01"], stat: m("Cancellation rate", "cancelRate", all6, "pct") },
  { id: "S6-2", caseId: "INV-006", name: "Market-wide stress event", direction: "MITIGATING", method: "AI", sourceAgent: "Market Context Agent", summary: "Cancellations coincide with a macro surprise affecting the whole market.", evidenceIds: ["EV-006-02"], stat: m("Market move, first minute", "midMoveBps", afterRelease6, "bps") },
  { id: "S6-3", caseId: "INV-006", name: "Comparable to all participants", direction: "MITIGATING", method: "RULE", sourceAgent: "Market Context Agent", summary: "Cancellation rate near the market median for that minute.", evidenceIds: ["EV-006-03"], stat: m("Percentile vs market", "peerPercentile", ["PB-006-1"], "pctile") },
  { id: "S6-4", caseId: "INV-006", name: "No opposite-side benefit", direction: "MITIGATING", method: "RULE", sourceAgent: "Trading Behaviour Agent", summary: "Nothing executed, so cancellations could not support another trade.", evidenceIds: ["EV-006-04"], stat: m("Executions", "executionCount", all6, "num") },
];

export const evidence: Evidence[] = [...ev001, ...ev003, ...ev004, ...evLight];
export const signals: Signal[] = [...sig001, ...sig003, ...sig004, ...sigLight];

/* ═════════════════════════════ Hypotheses ═════════════════════════════ */
export const hypotheses: Hypothesis[] = [
  { id: "H-001-C", caseId: "INV-001", kind: "CONCERN", statement: "Large sell orders were displayed to create an impression of selling pressure, letting the trader buy small quantities at a lower price, and were withdrawn once the buy filled.",
    supportingEvidenceIds: ["EV-001-01", "EV-001-02", "EV-001-03", "EV-001-04", "EV-001-05", "EV-001-06", "EV-001-07", "EV-001-10"], contradictingEvidenceIds: ["EV-001-09"],
    gaps: ["Intent cannot be established from order data alone; communications review would be needed.", "Activity on other venues is not in scope."] },
  { id: "H-001-B", caseId: "INV-001", kind: "BENIGN", statement: "The trader was reacting to sector news and withdrawing liquidity as conditions changed.",
    supportingEvidenceIds: ["EV-001-08", "EV-001-09"], contradictingEvidenceIds: ["EV-001-05", "EV-001-06", "EV-001-10"],
    gaps: ["Does not explain why cancellations follow the trader's own fills so closely, or why other participants behaved differently."] },
  { id: "H-002-C", caseId: "INV-002", kind: "CONCERN", statement: "Layered bids created false buying interest to support a sell at the offer.",
    supportingEvidenceIds: ["EV-002-01", "EV-002-02", "EV-002-03"], contradictingEvidenceIds: [], gaps: ["Single occurrence; no history in scope."] },
  { id: "H-002-B", caseId: "INV-002", kind: "BENIGN", statement: "The trader changed their mind after the sell filled and pulled bids to manage risk.",
    supportingEvidenceIds: [], contradictingEvidenceIds: ["EV-002-01", "EV-002-03"], gaps: ["No contemporaneous rationale available."] },
  { id: "H-003-C", caseId: "INV-003", kind: "CONCERN", statement: "Rapid quote cancellations are being used to mislead others about available liquidity.",
    supportingEvidenceIds: ["EV-003-01", "EV-003-02"], contradictingEvidenceIds: ["EV-003-03", "EV-003-06", "EV-003-08", "EV-003-10"], gaps: ["Only one ten-minute window reviewed."] },
  { id: "H-003-B", caseId: "INV-003", kind: "BENIGN", statement: "A registered market maker is providing continuous two-sided liquidity; cancellations are routine quote updates.",
    supportingEvidenceIds: ["EV-003-03", "EV-003-04", "EV-003-05", "EV-003-06", "EV-003-07", "EV-003-08", "EV-003-10"], contradictingEvidenceIds: [], gaps: ["Market-maker obligations (spread, uptime) not verified in this dataset."] },
  { id: "H-004-C", caseId: "INV-004", kind: "CONCERN", statement: "The trader acted on non-public deal information obtained through a connection to the acquirer's adviser.",
    supportingEvidenceIds: ["EV-004-01", "EV-004-02", "EV-004-05", "EV-004-06", "EV-004-07", "EV-004-09"], contradictingEvidenceIds: ["EV-004-03"],
    gaps: ["Relationship rests on a shared-address match unless confirmed.", "No communications or access logs in scope.", "Intent not established."] },
  { id: "H-004-B", caseId: "INV-004", kind: "BENIGN", statement: "A speculative position in a sector with active M&A, partly following a public rumor.",
    supportingEvidenceIds: ["EV-004-03", "EV-004-08"], contradictingEvidenceIds: ["EV-004-02", "EV-004-06"], gaps: ["Does not explain the two purchases before the rumor.", "No research notes from the trader."] },
  { id: "H-005-C", caseId: "INV-005", kind: "CONCERN", statement: "Commonly owned accounts traded with each other to print volume without changing ownership.",
    supportingEvidenceIds: ["EV-005-01", "EV-005-02", "EV-005-03"], contradictingEvidenceIds: [], gaps: ["Purpose of the volume (e.g. ranking, liquidity optics) not established."] },
  { id: "H-005-B", caseId: "INV-005", kind: "BENIGN", statement: "An internal rebalancing between related portfolios executed on-exchange.",
    supportingEvidenceIds: ["EV-005-04"], contradictingEvidenceIds: ["EV-005-03"], gaps: ["No transfer instruction on file; alternating direction is unusual for rebalancing."] },
  { id: "H-006-C", caseId: "INV-006", kind: "CONCERN", statement: "Orders were placed without intent to trade and cancelled to influence prices.",
    supportingEvidenceIds: ["EV-006-01"], contradictingEvidenceIds: ["EV-006-02", "EV-006-03", "EV-006-04"], gaps: [] },
  { id: "H-006-B", caseId: "INV-006", kind: "BENIGN", statement: "Routine risk management: the trader withdrew resting orders when the market moved sharply.",
    supportingEvidenceIds: ["EV-006-02", "EV-006-03", "EV-006-04"], contradictingEvidenceIds: [], gaps: [] },
];

/* ═════════════════════════════ Agent replay (illustrative) ═════════════════════════════ */
type S = Omit<ReplayStep, "id" | "caseId" | "order">;
const steps = (caseId: string, xs: S[]): ReplayStep[] => xs.map((s, i) => ({ ...s, id: `RS-${caseId.slice(4)}-${i + 1}`, caseId, order: i + 1 }));

export const replaySteps: ReplayStep[] = [
  ...steps("INV-001", [
    { round: 1, agent: "Investigation Agent", task: "Scope the alert and plan the investigation", tools: ["load_alert", "fetch_order_events"], finding: "Alert covers repeated large-order cancellations by one trader in NVTX over a twelve-minute window. Spoofing and benign volatility are both plausible.", evidenceIds: [], illustrativeMs: 800, next: "Delegate order-flow and market-context analysis in parallel" },
    { round: 1, agent: "Trading Behaviour Agent", task: "Reconstruct order lifecycles and match opposite-side fills", tools: ["order_lifecycle", "sequence_matcher"], finding: "Each burst of large sell orders is followed by a small buy fill and immediate cancellation. The pattern repeats. Passive orders behave normally.", evidenceIds: ["EV-001-01", "EV-001-02", "EV-001-03", "EV-001-04", "EV-001-05", "EV-001-06", "EV-001-09"], illustrativeMs: 2600, next: "Return findings to supervisor" },
    { round: 1, agent: "Market Context Agent", task: "Check book depth and market conditions", tools: ["book_snapshots", "news_lookup"], finding: "Ask depth spikes coincide with the trader's orders. Sector news just before the window could explain some volatility.", evidenceIds: ["EV-001-07", "EV-001-08"], illustrativeMs: 2100, next: "Return findings to supervisor" },
    { round: 1, agent: "Investigation Agent", task: "Assess competing explanations", tools: ["hypothesis_board"], finding: "Benign explanation (sector news) is not yet ruled out. A peer comparison would discriminate between the two.", evidenceIds: [], illustrativeMs: 600, next: "Round 2 — ask Market Context Agent whether the behaviour was market-wide" },
    { round: 2, agent: "Market Context Agent", task: "Compare large-order cancellation rate against all NVTX participants in the same window", tools: ["peer_benchmark"], finding: "The trader is an outlier against peers. The behaviour was not market-wide.", evidenceIds: ["EV-001-10"], illustrativeMs: 1800, next: "Return findings to supervisor" },
    { round: 2, agent: "Entity Intelligence Agent", task: "Check for linked accounts trading the other side", tools: ["entity_graph"], finding: "No linked accounts found in the synthetic registry. Not material to this case.", evidenceIds: [], illustrativeMs: 900, next: "Return findings to supervisor" },
    { round: 2, agent: "Evidence Review Agent", task: "Validate citations and numbers", tools: ["id_resolver", "recompute_metrics", "contradiction_check"], finding: "All cited event IDs resolve. All metrics recompute from events. Contradicting evidence is surfaced in the hypotheses.", evidenceIds: ["EV-001-01", "EV-001-05", "EV-001-06", "EV-001-07", "EV-001-10"], illustrativeMs: 1200, next: "Hand validated package to supervisor" },
    { round: 2, agent: "Investigation Agent", task: "Synthesize recommendation", tools: ["draft_recommendation"], finding: "Recommend: escalate for analyst review. Observed behaviour is consistent with spoofing; intent not established.", evidenceIds: [], illustrativeMs: 700 },
  ]),
  ...steps("INV-002", [
    { round: 1, agent: "Investigation Agent", task: "Scope the alert", tools: ["load_alert"], finding: "Single layering sequence in ORCQ.", evidenceIds: [], illustrativeMs: 600, next: "Delegate order-flow and book analysis" },
    { round: 1, agent: "Trading Behaviour Agent", task: "Reconstruct layered orders and fills", tools: ["order_lifecycle"], finding: "Stacked bids, sell at offer, all bids cancelled.", evidenceIds: ["EV-002-01", "EV-002-03"], illustrativeMs: 1700 },
    { round: 1, agent: "Market Context Agent", task: "Measure book impact", tools: ["book_snapshots"], finding: "Bid-side depth surged then reverted.", evidenceIds: ["EV-002-02"], illustrativeMs: 1200 },
    { round: 1, agent: "Evidence Review Agent", task: "Validate citations", tools: ["id_resolver", "recompute_metrics"], finding: "All references resolve.", evidenceIds: ["EV-002-01", "EV-002-02", "EV-002-03"], illustrativeMs: 700 },
    { round: 1, agent: "Investigation Agent", task: "Synthesize", tools: ["draft_recommendation"], finding: "Escalate; flag single-occurrence limitation.", evidenceIds: [], illustrativeMs: 500 },
  ]),
  ...steps("INV-003", [
    { round: 1, agent: "Investigation Agent", task: "Scope the alert and plan the investigation", tools: ["load_alert", "fetch_order_events"], finding: "High cancellation rate from a desk flagged as a liquidity provider. Market making is the leading benign hypothesis.", evidenceIds: [], illustrativeMs: 700, next: "Delegate quoting analysis, registry check and peer comparison" },
    { round: 1, agent: "Trading Behaviour Agent", task: "Characterise quoting behaviour", tools: ["order_lifecycle", "quote_symmetry"], finding: "Cancellations are high, but quotes are two-sided, equal-sized and at the touch, with fills on both sides.", evidenceIds: ["EV-003-01", "EV-003-02", "EV-003-03", "EV-003-04", "EV-003-05", "EV-003-09"], illustrativeMs: 2400 },
    { round: 1, agent: "Entity Intelligence Agent", task: "Confirm market-maker registration", tools: ["registry_lookup"], finding: "Desk is a registered market maker in KLRA.", evidenceIds: ["EV-003-10"], illustrativeMs: 900 },
    { round: 1, agent: "Market Context Agent", task: "Compare with peer market makers and check price impact", tools: ["peer_benchmark", "book_snapshots"], finding: "Cancellation rate and quote lifetime near peer median; no price pressure.", evidenceIds: ["EV-003-06", "EV-003-07", "EV-003-08"], illustrativeMs: 1900 },
    { round: 1, agent: "Evidence Review Agent", task: "Validate citations and numbers", tools: ["id_resolver", "recompute_metrics"], finding: "All references resolve; the supporting signal is surfaced, not hidden.", evidenceIds: ["EV-003-01", "EV-003-06"], illustrativeMs: 800 },
    { round: 1, agent: "Investigation Agent", task: "Synthesize recommendation", tools: ["draft_recommendation"], finding: "Recommend: close — insufficient concern. Suggest threshold tuning for registered market makers.", evidenceIds: [], illustrativeMs: 600 },
  ]),
  ...steps("INV-004", [
    { round: 1, agent: "Investigation Agent", task: "Scope the alert and plan the investigation", tools: ["load_alert", "fetch_executions", "fetch_news"], finding: "New position built before a cash acquisition. Needs trade timing, news chronology and relationship analysis.", evidenceIds: [], illustrativeMs: 800, next: "Delegate to all three specialists" },
    { round: 1, agent: "Trading Behaviour Agent", task: "Analyse trade timing and size", tools: ["execution_timeline", "trader_history"], finding: "Position is extreme for this trader and was fully exited on announcement day.", evidenceIds: ["EV-004-01", "EV-004-02", "EV-004-05", "EV-004-06"], illustrativeMs: 2200 },
    { round: 1, agent: "Market Context Agent", task: "Build public-information chronology", tools: ["news_lookup", "book_snapshots"], finding: "A social-media rumor preceded only the final purchase; the announcement re-priced the stock.", evidenceIds: ["EV-004-03", "EV-004-04", "EV-004-08"], illustrativeMs: 2000 },
    { round: 1, agent: "Entity Intelligence Agent", task: "Search for paths to deal insiders", tools: ["entity_graph", "kyc_lookup"], finding: "Shared address with an employee of the acquirer's adviser. Low confidence.", evidenceIds: ["EV-004-07"], illustrativeMs: 1600 },
    { round: 1, agent: "Investigation Agent", task: "Assess evidence sufficiency", tools: ["hypothesis_board"], finding: "Timing and size are concerning, but the information path is unconfirmed — a material gap.", evidenceIds: [], illustrativeMs: 600, next: "Round 2 — ask Entity Intelligence Agent to confirm the relationship" },
    { round: 2, agent: "Entity Intelligence Agent", task: "Confirm the household relationship", tools: ["kyc_refresh_request"], finding: "A KYC refresh requires analyst authorisation. Flagged as a suggested follow-up rather than run automatically.", evidenceIds: [], illustrativeMs: 700, next: "Return to supervisor" },
    { round: 2, agent: "Evidence Review Agent", task: "Validate citations and numbers", tools: ["id_resolver", "recompute_metrics", "contradiction_check"], finding: "All references resolve. The rumor contradiction is surfaced in the hypotheses.", evidenceIds: ["EV-004-03", "EV-004-07"], illustrativeMs: 900 },
    { round: 2, agent: "Investigation Agent", task: "Synthesize recommendation", tools: ["draft_recommendation"], finding: "Recommend: request further investigation, starting with the relationship check.", evidenceIds: [], illustrativeMs: 600 },
  ]),
  ...steps("INV-005", [
    { round: 1, agent: "Investigation Agent", task: "Scope the alert", tools: ["load_alert"], finding: "Repeated crosses between two accounts.", evidenceIds: [], illustrativeMs: 600, next: "Delegate trade and entity analysis" },
    { round: 1, agent: "Trading Behaviour Agent", task: "Analyse crosses and net position", tools: ["execution_timeline"], finding: "Alternating crosses; no net change.", evidenceIds: ["EV-005-01", "EV-005-03"], illustrativeMs: 1500 },
    { round: 1, agent: "Entity Intelligence Agent", task: "Resolve ownership", tools: ["entity_graph"], finding: "Common beneficial owner; no transfer instruction on file.", evidenceIds: ["EV-005-02", "EV-005-04"], illustrativeMs: 1300 },
    { round: 1, agent: "Evidence Review Agent", task: "Validate citations", tools: ["id_resolver", "recompute_metrics"], finding: "All references resolve.", evidenceIds: ["EV-005-01", "EV-005-02", "EV-005-03"], illustrativeMs: 600 },
    { round: 1, agent: "Investigation Agent", task: "Synthesize", tools: ["draft_recommendation"], finding: "Escalate.", evidenceIds: [], illustrativeMs: 500 },
  ]),
  ...steps("INV-006", [
    { round: 1, agent: "Investigation Agent", task: "Scope the alert", tools: ["load_alert"], finding: "Cancellation spike at a macro release.", evidenceIds: [], illustrativeMs: 500, next: "Delegate market-context check" },
    { round: 1, agent: "Trading Behaviour Agent", task: "Check for opposite-side benefit", tools: ["order_lifecycle"], finding: "No executions.", evidenceIds: ["EV-006-01", "EV-006-04"], illustrativeMs: 1100 },
    { round: 1, agent: "Market Context Agent", task: "Compare with market-wide behaviour", tools: ["peer_benchmark", "news_lookup"], finding: "Market-wide stress; trader near peer median.", evidenceIds: ["EV-006-02", "EV-006-03"], illustrativeMs: 1400 },
    { round: 1, agent: "Evidence Review Agent", task: "Validate citations", tools: ["id_resolver", "recompute_metrics"], finding: "All references resolve.", evidenceIds: ["EV-006-01", "EV-006-03"], illustrativeMs: 500 },
    { round: 1, agent: "Investigation Agent", task: "Synthesize", tools: ["draft_recommendation"], finding: "Close — insufficient concern.", evidenceIds: [], illustrativeMs: 400 },
  ]),
];

/* ═════════════════════════════ Follow-up questions (preauthored) ═════════════════════════════ */
export const followUps: (FollowUpQuestion & { signalUpdates?: { signalId: string; direction: SignalDirection; stat?: MetricSpec }[] })[] = [
  { id: "FQ-001-1", caseId: "INV-001", question: "Was the cancellation pattern market-wide?", agent: "Market Context Agent", evidenceIds: ["EV-001-10"],
    answer: "No. Against all NVTX participants in the same window, this trader is an outlier for large-order cancellations. The sector-news explanation does not account for the trader-specific timing. Recommendation unchanged; concern strengthened." },
  { id: "FQ-001-2", caseId: "INV-001", question: "Does the trader show this pattern on other days?", agent: "Trading Behaviour Agent", evidenceIds: [],
    answer: "Not answerable from the loaded data — only the alert window is in scope. Logged a task to pull 30 days of order history for T-4471. Recommendation unchanged." },
  { id: "FQ-002-1", caseId: "INV-002", question: "Did this layering pattern repeat on other days?", agent: "Trading Behaviour Agent", evidenceIds: [],
    answer: "Only the alert window is loaded. Logged a history pull for T-3189. Recommendation unchanged." },
  { id: "FQ-003-1", caseId: "INV-003", question: "Did the quote cancellations move the price?", agent: "Market Context Agent", evidenceIds: ["EV-003-08"],
    answer: "No. The mid-price stayed in a narrow range and the book stayed balanced. Recommendation unchanged." },
  { id: "FQ-003-2", caseId: "INV-003", question: "Should this alert be tuned for registered market makers?", agent: "Investigation Agent", evidenceIds: ["EV-003-06", "EV-003-10"],
    answer: "Likely yes. Benchmarking cancellation rates against the participant's own peer group (registered market makers) rather than all participants would suppress this class of false positive. Logged as tuning feedback for the alert owner." },
  { id: "FQ-004-1", caseId: "INV-004", question: "Can the shared-address link to the adviser's employee be confirmed?", agent: "Entity Intelligence Agent", evidenceIds: ["EV-004-09"],
    answer: "Yes. Refreshed synthetic KYC lists Person P-112 as a member of the account holder's household. With P-112 employed at the acquirer's adviser, a plausible information path now exists.",
    revised: { recommendation: "ESCALATE", rationale: "With the household link confirmed, the trading combines unusual size, timing ahead of the announcement, and a plausible information path to a deal adviser. Escalate for analyst review; whether information was actually passed remains for investigators to establish." },
    signalUpdates: [{ signalId: "S4-4", direction: "SUPPORTING", stat: m("Path confidence", "pathConfidence", ["R-004-3", "R-004-2"], "conf") }] },
  { id: "FQ-004-2", caseId: "INV-004", question: "Has the trader traded BRVN before?", agent: "Trading Behaviour Agent", evidenceIds: ["EV-004-06"],
    answer: "No BRVN activity in the trader's trailing 90-day synthetic history, and the position is at the extreme of their typical size. Recommendation unchanged." },
  { id: "FQ-005-1", caseId: "INV-005", question: "Is there a documented transfer instruction between the accounts?", agent: "Entity Intelligence Agent", evidenceIds: ["EV-005-04"],
    answer: "None in the loaded data. Logged a request to the client-onboarding team. Recommendation unchanged." },
  { id: "FQ-006-1", caseId: "INV-006", question: "Was the cancellation pattern market-wide?", agent: "Market Context Agent", evidenceIds: ["EV-006-03"],
    answer: "Yes. The trader's cancellation rate was close to the median of all participants in that minute. Recommendation unchanged." },
];
