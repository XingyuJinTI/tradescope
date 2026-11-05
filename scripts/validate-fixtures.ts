/**
 * Fixture integrity check: every reference resolves, every metric function exists
 * and produces a finite number, events are well-formed. Run: `npm run validate`.
 */
import { evidence, followUps, hypotheses, investigations, replaySteps, signals } from "@/data/cases";
import { calculations } from "@/lib/calculations";
import { computeMetric, getRecord } from "@/lib/selectors";
import { marketEvents } from "@/data/market-events";
import type { MetricSpec } from "@/lib/types";

const errors: string[] = [];
const fail = (msg: string) => errors.push(msg);
const caseIds = new Set(investigations.map((c) => c.id));
const evIds = new Set(evidence.map((e) => e.id));
const sigIds = new Set(signals.map((s) => s.id));
const fqIds = new Set(followUps.map((f) => f.id));

const uniq = (name: string, ids: string[]) => {
  const seen = new Set<string>();
  ids.forEach((id) => (seen.has(id) ? fail(`duplicate ${name} id ${id}`) : seen.add(id)));
};
uniq("market event", marketEvents.map((e) => e.id));
uniq("evidence", evidence.map((e) => e.id));
uniq("signal", signals.map((s) => s.id));

const checkMetric = (owner: string, spec: MetricSpec) => {
  if (!(spec.fn in calculations)) return fail(`${owner}: unknown metric fn ${spec.fn}`);
  spec.eventIds.forEach((id) => getRecord(id) || fail(`${owner}: metric "${spec.label}" references missing ${id}`));
  const v = computeMetric(spec);
  if (!Number.isFinite(v)) fail(`${owner}: metric "${spec.label}" (${spec.fn}) is not finite`);
};

for (const e of evidence) {
  if (!caseIds.has(e.caseId)) fail(`${e.id}: unknown case ${e.caseId}`);
  e.eventIds.forEach((id) => {
    const r = getRecord(id);
    if (!r) fail(`${e.id}: missing record ${id}`);
    else if (r.record.caseId !== e.caseId) fail(`${e.id}: record ${id} belongs to ${r.record.caseId}`);
  });
  e.signalIds.forEach((id) => sigIds.has(id) || fail(`${e.id}: missing signal ${id}`));
  e.metrics?.forEach((m) => checkMetric(e.id, m));
  if (e.revealedBy && !fqIds.has(e.revealedBy)) fail(`${e.id}: missing follow-up ${e.revealedBy}`);
}
for (const s of signals) {
  s.evidenceIds.forEach((id) => evIds.has(id) || fail(`${s.id}: missing evidence ${id}`));
  s.evidenceIds.forEach((id) => evidence.find((e) => e.id === id)?.signalIds.includes(s.id) || fail(`${s.id} ↔ ${id}: evidence does not link back`));
  if (s.stat) checkMetric(s.id, s.stat);
}
for (const h of hypotheses) [...h.supportingEvidenceIds, ...h.contradictingEvidenceIds].forEach((id) => evIds.has(id) || fail(`${h.id}: missing evidence ${id}`));
for (const r of replaySteps) r.evidenceIds.forEach((id) => evIds.has(id) || fail(`${r.id}: missing evidence ${id}`));
for (const f of followUps) {
  f.evidenceIds.forEach((id) => evIds.has(id) || fail(`${f.id}: missing evidence ${id}`));
  f.signalUpdates?.forEach((u) => { if (!sigIds.has(u.signalId)) fail(`${f.id}: missing signal ${u.signalId}`); if (u.stat) checkMetric(f.id, u.stat); });
}
for (const c of investigations) {
  const n = signals.filter((s) => s.caseId === c.id).length;
  if (n < 4 || n > 6) fail(`${c.id}: expected 4–6 signals, found ${n}`);
  if (hypotheses.filter((h) => h.caseId === c.id).length !== 2) fail(`${c.id}: expected 2 hypotheses`);
  if (!replaySteps.some((r) => r.caseId === c.id)) fail(`${c.id}: no replay steps`);
}
// order lifecycle sanity: cancels/executions follow their NEW
const opened = new Map<string, number>();
for (const e of [...marketEvents].sort((a, b) => a.timestamp.localeCompare(b.timestamp))) {
  if (!e.orderId) continue;
  if (e.kind === "NEW") opened.set(e.orderId, 1);
  else if (!opened.has(e.orderId)) fail(`${e.id}: ${e.kind} before NEW for ${e.orderId}`);
}

if (errors.length) {
  console.error(`✗ ${errors.length} fixture error(s):\n  ` + errors.join("\n  "));
  process.exit(1);
}
console.log(`✓ fixtures valid — ${investigations.length} cases, ${signals.length} signals, ${evidence.length} evidence items, ${marketEvents.length} market events`);
