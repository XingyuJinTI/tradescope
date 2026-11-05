"use client";

import clsx from "clsx";
import { FileText } from "lucide-react";
import type { CaseView } from "@/lib/use-case";
import { metricText } from "@/lib/selectors";
import { DirPill, MethodPill, Pill, Section } from "@/components/shared/ui";

const ORDER = { SUPPORTING: 0, INCONCLUSIVE: 1, MITIGATING: 2 } as const;

export function SignalScorecard({ v, selected, onSelect }: { v: CaseView; selected: string | null; onSelect: (id: string | null) => void }) {
  const sigs = [...v.signals].sort((a, b) => ORDER[a.direction] - ORDER[b.direction]);
  return (
    <Section data-tour="signals" title="Signal assessment" subtitle="Select a signal to filter the evidence and highlight its events on the chart."
      right={selected && <button className="text-xs font-medium text-sky-700 hover:underline" onClick={() => onSelect(null)}>Clear selection</button>}>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {sigs.map((s) => {
          const on = selected === s.id;
          return (
            <button key={s.id} onClick={() => onSelect(on ? null : s.id)} aria-pressed={on}
              className={clsx("group flex flex-col rounded-lg border p-3 text-left transition hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-sky-600",
                on ? "border-sky-500 bg-sky-50/50 ring-1 ring-sky-500" : "border-slate-200 bg-white",
                selected && !on && "opacity-60")}>
              <div className="flex flex-wrap items-center gap-1.5">
                <DirPill d={s.direction} />
                <MethodPill m={s.method} />
                {s.revised && <Pill className="bg-sky-50 text-sky-800 ring-sky-200">Updated</Pill>}
              </div>
              <div className="mt-2 text-sm font-semibold leading-snug text-slate-900">{s.name}</div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">{s.summary}</p>
              <div className="mt-auto flex items-end justify-between gap-2 pt-3">
                {s.stat ? (
                  <div>
                    <div className="text-[11px] text-slate-500">{s.stat.label}</div>
                    <div className="text-base font-semibold tabular-nums text-slate-900">{metricText(s.stat)}</div>
                  </div>
                ) : <div className="text-[11px] italic text-slate-400">Qualitative assessment</div>}
                <div className="text-right text-[11px] text-slate-500">
                  <div className="inline-flex items-center gap-1"><FileText size={11} />{s.evidenceIds.filter((id) => v.evidence.some((e) => e.id === id)).length} evidence</div>
                  <div>{s.sourceAgent.replace(" Agent", "")}</div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </Section>
  );
}
