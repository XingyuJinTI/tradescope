"use client";

import Link from "next/link";
import clsx from "clsx";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, Filter } from "lucide-react";
import { useCaseView } from "@/lib/use-case";
import { caseContextEvents, caseMarketEvents, crossedExecutionIds, getRecord } from "@/lib/selectors";
import { TOUR_EVENT, type TourAction } from "@/components/shared/GuidedTour";
import { Section } from "@/components/shared/ui";
import { agentStats, RecommendationBanner } from "./RecommendationBanner";
import { SignalScorecard } from "./SignalScorecard";
import { EvidenceCard } from "./EvidenceCard";
import { EvidenceDrawer, RecordTable, type DrawerTarget } from "./EvidenceDrawer";
import { MarketTimeline } from "./MarketTimeline";
import { HypothesisComparison } from "./HypothesisComparison";
import { AgentReplay } from "./AgentReplay";
import { AuditLog, DecisionBar, RevisionPrompt, ToastView, useToast } from "./AnalystDecisionPanel";
import { useDemo } from "@/lib/demo-state";

const isOrderEvent = (id: string) => {
  const r = getRecord(id);
  return r?.type === "market" && r.record.kind !== "SNAPSHOT";
};
/** Chart focus: the trader's order events if any; otherwise everything plottable (snapshots, news). */
const focusFor = (ids: string[]) => {
  const orders = ids.filter(isOrderEvent);
  return orders.length ? orders : ids.filter((id) => ["market", "context"].includes(getRecord(id)?.type ?? ""));
};
const plottable = (ids: string[]) => ids.some((id) => ["market", "context"].includes(getRecord(id)?.type ?? ""));
const scrollTo = (id: string) => setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "center" }), 60);

