import { evidence, followUps, hypotheses, investigations, replaySteps, signals } from "@/data/cases";
import { contextEvents, peerBenchmarks, relationships } from "@/data/context";
import { marketEvents } from "@/data/market-events";
import { calculations, type EventBundle } from "./calculations";
import type { ContextEvent, MarketEvent, MetricFormat, MetricSpec, PeerBenchmark, Relationship } from "./types";

export type AnyRecord =
  | { type: "market"; record: MarketEvent }
  | { type: "context"; record: ContextEvent }
  | { type: "relationship"; record: Relationship }
  | { type: "peer"; record: PeerBenchmark };

const index = new Map<string, AnyRecord>();
marketEvents.forEach((r) => index.set(r.id, { type: "market", record: r }));
contextEvents.forEach((r) => index.set(r.id, { type: "context", record: r }));
relationships.forEach((r) => index.set(r.id, { type: "relationship", record: r }));
peerBenchmarks.forEach((r) => index.set(r.id, { type: "peer", record: r }));

export const getRecord = (id: string) => index.get(id);

export function resolveBundle(ids: string[]): EventBundle {
  const b: EventBundle = { market: [], context: [], relationships: [], peers: [] };
  for (const id of ids) {
    const r = index.get(id);
    if (!r) continue;
    if (r.type === "market") b.market.push(r.record);
    else if (r.type === "context") b.context.push(r.record);
    else if (r.type === "relationship") b.relationships.push(r.record);
    else b.peers.push(r.record);
  }
  return b;
}

export const computeMetric = (spec: MetricSpec) => calculations[spec.fn](resolveBundle(spec.eventIds));

const sign = (v: number) => (v > 0 ? "+" : v < 0 ? "−" : "");
export const ordinal = (n: number) => {
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th";
  return `${n}${s}`;
};

export function formatMetric(v: number, f: MetricFormat): string {
  if (!Number.isFinite(v)) return "—";
  switch (f) {
    case "pct": return `${(v * 100).toFixed(Math.abs(v) < 0.1 && v !== 0 ? 1 : 0)}%`;
    case "ms": return v >= 60_000 ? `${(v / 60_000).toFixed(1)} min` : v >= 1000 ? `${(v / 1000).toFixed(1)} s` : `${Math.round(v)} ms`;
    case "qty": return `${Math.round(v).toLocaleString("en-US")} sh`;
    case "num": return Math.round(v).toLocaleString("en-US");
    case "bps": return Math.abs(v) >= 500 ? `${sign(v)}${Math.abs(v / 100).toFixed(1)}%` : `${sign(v)}${Math.abs(v).toFixed(0)} bps`;
    case "x": return `${v.toFixed(1)}×`;
    case "hrs": return `${v.toFixed(1)} h`;
    case "usd": return `${v < 0 ? "−" : ""}$${Math.abs(Math.round(v)).toLocaleString("en-US")}`;
    case "conf": return v.toFixed(2);
    case "pctile": return `${ordinal(Math.round(v))} percentile`;
  }
}

export const metricText = (spec: MetricSpec) => formatMetric(computeMetric(spec), spec.format);

export const getCase = (id: string) => investigations.find((c) => c.id === id);
export const caseSignals = (id: string) => signals.filter((s) => s.caseId === id);
export const caseEvidence = (id: string) => evidence.filter((e) => e.caseId === id);
export const caseHypotheses = (id: string) => hypotheses.filter((h) => h.caseId === id);
export const caseReplay = (id: string) => replaySteps.filter((s) => s.caseId === id).sort((a, b) => a.order - b.order);
export const caseFollowUps = (id: string) => followUps.filter((f) => f.caseId === id);
export const caseMarketEvents = (id: string) => marketEvents.filter((e) => e.caseId === id);
export const caseContextEvents = (id: string) => contextEvents.filter((e) => e.caseId === id);
/** Execution IDs where both legs are in the case — i.e. the two sides traded with each other. */
export const crossedExecutionIds = (id: string) => {
  const sides = new Map<string, Set<string>>();
  caseMarketEvents(id).filter((e) => e.kind === "EXECUTE" && e.executionId).forEach((e) => {
    if (!sides.has(e.executionId!)) sides.set(e.executionId!, new Set());
    sides.get(e.executionId!)!.add(e.side ?? "");
  });
  return new Set([...sides].filter(([, s]) => s.size === 2).map(([x]) => x));
};
export const getEvidence = (id: string) => evidence.find((e) => e.id === id);
export const evidenceForRecord = (recordId: string) => evidence.filter((e) => e.eventIds.includes(recordId));

export { investigations, followUps };
