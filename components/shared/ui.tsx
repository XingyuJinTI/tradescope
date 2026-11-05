"use client";

import clsx from "clsx";
import { X } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import type { Recommendation, ReviewStatus, Severity, SignalDirection } from "@/lib/types";

export const REC_LABEL: Record<Recommendation, string> = {
  ESCALATE: "Escalate for analyst review",
  CLOSE: "Close — insufficient concern",
  FURTHER_REVIEW: "Request further investigation",
};
export const REC_SHORT: Record<Recommendation, string> = { ESCALATE: "Escalate", CLOSE: "Close", FURTHER_REVIEW: "Investigate further" };
export const REC_TONE: Record<Recommendation, string> = {
  ESCALATE: "bg-rose-50 text-rose-800 ring-rose-200",
  CLOSE: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  FURTHER_REVIEW: "bg-amber-50 text-amber-800 ring-amber-200",
};
export const REC_BAR: Record<Recommendation, string> = { ESCALATE: "bg-rose-600", CLOSE: "bg-emerald-600", FURTHER_REVIEW: "bg-amber-500" };

export const DIR_LABEL: Record<SignalDirection, string> = { SUPPORTING: "Supporting concern", MITIGATING: "Mitigating", INCONCLUSIVE: "Inconclusive" };
export const DIR_TONE: Record<SignalDirection, string> = {
  SUPPORTING: "bg-rose-50 text-rose-700 ring-rose-200",
  MITIGATING: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  INCONCLUSIVE: "bg-slate-100 text-slate-700 ring-slate-300",
};
export const DIR_DOT: Record<SignalDirection, string> = { SUPPORTING: "bg-rose-500", MITIGATING: "bg-emerald-500", INCONCLUSIVE: "bg-slate-400" };

export const STATUS_LABEL: Record<ReviewStatus, string> = {
  AWAITING_REVIEW: "Awaiting review", ACCEPTED: "Recommendation accepted", OVERRIDDEN: "Overridden", FOLLOW_UP_REQUESTED: "Follow-up requested",
};
const STATUS_TONE: Record<ReviewStatus, string> = {
  AWAITING_REVIEW: "bg-sky-50 text-sky-800 ring-sky-200",
  ACCEPTED: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  OVERRIDDEN: "bg-violet-50 text-violet-800 ring-violet-200",
  FOLLOW_UP_REQUESTED: "bg-amber-50 text-amber-800 ring-amber-200",
};
const SEV_TONE: Record<Severity, string> = {
  HIGH: "bg-rose-600 text-white ring-rose-600", MEDIUM: "bg-amber-100 text-amber-900 ring-amber-300", LOW: "bg-slate-100 text-slate-700 ring-slate-300",
};

export function Pill({ className, children, title }: { className?: string; children: ReactNode; title?: string }) {
  return <span title={title} className={clsx("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", className)}>{children}</span>;
}
export const SeverityPill = ({ s }: { s: Severity }) => <Pill className={SEV_TONE[s]}>{s[0] + s.slice(1).toLowerCase()}</Pill>;
export const StatusPill = ({ s }: { s: ReviewStatus }) => <Pill className={STATUS_TONE[s]}>{STATUS_LABEL[s]}</Pill>;
export const RecPill = ({ r }: { r: Recommendation }) => <Pill className={REC_TONE[r]}>{REC_SHORT[r]}</Pill>;
export const DirPill = ({ d }: { d: SignalDirection }) => (
  <Pill className={DIR_TONE[d]}><span className={clsx("h-1.5 w-1.5 rounded-full", DIR_DOT[d])} />{DIR_LABEL[d]}</Pill>
);
export const MethodPill = ({ m }: { m: "RULE" | "AI" }) =>
  m === "RULE" ? (
    <Pill className="bg-white text-slate-600 ring-slate-300" title="Deterministic detector computed directly from order events">Rule-based</Pill>
  ) : (
    <Pill className="bg-indigo-50 text-indigo-700 ring-indigo-200" title="Model-generated assessment; must cite evidence IDs and is validated before display">AI assessment</Pill>
  );

export function Button({ variant = "secondary", className, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger" | "accent" | "onDark" }) {
  return (
    <button
      {...p}
      className={clsx(
        "inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 disabled:cursor-not-allowed disabled:opacity-50",
        variant === "primary" && "bg-slate-900 text-white hover:bg-slate-700",
        variant === "secondary" && "bg-white text-slate-800 ring-1 ring-inset ring-slate-300 hover:bg-slate-50",
        variant === "ghost" && "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
        variant === "danger" && "bg-rose-600 text-white hover:bg-rose-500",
        variant === "accent" && "bg-sky-500 text-white hover:bg-sky-400",
        variant === "onDark" && "text-slate-300 hover:bg-white/10 hover:text-white",
        className,
      )}
    />
  );
}

export function Section({ title, subtitle, right, children, className, ...rest }: { title: string; subtitle?: ReactNode; right?: ReactNode; children: ReactNode; className?: string } & React.HTMLAttributes<HTMLElement>) {
  return (
    <section {...rest} className={clsx("rounded-xl border border-slate-200 bg-white shadow-sm", className)}>
      <header className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
        </div>
        {right}
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-4 sm:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className={clsx("max-h-[85vh] w-full overflow-auto rounded-xl bg-white shadow-xl", wide ? "max-w-2xl" : "max-w-lg")} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
          <h3 className="font-semibold text-slate-900">{title}</h3>
          <button aria-label="Close" onClick={onClose} className="rounded p-1 text-slate-500 hover:bg-slate-100"><X size={18} /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export const fmtTime = (iso: string, withDate = false) => {
  const d = new Date(iso);
  const t = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const ms = String(d.getMilliseconds()).padStart(3, "0");
  return withDate ? `${d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" })} ${t}.${ms}` : `${t}.${ms}`;
};
export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
