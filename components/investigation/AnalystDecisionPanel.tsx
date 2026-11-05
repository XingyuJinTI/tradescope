"use client";

import clsx from "clsx";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, CircleCheck, Gavel, History, Loader2, MessageSquarePlus, RefreshCw, RotateCcw, Search, StickyNote, X } from "lucide-react";
import { useDemo } from "@/lib/demo-state";
import type { CaseView } from "@/lib/use-case";
import type { Recommendation } from "@/lib/types";
import { Button, fmtDateTime, Modal, Pill, REC_LABEL, REC_SHORT, Section, StatusPill } from "@/components/shared/ui";

type Toast = { msg: string; id: number } | null;

export function useToast() {
  const [toast, setToast] = useState<Toast>(null);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);
  return { toast, show: (msg: string) => setToast({ msg, id: Date.now() }) };
}

export function DecisionBar({ v, onToast, onGotoEvidence, onRevised }: {
  v: CaseView; onToast: (m: string) => void; onGotoEvidence: (id: string) => void;
  /** Called when a follow-up that revised the recommendation is closed. */
  onRevised: (followUpId: string) => void;
}) {
  const { record, runFollowUp } = useDemo();
  const [modal, setModal] = useState<null | "override" | "followup" | "note">(null);
  const caseId = v.inv.id;
  const effective = v.override ?? v.aiRecommendation;

  return (
    <>
      <div data-tour="decision" className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 shadow-[0_-4px_16px_rgba(15,23,42,0.06)] backdrop-blur"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5">
          <div className="hidden min-w-0 items-center gap-2 text-sm sm:flex">
            <Gavel size={16} className="shrink-0 text-slate-500" />
            <span className="hidden text-slate-500 sm:inline">Analyst decision</span>
            <StatusPill s={v.status} />
            <span className="hidden truncate text-slate-700 md:inline">Current: <b>{REC_SHORT[effective]}</b></span>
          </div>
          <div className="ml-auto flex flex-wrap gap-1.5 sm:gap-2">
            <Button variant="primary" onClick={() => { record({ caseId, action: "ACCEPT" }); onToast(`Accepted: ${REC_LABEL[v.aiRecommendation]}`); }}>
              <Check size={15} /> Accept<span className="hidden sm:inline"> recommendation</span>
            </Button>
            <Button onClick={() => setModal("override")}>Override</Button>
            <Button onClick={() => setModal("followup")}><MessageSquarePlus size={15} /> <span className="sm:hidden">Follow-up</span><span className="hidden sm:inline">Request follow-up</span></Button>
            <Button variant="ghost" onClick={() => setModal("note")}><StickyNote size={15} /> <span className="hidden sm:inline">Add note</span></Button>
          </div>
        </div>
      </div>

      <OverrideModal open={modal === "override"} current={v.aiRecommendation} onClose={() => setModal(null)}
        onSubmit={(to, reason) => { record({ caseId, action: "OVERRIDE", overrideTo: to, reason }); setModal(null); onToast(`Overridden to: ${REC_LABEL[to]}`); }} />
      <NoteModal open={modal === "note"} onClose={() => setModal(null)}
        onSubmit={(text) => { record({ caseId, action: "NOTE", reason: text }); setModal(null); onToast("Note added to audit log"); }} />
      <FollowUpModal open={modal === "followup"} v={v}
        onClose={(revisedId, evidenceId) => {
          setModal(null);
          if (revisedId) onRevised(revisedId);
          else if (evidenceId) onGotoEvidence(evidenceId);
        }}
        onComplete={(id, q) => {
          runFollowUp(id, caseId, q);
          if (!v.followUps.find((f) => f.id === id)?.revised) onToast("Follow-up recorded");
        }} />
    </>
  );
}

