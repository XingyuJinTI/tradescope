"use client";

import clsx from "clsx";
import { ArrowRight, Clock, Network, RefreshCw, UserCheck } from "lucide-react";
import type { CaseView } from "@/lib/use-case";
import { DIR_DOT, fmtDateTime, Pill, REC_BAR, REC_LABEL, SeverityPill, StatusPill } from "@/components/shared/ui";

export const agentStats = (v: CaseView) => ({
  specialists: new Set(v.replay.filter((s) => s.agent !== "Investigation Agent").map((s) => s.agent)).size,
  rounds: Math.max(1, ...v.replay.map((s) => s.round)),
});

export function RecommendationBanner({ v, onShowAgents }: { v: CaseView; onShowAgents: () => void }) {
  const { specialists, rounds } = agentStats(v);
  const { inv } = v;
  const counts = (["SUPPORTING", "MITIGATING", "INCONCLUSIVE"] as const).map((d) => [d, v.signals.filter((s) => s.direction === d).length] as const);
  return (
    <div data-tour="recommendation" className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-slate-100 px-5 py-3">
        <span className="font-mono text-xs text-slate-500">{inv.id}</span>
        <span className="text-xs text-slate-400">·</span>
        <span className="text-xs font-medium text-slate-600">{inv.scenario}</span>
        <SeverityPill s={inv.severity} />
        <StatusPill s={v.status} />
        <span className="ml-auto inline-flex items-center gap-1 text-xs text-slate-500"><Clock size={12} /> Alert {fmtDateTime(inv.alertTime)}</span>
      </div>
      <div className="grid grid-cols-1 gap-5 px-5 py-4 lg:grid-cols-[1fr_auto]">
        <div className="min-w-0">
          <h1 className="text-lg font-semibold tracking-tight text-slate-900 sm:text-xl">{inv.title}</h1>
          <div className="mt-0.5 text-sm text-slate-600">
            <span className="font-semibold text-slate-800">{inv.instrument}</span> {inv.instrumentName} · Trader <span className="font-mono text-xs">{inv.traderId}</span> · {inv.alertType}
          </div>

          <div className="mt-4 flex gap-3">
            <div className={clsx("w-1.5 shrink-0 rounded-full", REC_BAR[v.aiRecommendation])} />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Overall recommendation</span>
                {v.revisedBy && <Pill className="bg-sky-50 text-sky-800 ring-sky-200"><RefreshCw size={11} /> Revised after follow-up</Pill>}
              </div>
              <div className="mt-0.5 text-lg font-semibold text-slate-900">{REC_LABEL[v.aiRecommendation]}</div>
              <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-slate-700">{v.rationale}</p>
              {v.override && (
                <div className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-violet-50 px-2 py-1 text-xs font-medium text-violet-800 ring-1 ring-inset ring-violet-200">
                  <UserCheck size={13} /> Analyst override: {REC_LABEL[v.override]}
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="flex min-w-0 flex-row flex-wrap gap-2 lg:flex-col lg:justify-center">
          {counts.map(([d, n]) => (
            <div key={d} className="flex min-w-[100px] flex-1 items-center gap-2 rounded-lg lg:flex-none bg-slate-50 px-3 py-2">
              <span className={clsx("h-2.5 w-2.5 rounded-full", DIR_DOT[d])} />
              <span className="text-xl font-semibold tabular-nums">{n}</span>
              <span className="text-xs leading-tight text-slate-600">{d === "SUPPORTING" ? "supporting concern" : d === "MITIGATING" ? "mitigating" : "inconclusive"}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-slate-100 bg-slate-50/60 px-5 py-2">
        <button onClick={onShowAgents} className="group inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-800 ring-1 ring-inset ring-indigo-200 hover:bg-indigo-100">
          <Network size={13} /> Investigated by {specialists} specialist agents in {rounds} round{rounds > 1 ? "s" : ""}
          <span className="inline-flex items-center gap-0.5 font-semibold">See how <ArrowRight size={12} className="transition group-hover:translate-x-0.5" /></span>
        </button>
        <span className="text-[11px] text-slate-500">A recommendation is a risk assessment, not a finding of wrongdoing. All figures are computed from synthetic events.</span>
      </div>
    </div>
  );
}