export function Workspace({ caseId }: { caseId: string }) {
  const v = useCaseView(caseId);
  const [tab, setTab] = useState<"investigation" | "replay">("investigation");
  const [signal, setSignal] = useState<string | null>(null);
  const [selectedEv, setSelectedEv] = useState<string | null>(null);
  const [chartFocus, setChartFocus] = useState<string[]>([]);
  const [drawer, setDrawer] = useState<DrawerTarget>(null);
  const [showAllEvents, setShowAllEvents] = useState(false);
  const { toast, show } = useToast();
  const { decisions } = useDemo();
  const caseDecisionCount = decisions.filter((d) => d.caseId === caseId).length;
  // prompt stays until the analyst's next action on this case (accept, override, note, reset)
  const [revisionPrompt, setRevisionPrompt] = useState<{ fqId: string; atCount: number } | null>(null);

  const hasChart = useMemo(() => caseMarketEvents(caseId).filter((e) => e.kind === "SNAPSHOT").length >= 10, [caseId]);
  const traderEvents = useMemo(() => caseMarketEvents(caseId).filter((e) => e.kind !== "SNAPSHOT"), [caseId]);

  const selectSignal = useCallback((id: string | null) => {
    setSignal(id);
    setSelectedEv(null);
    if (!id || !v) return setChartFocus([]);
    const s = v.signals.find((x) => x.id === id);
    setChartFocus(focusFor(v.evidence.filter((e) => s?.evidenceIds.includes(e.id)).flatMap((e) => e.eventIds)));
  }, [v]);

  const viewOnChart = useCallback((evId: string) => {
    const e = v?.evidence.find((x) => x.id === evId);
    if (!e) return;
    setSelectedEv(evId);
    setChartFocus(focusFor(e.eventIds));
    scrollTo("timeline");
  }, [v]);

  const gotoEvidence = useCallback((evId: string) => {
    setTab("investigation");
    setDrawer(null);
    setSignal((s) => (s && v?.signals.find((x) => x.id === s)?.evidenceIds.includes(evId) ? s : null));
    setSelectedEv(evId);
    const e = v?.evidence.find((x) => x.id === evId);
    if (e) setChartFocus(focusFor(e.eventIds));
    scrollTo(`card-${evId}`);
  }, [v]);

  // guided-tour hooks
  useEffect(() => {
    const h = (ev: Event) => {
      const a = (ev as CustomEvent<TourAction>).detail;
      if (a.type === "selectSignal") { setTab("investigation"); selectSignal(a.id); }
      else if (a.type === "viewOnChart") { setTab("investigation"); viewOnChart(a.id); }
      else if (a.type === "tab") setTab(a.tab);
      else if (a.type === "clear") { setTab("investigation"); selectSignal(null); }
    };
    window.addEventListener(TOUR_EVENT, h);
    return () => window.removeEventListener(TOUR_EVENT, h);
  }, [selectSignal, viewOnChart]);

  if (!v) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-lg font-semibold">Case not found</h1>
        <p className="mt-2 text-sm text-slate-600">There is no investigation with ID <code>{caseId}</code> in this demo.</p>
        <Link href="/" className="mt-4 inline-block text-sm font-medium text-sky-700 hover:underline">← Back to inbox</Link>
      </div>
    );
  }

  const activeSignal = v.signals.find((s) => s.id === signal);
  const visibleEvidence = activeSignal ? v.evidence.filter((e) => activeSignal.evidenceIds.includes(e.id)) : v.evidence;
  const focusSet = new Set(chartFocus);
  const focusedTrader = traderEvents.filter((e) => focusSet.has(e.id)).map((e) => e.id);
  // no order events in focus → list whatever is plotted instead (news/filings first, then book snapshots)
  const focusedOther = focusedTrader.length ? [] : [
    ...chartFocus.filter((id) => getRecord(id)?.type === "context"),
    ...caseMarketEvents(caseId).filter((e) => focusSet.has(e.id)).map((e) => e.id),
  ];
  const listIds = showAllEvents || !chartFocus.length ? traderEvents.map((e) => e.id) : focusedTrader.length ? focusedTrader : focusedOther;

  return (
    <div className="mx-auto max-w-[1440px] space-y-4 px-4 py-5">
      <Link href="/" className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-slate-900"><ArrowLeft size={15} /> Investigation inbox</Link>

      <RecommendationBanner v={v} onShowAgents={() => { setTab("replay"); scrollTo("workspace-tabs"); }} />

      <div id="workspace-tabs" role="tablist" aria-label="Workspace view" className="flex flex-wrap items-end gap-1 border-b border-slate-200">
        {([["investigation", "Evidence"], ["replay", "Agent activity"]] as const).map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={clsx("-mb-px border-b-2 px-3 py-2 text-sm font-medium", tab === k ? "border-slate-900 text-slate-900" : "border-transparent text-slate-500 hover:text-slate-800")}>
            {label}
            {k === "replay" && (
              <span className="ml-1.5 rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200">
                {agentStats(v).specialists} agents · {agentStats(v).rounds} round{agentStats(v).rounds > 1 ? "s" : ""}
              </span>
            )}
          </button>
        ))}
        <span className="ml-auto hidden pb-2 text-xs text-slate-500 sm:inline">Pre-assembled by investigation agents for analyst review</span>
      </div>

      {tab === "replay" ? (
        <AgentReplay steps={v.replay} onGotoEvidence={gotoEvidence} />
      ) : (
        <>
          <SignalScorecard v={v} selected={signal} onSelect={selectSignal} />

          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
            <div className="min-w-0 space-y-3 lg:col-span-5" id="evidence">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900">Evidence <span className="font-normal text-slate-500">({visibleEvidence.length}{activeSignal ? ` of ${v.evidence.length}` : ""})</span></h2>
                {activeSignal && (
                  <button onClick={() => selectSignal(null)} className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-800 ring-1 ring-inset ring-sky-200 hover:bg-sky-100">
                    <Filter size={12} /> {activeSignal.name} · Clear
                  </button>
                )}
              </div>
              {visibleEvidence.map((e) => (
                <EvidenceCard key={e.id} e={e} selected={selectedEv === e.id} isNew={v.newEvidenceIds.has(e.id)} hasChart={hasChart && plottable(e.eventIds)}
                  signals={v.signals.filter((s) => e.signalIds.includes(s.id))}
                  related={v.evidence.filter((x) => x.id !== e.id && x.signalIds.some((sid) => e.signalIds.includes(sid)))}
                  onViewChart={() => viewOnChart(e.id)} onInspect={() => setDrawer({ kind: "evidence", id: e.id })} onGoto={gotoEvidence} />
              ))}
            </div>

            <div className="min-w-0 space-y-4 lg:sticky lg:top-16 lg:col-span-7" id="timeline">
              <Section data-tour="chart" title={hasChart ? "Market timeline" : "Event timeline"}
                subtitle={hasChart ? "Mid price, displayed book depth and the trader's orders. Click a marker to inspect the raw event." : "Lighter case: event list only."}
                right={chartFocus.length > 0 && <button className="text-xs font-medium text-sky-700 hover:underline" onClick={() => { setChartFocus([]); setSelectedEv(null); }}>Show full window</button>}>
                {hasChart && (
                  <>
                    <MarketTimeline caseId={caseId} focusIds={chartFocus} onRecordClick={(id) => setDrawer({ kind: "record", id })} />
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500">
                      <span><span className="text-sky-600">●</span> Buy</span><span><span className="text-rose-600">●</span> Sell</span>
                      <span>△ placed · ✕ cancelled · ◆ executed</span>{crossedExecutionIds(caseId).size > 0 && <span><span className="text-violet-600">◆</span> cross between the two accounts</span>}
                      {caseContextEvents(caseId).length > 0 && <span><span className="text-amber-500">┆</span> news / announcement</span>}
                    </div>
                  </>
                )}
                <div className={clsx(hasChart && "mt-4")}>
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{chartFocus.length && !showAllEvents ? `Highlighted events (${listIds.length})` : `All trader events (${traderEvents.length})`}</span>
                    {chartFocus.length > 0 && <button className="font-medium text-sky-700 hover:underline" onClick={() => setShowAllEvents((x) => !x)}>{showAllEvents ? "Highlighted only" : "Show all"}</button>}
                  </div>
                  <div className="max-h-64 overflow-auto">
                    <RecordTable ids={listIds.slice(0, 200)} onRowClick={(id) => setDrawer({ kind: "record", id })} />
                    {listIds.length > 200 && <p className="mt-1 text-[11px] text-slate-500">First 200 of {listIds.length} shown. Select evidence to narrow.</p>}
                  </div>
                </div>
              </Section>
            </div>
          </div>

          <HypothesisComparison v={v} onGoto={gotoEvidence} />
          <AuditLog v={v} onToast={show} />
        </>
      )}

      {revisionPrompt && revisionPrompt.atCount === caseDecisionCount && v.revisedBy === revisionPrompt.fqId && (
        <RevisionPrompt to={v.aiRecommendation} onDismiss={() => setRevisionPrompt(null)} />
      )}
      <DecisionBar v={v} onToast={show} onGotoEvidence={gotoEvidence}
        onRevised={(fqId) => {
          const revealed = v.evidence.find((e) => e.revealedBy === fqId);
          if (revealed) gotoEvidence(revealed.id);
          else setTab("investigation");
          setRevisionPrompt({ fqId, atCount: caseDecisionCount });
        }} />
      <EvidenceDrawer target={drawer} onClose={() => setDrawer(null)} onSelectEvidence={gotoEvidence} onOpenRecord={(id) => setDrawer({ kind: "record", id })} />
      <ToastView toast={toast} />
    </div>
  );
}
