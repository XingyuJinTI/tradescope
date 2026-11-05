"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronRight, Search } from "lucide-react";
import { useDemo } from "@/lib/demo-state";
import { caseFollowUps, caseSignals, investigations, simulatedInvestigationMs } from "@/lib/selectors";
import type { Investigation, Recommendation, ReviewStatus, Severity } from "@/lib/types";
import { Button, fmtDateTime, RecPill, REC_SHORT, SeverityPill, StatusPill } from "@/components/shared/ui";

type SortKey = "id" | "severity" | "recommendation" | "updatedAt" | "instrument";
const SEV_RANK: Record<Severity, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };
const REC_RANK: Record<Recommendation, number> = { ESCALATE: 0, FURTHER_REVIEW: 1, CLOSE: 2 };

export function Inbox() {
  const router = useRouter();
  const { followUpsRun, statusFor } = useDemo();
  const [q, setQ] = useState("");
  const [sev, setSev] = useState<"" | Severity>("");
  const [type, setType] = useState("");
  const [rec, setRec] = useState<"" | Recommendation>("");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "severity", dir: 1 });

  const rows = useMemo(() => investigations.map((c) => {
    const revised = caseFollowUps(c.id).filter((f) => followUpsRun.includes(f.id) && f.revised).at(-1)?.revised?.recommendation;
    const sigs = caseSignals(c.id);
    return {
      c, rec: revised ?? c.recommendation, revised: !!revised, status: statusFor(c.id) as ReviewStatus,
      counts: { s: sigs.filter((x) => x.direction === "SUPPORTING").length, m: sigs.filter((x) => x.direction === "MITIGATING").length, i: sigs.filter((x) => x.direction === "INCONCLUSIVE").length },
    };
  }), [followUpsRun, statusFor]);

  const alertTypes = [...new Set(investigations.map((c) => c.alertType))];
  const filtered = rows
    .filter(({ c, rec: r }) => {
      const hay = `${c.id} ${c.title} ${c.instrument} ${c.instrumentName} ${c.traderId} ${c.alertType}`.toLowerCase();
      return (!q || hay.includes(q.toLowerCase())) && (!sev || c.severity === sev) && (!type || c.alertType === type) && (!rec || r === rec);
    })
    .sort((a, b) => {
      const k = sort.key;
      const v = (x: typeof a) => k === "severity" ? SEV_RANK[x.c.severity] : k === "recommendation" ? REC_RANK[x.rec] : k === "updatedAt" ? -new Date(x.c.updatedAt).getTime() : x.c[k as keyof Investigation] as string;
      const av = v(a), bv = v(b);
      return (av < bv ? -1 : av > bv ? 1 : a.c.id.localeCompare(b.c.id)) * sort.dir;
    });

  const times = investigations.map((c) => simulatedInvestigationMs(c.id)).sort((a, b) => a - b);
  const medianMs = (times[2] + times[3]) / 2;
  const kpis = [
    { label: "Open investigations", value: rows.filter((r) => r.status !== "ACCEPTED" && r.status !== "OVERRIDDEN").length, hint: "Not yet dispositioned" },
    { label: "Awaiting review", value: rows.filter((r) => r.status === "AWAITING_REVIEW").length, hint: "No analyst action yet" },
    { label: "Escalations recommended", value: rows.filter((r) => r.rec === "ESCALATE").length, hint: "By the investigation agent" },
    { label: "Median investigation time", value: `${(medianMs / 1000).toFixed(1)} s`, hint: "Simulated replay timing" },
  ];
  const filtersActive = q || sev || type || rec;
  const reset = () => { setQ(""); setSev(""); setType(""); setRec(""); setSort({ key: "severity", dir: 1 }); };

  const th = (children: React.ReactNode, k?: SortKey) => (
    <th key={String(children)} scope="col" className="px-3 py-2.5 text-left text-xs font-medium uppercase tracking-wide text-slate-500"
      aria-sort={k && sort.key === k ? (sort.dir === 1 ? "ascending" : "descending") : undefined}>
      {k ? (
        <button className="inline-flex items-center gap-1 hover:text-slate-900" onClick={() => setSort((s) => ({ key: k, dir: s.key === k ? (s.dir === 1 ? -1 : 1) : 1 }))}>
          {children}
          {sort.key === k ? (sort.dir === 1 ? <ArrowUp size={12} /> : <ArrowDown size={12} />) : <ArrowUpDown size={12} className="opacity-40" />}
        </button>
      ) : children}
    </th>
  );

  const sel = "rounded-md border-0 bg-white py-1.5 pl-2.5 pr-8 text-sm text-slate-800 ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-sky-600";

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Investigation inbox</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Each alert is investigated by specialist analyses and arrives with an overall recommendation, the signals behind it, and inspectable evidence. Analysts make the decision.
          </p>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
            <div className="text-xs font-medium text-slate-500">{k.label}</div>
            <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{k.value}</div>
            <div className="text-[11px] text-slate-400">{k.hint}</div>
          </div>
        ))}
      </div>

      <div data-tour="inbox" className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-3">
          <label className="relative min-w-[200px] flex-1">
            <span className="sr-only">Search cases</span>
            <Search size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search case, instrument, trader…"
              className="w-full rounded-md border-0 py-1.5 pl-8 pr-3 text-sm ring-1 ring-inset ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-sky-600" />
          </label>
          <select aria-label="Severity" value={sev} onChange={(e) => setSev(e.target.value as Severity | "")} className={sel}>
            <option value="">All severities</option><option value="HIGH">High</option><option value="MEDIUM">Medium</option><option value="LOW">Low</option>
          </select>
          <select aria-label="Alert type" value={type} onChange={(e) => setType(e.target.value)} className={sel}>
            <option value="">All alert types</option>{alertTypes.map((t) => <option key={t}>{t}</option>)}
          </select>
          <select aria-label="Recommendation" value={rec} onChange={(e) => setRec(e.target.value as Recommendation | "")} className={sel}>
            <option value="">All recommendations</option>{(Object.keys(REC_SHORT) as Recommendation[]).map((r) => <option key={r} value={r}>{REC_SHORT[r]}</option>)}
          </select>
          <Button variant="ghost" onClick={reset} disabled={!filtersActive && sort.key === "severity" && sort.dir === 1}>Reset</Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-sm">
            <thead className="bg-slate-50/70">
              <tr>
                {th("Case", "id")}{th("Instrument", "instrument")}{th("Alert type")}{th("Trader")}{th("Severity", "severity")}
                {th("AI recommendation", "recommendation")}{th("Signals")}{th("Review status")}{th("Updated", "updatedAt")}<th className="w-8" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map(({ c, rec: r, revised, status, counts }) => (
                <tr key={c.id} tabIndex={0} role="link" aria-label={`Open ${c.id}`}
                  onClick={() => router.push(`/investigations/${c.id}/`)}
                  onKeyDown={(e) => e.key === "Enter" && router.push(`/investigations/${c.id}/`)}
                  className="cursor-pointer hover:bg-sky-50/50 focus:bg-sky-50 focus:outline-none">
                  <td className="px-3 py-3">
                    <div className="font-mono text-xs text-slate-500">{c.id}</div>
                    <div className="font-medium text-slate-900">{c.title}</div>
                  </td>
                  <td className="px-3 py-3"><div className="font-semibold">{c.instrument}</div><div className="text-xs text-slate-500">{c.instrumentName}</div></td>
                  <td className="px-3 py-3 text-slate-700">{c.alertType}</td>
                  <td className="px-3 py-3 font-mono text-xs text-slate-700">{c.traderId}</td>
                  <td className="px-3 py-3"><SeverityPill s={c.severity} /></td>
                  <td className="px-3 py-3"><RecPill r={r} />{revised && <div className="mt-1 text-[11px] text-slate-500">Revised after follow-up</div>}</td>
                  <td className="px-3 py-3">
                    <div className="flex gap-2 text-xs tabular-nums" aria-label={`${counts.s} supporting, ${counts.m} mitigating, ${counts.i} inconclusive`}>
                      <span className="inline-flex items-center gap-1 text-rose-700"><span className="h-2 w-2 rounded-full bg-rose-500" />{counts.s}</span>
                      <span className="inline-flex items-center gap-1 text-emerald-700"><span className="h-2 w-2 rounded-full bg-emerald-500" />{counts.m}</span>
                      <span className="inline-flex items-center gap-1 text-slate-600"><span className="h-2 w-2 rounded-full bg-slate-400" />{counts.i}</span>
                    </div>
                  </td>
                  <td className="px-3 py-3"><StatusPill s={status} /></td>
                  <td className="px-3 py-3 whitespace-nowrap text-xs text-slate-500">{fmtDateTime(c.updatedAt)}</td>
                  <td className="px-2 text-slate-400"><ChevronRight size={16} /></td>
                </tr>
              ))}
              {!filtered.length && (
                <tr><td colSpan={10} className="px-3 py-10 text-center text-sm text-slate-500">No cases match these filters. <button className="font-medium text-sky-700 underline" onClick={reset}>Reset filters</button></td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap gap-4 border-t border-slate-100 px-3 py-2 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-rose-500" />Supporting concern</span>
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" />Mitigating</span>
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-slate-400" />Inconclusive</span>
          <span className="ml-auto">Showing {filtered.length} of {rows.length} cases</span>
        </div>
      </div>
    </div>
  );
}