function OverrideModal({ open, current, onClose, onSubmit }: { open: boolean; current: Recommendation; onClose: () => void; onSubmit: (to: Recommendation, reason: string) => void }) {
  const options = (Object.keys(REC_LABEL) as Recommendation[]).filter((r) => r !== current);
  const [picked, setTo] = useState<Recommendation>(options[0]);
  const to = options.includes(picked) ? picked : options[0];
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const valid = reason.trim().length >= 10;
  return (
    <Modal open={open} onClose={onClose} title="Override recommendation">
      <p className="text-sm text-slate-600">The AI recommends <b>{REC_LABEL[current]}</b>. Choose your disposition and record why.</p>
      <fieldset className="mt-3 space-y-2">
        <legend className="sr-only">New disposition</legend>
        {options.map((r) => (
          <label key={r} className={clsx("flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm ring-1", to === r ? "bg-slate-50 ring-slate-900" : "ring-slate-200")}>
            <input type="radio" name="override" checked={to === r} onChange={() => setTo(r)} /> {REC_LABEL[r]}
          </label>
        ))}
      </fieldset>
      <label className="mt-3 block text-sm font-medium text-slate-800">Reason <span className="text-rose-600">*</span>
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} onBlur={() => setTouched(true)} rows={3} placeholder="e.g. Desk confirmed a documented hedging programme for this account."
          className="mt-1 w-full rounded-md border-0 p-2 text-sm ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-sky-600" />
      </label>
      {touched && !valid && <p className="mt-1 text-xs text-rose-600">An override reason of at least 10 characters is required.</p>}
      <div className="mt-4 flex justify-end gap-2">
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" disabled={!valid} onClick={() => { onSubmit(to, reason.trim()); setReason(""); setTouched(false); }}>Record override</Button>
      </div>
      <p className="mt-3 text-[11px] text-slate-400">Demo action — stored in this browser only, not saved to a server.</p>
    </Modal>
  );
}

function NoteModal({ open, onClose, onSubmit }: { open: boolean; onClose: () => void; onSubmit: (t: string) => void }) {
  const [text, setText] = useState("");
  return (
    <Modal open={open} onClose={onClose} title="Add note">
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} aria-label="Note" placeholder="Observations for the case file…"
        className="w-full rounded-md border-0 p-2 text-sm ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-sky-600" />
      <div className="mt-4 flex justify-end gap-2">
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" disabled={!text.trim()} onClick={() => { onSubmit(text.trim()); setText(""); }}>Add note</Button>
      </div>
    </Modal>
  );
}

