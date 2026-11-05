"use client";

import clsx from "clsx";
import { useState } from "react";
import { ChartLine, Link2, ScanSearch, TriangleAlert } from "lucide-react";
import type { Evidence, Signal } from "@/lib/types";
import { metricText } from "@/lib/selectors";
import { Button, DIR_DOT, Pill } from "@/components/shared/ui";

export function EvidenceCard({ e, selected, isNew, signals, related, hasChart, onViewChart, onInspect, onGoto }: {
  e: Evidence; selected: boolean; isNew: boolean; signals: Signal[]; related: Evidence[]; hasChart: boolean;
  onViewChart: () => void; onInspect: () => void; onGoto: (id: string) => void;
}) {
  const [showRelated, setShowRelated] = useState(false);
  const shown = e.eventIds.slice(0, 5);
  return (
    <article id={`card-${e.id}`} data-tour={`evidence-${e.id}`}
      className={clsx("scroll-mt-24 rounded-lg border bg-white p-3.5 transition", selected ? "border-sky-500 ring-1 ring-sky-500" : "border-slate-200", isNew && "animate-in")}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-[11px] text-slate-500">{e.id}</span>
        {isNew && <Pill className="bg-sky-50 text-sky-800 ring-sky-200">New from follow-up</Pill>}
        <span className="ml-auto text-[11px] text-slate-500">{e.sourceAgent}</span>
      </div>
      <h3 className="mt-1 text-sm font-semibold text-slate-900">{e.title}</h3>
      <p className="mt-1 text-[13px] leading-relaxed text-slate-700">{e.observation}</p>

      {!!e.metrics?.length && (
        <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {e.metrics.map((m) => (
            <div key={m.label} className="rounded-md bg-slate-50 px-2.5 py-1.5" title={`Computed by ${m.fn}() over ${m.eventIds.length} record(s)`}>
              <dt className="text-[11px] leading-tight text-slate-500">{m.label}</dt>
              <dd className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900">{metricText(m)}</dd>
            </div>
          ))}
        </dl>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-1">
        <span className="mr-1 text-[11px] text-slate-500">Source events</span>
        {shown.map((id) => <code key={id} className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700">{id}</code>)}
        {e.eventIds.length > shown.length && <span className="text-[11px] text-slate-500">+{e.eventIds.length - shown.length} more</span>}
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-1">
        <span className="mr-1 text-[11px] text-slate-500">Signals</span>
        {signals.map((s) => (
          <span key={s.id} className="inline-flex items-center gap-1 rounded bg-white px-1.5 py-0.5 text-[11px] text-slate-700 ring-1 ring-inset ring-slate-200">
            <span className={clsx("h-1.5 w-1.5 rounded-full", DIR_DOT[s.direction])} />{s.name}
          </span>
        ))}
      </div>

      {!!e.limitations?.length && (
        <ul className="mt-2.5 space-y-1 rounded-md bg-amber-50/70 px-2.5 py-2 text-[12px] text-amber-900">
          {e.limitations.map((l) => <li key={l} className="flex gap-1.5"><TriangleAlert size={13} className="mt-0.5 shrink-0" />{l}</li>)}
        </ul>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {hasChart && <Button onClick={onViewChart} className="text-xs"><ChartLine size={14} />View on chart</Button>}
        <Button onClick={onInspect} className="text-xs"><ScanSearch size={14} />Inspect raw events</Button>
        <Button onClick={() => setShowRelated((x) => !x)} aria-expanded={showRelated} className="text-xs" disabled={!related.length}>
          <Link2 size={14} />Related evidence{related.length ? ` (${related.length})` : ""}
        </Button>
      </div>
      {showRelated && (
        <ul className="mt-2 divide-y divide-slate-100 rounded-md ring-1 ring-slate-200">
          {related.map((r) => (
            <li key={r.id}>
              <button onClick={() => onGoto(r.id)} className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs hover:bg-slate-50">
                <span className="font-mono text-slate-500">{r.id}</span><span className="text-slate-800">{r.title}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
