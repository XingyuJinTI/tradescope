"use client";

import clsx from "clsx";
import { CircleHelp, Scale } from "lucide-react";
import type { CaseView } from "@/lib/use-case";
import { REC_LABEL, Section } from "@/components/shared/ui";

export function HypothesisComparison({ v, onGoto }: { v: CaseView; onGoto: (id: string) => void }) {
  const visible = new Set(v.evidence.map((e) => e.id));
  const chips = (ids: string[], tone: string) => {
    const shown = ids.filter((id) => visible.has(id));
    return shown.length ? (
      <div className="flex flex-wrap gap-1">
        {shown.map((id) => (
          <button key={id} onClick={() => onGoto(id)} title={v.evidence.find((e) => e.id === id)?.title}
            className={clsx("rounded px-1.5 py-0.5 font-mono text-[11px] ring-1 ring-inset hover:underline", tone)}>{id}</button>
        ))}
      </div>
    ) : <span className="text-xs text-slate-400">None</span>;
  };
  return (
    <Section data-tour="hypotheses" title="Competing hypotheses" subtitle="Both explanations are kept open. Observed behaviour is distinguished from intent.">
      <div className="grid gap-3 md:grid-cols-2">
        {v.hypotheses.map((h) => (
          <div key={h.id} className={clsx("rounded-lg border p-3.5", h.kind === "CONCERN" ? "border-rose-200 bg-rose-50/30" : "border-emerald-200 bg-emerald-50/30")}>
            <div className={clsx("text-[11px] font-semibold uppercase tracking-wider", h.kind === "CONCERN" ? "text-rose-700" : "text-emerald-700")}>
              {h.kind === "CONCERN" ? "Concern explanation" : "Benign explanation"}
            </div>
            <p className="mt-1 text-sm font-medium leading-snug text-slate-900">{h.statement}</p>
            <div className="mt-3 space-y-2 text-xs">
              <div><div className="mb-1 text-slate-500">Supported by</div>{chips(h.supportingEvidenceIds, "bg-white text-slate-700 ring-slate-300")}</div>
              <div><div className="mb-1 text-slate-500">Contradicted by</div>{chips(h.contradictingEvidenceIds, "bg-white text-slate-700 ring-slate-300")}</div>
              {!!h.gaps.length && (
                <div>
                  <div className="mb-1 text-slate-500">Gaps</div>
                  <ul className="space-y-0.5">{h.gaps.map((g) => <li key={g} className="flex gap-1.5 text-slate-700"><CircleHelp size={13} className="mt-0.5 shrink-0 text-slate-400" />{g}</li>)}</ul>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 flex gap-2 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
        <Scale size={16} className="mt-0.5 shrink-0 text-slate-500" />
        <div><span className="font-semibold text-slate-900">Why {REC_LABEL[v.aiRecommendation].toLowerCase()}: </span>{v.rationale}</div>
      </div>
    </Section>
  );
}