function FollowUpModal({ open, v, onClose, onComplete }: {
  open: boolean; v: CaseView;
  /** revisedId: a follow-up in this session revised the recommendation; evidenceId: user clicked an evidence link. */
  onClose: (revisedId?: string, evidenceId?: string) => void;
  onComplete: (id: string, q: string) => void;
}) {
  const [pick, setPick] = useState<string | null>(null);
  const [phase, setPhase] = useState<"choose" | "running" | "done">("choose");
  const [revisedId, setRevisedId] = useState<string | null>(null);
  const fq = v.followUps.find((f) => f.id === pick);
  const close = (evidenceId?: string) => {
    const r = revisedId ?? undefined;
    setPhase("choose"); setPick(null); setRevisedId(null);
    onClose(r, evidenceId);
  };
  const completeRef = useRef(onComplete);
  useEffect(() => { completeRef.current = onComplete; }, [onComplete]);

  useEffect(() => {
    if (phase !== "running" || !fq) return;
    const t = setTimeout(() => {
      setPhase("done");
      if (fq.revised) setRevisedId(fq.id);
      completeRef.current(fq.id, fq.question);
    }, 1600);
    return () => clearTimeout(t);
  }, [phase, fq]);

  return (
    <Modal open={open} onClose={() => close()} title="Request follow-up" wide>
      {phase === "choose" && (
        <>
          <p className="text-sm text-slate-600">Ask the investigation agent a targeted question. Suggested questions are generated from the current gaps in this case.</p>
          <ul className="mt-3 space-y-2">
            {v.followUps.map((f) => (
              <li key={f.id}>
                <label className={clsx("flex cursor-pointer items-start gap-2 rounded-md px-3 py-2.5 text-sm ring-1", pick === f.id ? "bg-slate-50 ring-slate-900" : "ring-slate-200 hover:bg-slate-50")}>
                  <input type="radio" name="fq" className="mt-1" checked={pick === f.id} onChange={() => setPick(f.id)} />
                  <span className="flex-1"><span className="font-medium text-slate-900">{f.question}</span><span className="block text-xs text-slate-500">Routed to {f.agent}</span></span>
                  {v.followUpsRun.includes(f.id) && <Pill className="bg-slate-100 text-slate-600 ring-slate-200">Asked</Pill>}
                </label>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex justify-end gap-2">
            <Button onClick={() => close()}>Cancel</Button>
            <Button variant="primary" disabled={!pick} onClick={() => setPhase("running")}><Search size={15} /> Run follow-up</Button>
          </div>
          <p className="mt-3 text-[11px] text-slate-400">Demo: follow-up responses are pre-recorded; no model is called.</p>
        </>
      )}
      {phase === "running" && fq && (
        <div className="flex items-center gap-3 py-8 text-sm text-slate-700">
          <Loader2 className="animate-spin text-sky-600" size={20} />
          <div><div className="font-medium">{fq.agent} is investigating…</div><div className="text-xs text-slate-500">Recorded response</div></div>
        </div>
      )}
      {phase === "done" && fq && (
        <div className="animate-in">
          <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{fq.question}</div>
          <p className="mt-2 text-sm leading-relaxed text-slate-800">{fq.answer}</p>
          {!!fq.evidenceIds.length && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {fq.evidenceIds.map((id) => (
                <button key={id} onClick={() => close(id)} className="rounded bg-slate-100 px-2 py-1 font-mono text-xs text-slate-700 hover:bg-slate-200">{id} →</button>
              ))}
            </div>
          )}
          {fq.revised ? (
            <div className="mt-4 rounded-lg bg-sky-50 p-3 ring-1 ring-sky-200">
              <div className="text-xs font-semibold uppercase tracking-wide text-sky-800">Revised assessment</div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm font-medium text-slate-900">
                <span className="text-slate-500 line-through">{REC_SHORT[v.inv.recommendation]}</span><ArrowRight size={14} /> {REC_LABEL[fq.revised.recommendation]}
              </div>
              <p className="mt-1 text-sm text-slate-700">{fq.revised.rationale}</p>
            </div>
          ) : (
            <div className="mt-4 inline-flex items-center gap-1.5 text-sm text-slate-600"><CircleCheck size={15} className="text-emerald-600" /> Assessment unchanged</div>
          )}
          <div className="mt-4 flex justify-end gap-2">
            <Button onClick={() => { setPhase("choose"); setPick(null); }}>Ask another</Button>
            <Button variant="primary" onClick={() => close()}>Done</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

const ACTION_LABEL = { ACCEPT: "Accepted recommendation", OVERRIDE: "Override", FOLLOW_UP: "Follow-up requested", NOTE: "Note", RESET: "Reset" } as const;

export function AuditLog({ v, onToast }: { v: CaseView; onToast: (m: string) => void }) {
  const { decisions, resetCase } = useDemo();
  const rows = decisions.filter((d) => d.caseId === v.inv.id).reverse();
  return (
    <Section title="Audit log" subtitle="Local to this browser — demo actions are not saved to a server and imply no regulatory filing."
      right={<Button variant="ghost" className="text-xs" disabled={!rows.length} onClick={() => { resetCase(v.inv.id); onToast("Case reset"); }}><RotateCcw size={13} /> Reset case</Button>}>
      {rows.length ? (
        <ol className="space-y-2">
          {rows.map((d, i) => (
            <li key={d.at + i} className="flex gap-3 text-sm">
              <History size={15} className="mt-0.5 shrink-0 text-slate-400" />
              <div>
                <span className="font-medium text-slate-900">{ACTION_LABEL[d.action]}</span>
                {d.overrideTo && <span className="text-slate-700"> → {REC_LABEL[d.overrideTo]}</span>}
                <span className="ml-2 text-xs text-slate-500">{fmtDateTime(d.at)} · Demo analyst</span>
                {d.reason && <p className="text-slate-600">{d.reason}</p>}
              </div>
            </li>
          ))}
        </ol>
      ) : <p className="text-sm text-slate-500">No analyst actions yet. Use the decision bar below.</p>}
    </Section>
  );
}

/** Shown after a follow-up revises the recommendation; sits just above the decision bar. */
export function RevisionPrompt({ to, onDismiss }: { to: Recommendation; onDismiss: () => void }) {
  return (
    <div role="status" className="animate-in fixed inset-x-4 z-[45] mx-auto flex max-w-xl items-start gap-2 rounded-lg bg-sky-50 px-3.5 py-2.5 text-sm text-sky-900 shadow-lg ring-1 ring-sky-200"
      style={{ bottom: "calc(4.25rem + env(safe-area-inset-bottom, 0px))" }}>
      <RefreshCw size={15} className="mt-0.5 shrink-0" />
      <p className="flex-1">Recommendation revised to <b>{REC_LABEL[to]}</b>. Accept it or override with a reason below.</p>
      <button aria-label="Dismiss" onClick={onDismiss} className="rounded p-0.5 text-sky-700 hover:bg-sky-100"><X size={15} /></button>
    </div>
  );
}

export function ToastView({ toast }: { toast: Toast }) {
  if (!toast) return null;
  return (
    <div key={toast.id} role="status" className="animate-in fixed bottom-20 right-4 z-[55] max-w-sm rounded-lg bg-slate-900 px-4 py-3 text-sm text-white shadow-xl">
      <div className="font-medium">{toast.msg}</div>
      <div className="text-xs text-slate-400">Demo action — not saved to a server</div>
    </div>
  );
}
