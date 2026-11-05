"use client";

import clsx from "clsx";
import { useEffect } from "react";
import { X } from "lucide-react";
import { evidenceForRecord, getEvidence, getRecord, ordinal, type AnyRecord } from "@/lib/selectors";
import { fmtTime } from "@/components/shared/ui";

export type DrawerTarget = { kind: "evidence"; id: string } | { kind: "record"; id: string } | null;

const KIND_TONE: Record<string, string> = { NEW: "text-slate-700", CANCEL: "text-rose-700", EXECUTE: "text-sky-700", SNAPSHOT: "text-slate-400" };

export function RecordTable({ ids, focusId, onRowClick }: { ids: string[]; focusId?: string; onRowClick?: (id: string) => void }) {
  const recs = ids.map(getRecord).filter(Boolean) as AnyRecord[];
  const market = recs.filter((r) => r.type === "market").map((r) => r.record as Extract<AnyRecord, { type: "market" }>["record"]);
  const others = recs.filter((r) => r.type !== "market");
  return (
    <div className="space-y-3">
      {!!market.length && (
        <div className="overflow-x-auto rounded-md ring-1 ring-slate-200">
          <table className="w-full min-w-[620px] text-xs">
            <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wide text-slate-500">
              <tr>{["Event", "Time", "Kind", "Side", "Price", "Qty", "Order", "Exec", "Trader", "Book (bid/ask)"].map((h) => <th key={h} className="px-2 py-1.5 font-medium">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono">
              {market.map((e) => (
                <tr key={e.id} onClick={onRowClick ? () => onRowClick(e.id) : undefined}
                  className={clsx(onRowClick && "cursor-pointer hover:bg-slate-50", focusId === e.id && "bg-sky-50")}>
                  <td className="px-2 py-1">{e.id}</td>
                  <td className="whitespace-nowrap px-2 py-1">{fmtTime(e.timestamp, true)}</td>
                  <td className={clsx("px-2 py-1 font-semibold", KIND_TONE[e.kind])}>{e.kind}</td>
                  <td className={clsx("px-2 py-1", e.side === "SELL" ? "text-rose-700" : "text-sky-700")}>{e.side ?? ""}</td>
                  <td className="px-2 py-1 text-right">{(e.price ?? e.midPrice)?.toFixed(2)}</td>
                  <td className="px-2 py-1 text-right">{e.quantity?.toLocaleString() ?? ""}</td>
                  <td className="px-2 py-1">{e.orderId ?? ""}</td>
                  <td className="px-2 py-1">{e.executionId ?? ""}</td>
                  <td className="px-2 py-1">{e.traderId}</td>
                  <td className="px-2 py-1">{e.kind === "SNAPSHOT" ? `${e.bidDepth?.toLocaleString()} / ${e.askDepth?.toLocaleString()}` : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {others.map((r) => (
        <div key={r.record.id} className={clsx("rounded-md p-3 text-sm ring-1 ring-slate-200", focusId === r.record.id && "bg-sky-50")}>
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-wide text-slate-500">
            <code className="normal-case">{r.record.id}</code>
            <span>{r.type === "context" ? `${r.record.kind} · ${r.record.sourceTier}` : r.type === "relationship" ? "Relationship" : "Peer benchmark"}</span>
          </div>
          {r.type === "context" && <><div className="mt-1 font-medium text-slate-900">{r.record.headline}</div><div className="text-xs text-slate-500">{fmtTime(r.record.timestamp, true)} · {r.record.public ? "Public" : "Non-public"}</div></>}
          {r.type === "relationship" && <div className="mt-1 text-slate-800"><b>{r.record.from}</b> → <span className="font-mono text-xs">{r.record.type}</span> → <b>{r.record.to}</b><div className="text-xs text-slate-500">Confidence {r.record.confidence.toFixed(2)} · source {r.record.source}</div></div>}
          {r.type === "peer" && (
            <div className="mt-1 text-slate-800">
              <div className="font-medium">{r.record.metric}</div>
              <div className="text-xs text-slate-600">Subject {fmtPeer(r.record.subjectValue, r.record.unit)} · peer median {fmtPeer(r.record.peerMedian, r.record.unit)} · {ordinal(r.record.subjectPercentile)} percentile</div>
              <div className="text-xs text-slate-500">{r.record.peerGroup} · {fmtTime(r.record.window.start, true)} → {fmtTime(r.record.window.end, true)}</div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
const fmtPeer = (v: number, u: string) => (u === "pct" ? `${Math.round(v * 100)}%` : u === "ms" ? `${(v / 1000).toFixed(1)} s` : v.toLocaleString());

export function EvidenceDrawer({ target, onClose, onSelectEvidence, onOpenRecord }: {
  target: DrawerTarget; onClose: () => void; onSelectEvidence: (id: string) => void; onOpenRecord: (id: string) => void;
}) {
  useEffect(() => {
    if (!target) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [target, onClose]);
  if (!target) return null;
  const ev = target.kind === "evidence" ? getEvidence(target.id) : undefined;
  const rec = target.kind === "record" ? getRecord(target.id) : undefined;
  const referencedBy = target.kind === "record" ? evidenceForRecord(target.id) : [];
  const ids = ev ? ev.eventIds.filter((id) => !(getRecord(id)?.type === "market" && (getRecord(id)!.record as { kind: string }).kind === "SNAPSHOT")).concat(ev.eventIds.filter((id) => (getRecord(id)?.record as { kind?: string })?.kind === "SNAPSHOT").slice(0, 40)) : [target.id];

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Raw event detail">
      <div className="absolute inset-0 bg-slate-900/30" onClick={onClose} />
      <aside className="absolute inset-y-0 right-0 flex w-full max-w-2xl flex-col bg-white shadow-2xl" style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}>
        <header className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-3">
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{ev ? "Raw events for evidence" : "Raw event"}</div>
            <h3 className="font-semibold text-slate-900">{ev ? <><span className="font-mono text-sm text-slate-500">{ev.id}</span> {ev.title}</> : <span className="font-mono">{target.id}</span>}</h3>
          </div>
          <button aria-label="Close" onClick={onClose} className="rounded p-1 text-slate-500 hover:bg-slate-100"><X size={18} /></button>
        </header>
        <div className="flex-1 space-y-4 overflow-auto p-5">
          {!ev && !rec && <p className="text-sm text-slate-500">Record not found.</p>}
          <RecordTable ids={ids} focusId={rec ? target.id : undefined} onRowClick={ev ? onOpenRecord : undefined} />
          {ev && ev.eventIds.length > ids.length && <p className="text-xs text-slate-500">Showing {ids.length} of {ev.eventIds.length} records (book snapshots truncated).</p>}
          {target.kind === "record" && (
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Referenced by evidence</h4>
              {referencedBy.length ? (
                <ul className="space-y-1.5">
                  {referencedBy.map((e) => (
                    <li key={e.id}><button onClick={() => onSelectEvidence(e.id)} className="w-full rounded-md px-3 py-2 text-left text-sm ring-1 ring-slate-200 hover:bg-slate-50">
                      <span className="font-mono text-xs text-slate-500">{e.id}</span> <span className="font-medium text-slate-900">{e.title}</span>
                    </button></li>
                  ))}
                </ul>
              ) : <p className="text-sm text-slate-500">Not cited by any evidence card — shown for context.</p>}
            </div>
          )}
          <p className="text-[11px] text-slate-400">Synthetic exchange events. IDs are internal references, not external citations.</p>
        </div>
      </aside>
    </div>
  );
}
