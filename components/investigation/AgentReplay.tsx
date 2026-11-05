"use client";

import clsx from "clsx";
import { Fragment, useEffect, useState } from "react";
import { Activity, ArrowRight, Bot, Building2, CornerDownRight, FileCheck2, Info, Network, Pause, Play, RotateCcw, SkipForward, StepForward } from "lucide-react";
import type { AgentName, ReplayStep } from "@/lib/types";
import { Button, Section } from "@/components/shared/ui";

const AGENTS: { name: AgentName; role: string; icon: typeof Bot; tone: string }[] = [
  { name: "Investigation Agent", role: "Supervisor: scopes, delegates, synthesizes", icon: Network, tone: "bg-slate-900 text-white" },
  { name: "Trading Behaviour Agent", role: "Order lifetimes, cancels, fills, patterns", icon: Activity, tone: "bg-sky-100 text-sky-800" },
  { name: "Market Context Agent", role: "Liquidity, volatility, peers, news", icon: Building2, tone: "bg-amber-100 text-amber-800" },
  { name: "Entity Intelligence Agent", role: "Account and entity relationships", icon: Bot, tone: "bg-violet-100 text-violet-800" },
  { name: "Evidence Review Agent", role: "ID checks, recomputation, contradictions", icon: FileCheck2, tone: "bg-emerald-100 text-emerald-800" },
];
const toneOf = (a: AgentName) => AGENTS.find((x) => x.name === a)!;

export function AgentReplay({ steps, onGotoEvidence }: { steps: ReplayStep[]; onGotoEvidence: (id: string) => void }) {
  const [shown, setShown] = useState(0);
  const [playRequested, setPlaying] = useState(false);
  const done = shown >= steps.length;
  const playing = playRequested && !done;

  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => setShown((n) => n + 1), Math.max(700, (steps[shown]?.illustrativeMs ?? 800) * 0.45));
    return () => clearTimeout(t);
  }, [playing, shown, steps]);

  const current = steps[shown - 1];
  const elapsed = steps.slice(0, shown).reduce((a, s) => a + s.illustrativeMs, 0);
  const rounds = Math.max(...steps.map((s) => s.round));

  return (
    <div data-tour="replay-panel" className="space-y-4">
      <div className="flex items-start gap-2 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-inset ring-amber-200">
        <Info size={16} className="mt-0.5 shrink-0" />
        <div><b>Illustrative investigation replay — no agents are running live.</b> Steps are pre-recorded summaries of what each specialist was asked and found. Findings cite evidence IDs; no chain-of-thought is shown.</div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {AGENTS.map((a) => {
          const used = steps.some((s) => s.agent === a.name);
          const active = current?.agent === a.name && !done;
          const ran = steps.slice(0, shown).some((s) => s.agent === a.name);
          return (
            <div key={a.name} className={clsx("rounded-lg border bg-white p-3 transition", active ? "border-sky-500 ring-1 ring-sky-500" : "border-slate-200", !used && "opacity-50")}>
              <div className="flex items-center gap-2">
                <span className={clsx("grid h-7 w-7 place-items-center rounded-md", a.tone)}><a.icon size={15} /></span>
                <span className="text-xs font-semibold leading-tight text-slate-900">{a.name}</span>
              </div>
              <div className="mt-1.5 text-[11px] leading-snug text-slate-500">{a.role}</div>
              <div className="mt-1.5 text-[11px] font-medium">
                {!used ? <span className="text-slate-400">Not engaged for this case</span> : active ? <span className="text-sky-700">Working…</span> : ran ? <span className="text-emerald-700">Reported</span> : <span className="text-slate-400">Waiting</span>}
              </div>
            </div>
          );
        })}
      </div>

      <Section title="Investigation timeline" subtitle={`${steps.length} steps · ${rounds} delegation round${rounds > 1 ? "s" : ""} · ${(elapsed / 1000).toFixed(1)} s illustrative elapsed`}
        right={
          <div className="flex flex-wrap gap-1.5">
            <Button variant="primary" className="text-xs" onClick={() => { if (done) setShown(0); setPlaying((p) => !p); }}>
              {playing ? <><Pause size={14} /> Pause</> : <><Play size={14} /> {shown === 0 ? "Start" : done ? "Replay" : "Resume"}</>}
            </Button>
            <Button className="text-xs" disabled={done} onClick={() => { setPlaying(false); setShown((n) => n + 1); }}><StepForward size={14} /> Step</Button>
            <Button className="text-xs" disabled={shown === 0} onClick={() => { setPlaying(false); setShown(0); }}><RotateCcw size={14} /> Reset</Button>
            <Button className="text-xs" disabled={done} onClick={() => { setPlaying(false); setShown(steps.length); }}><SkipForward size={14} /> Skip to result</Button>
          </div>
        }>
        {shown === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">Press <b>Start</b> to replay how the supervisor agent delegated this investigation.</p>
        ) : (
          <ol className="relative space-y-3 before:absolute before:bottom-2 before:left-[15px] before:top-2 before:w-px before:bg-slate-200">
            {steps.slice(0, shown).map((s, i) => {
              const a = toneOf(s.agent);
              const newRound = i > 0 && s.round !== steps[i - 1].round;
              return (
                <Fragment key={s.id}>
                  {newRound && (
                    <li className="relative ml-10 rounded-md bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-800 ring-1 ring-inset ring-sky-200">
                      Round {s.round} · Follow-up delegation — the supervisor asked for more work before concluding
                    </li>
                  )}
                  <li className="animate-in relative flex gap-3">
                    <span className={clsx("z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full ring-4 ring-white", a.tone)}><a.icon size={15} /></span>
                    <div className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white p-3">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs">
                        <span className="font-semibold text-slate-900">{s.agent}</span>
                        <span className="text-slate-400">Step {s.order} · Round {s.round}</span>
                        <span className="ml-auto tabular-nums text-slate-400">{(s.illustrativeMs / 1000).toFixed(1)} s illustrative</span>
                      </div>
                      <div className="mt-1 text-sm text-slate-700"><span className="text-slate-500">Task: </span>{s.task}</div>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {s.tools.map((t) => <code key={t} className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">{t}()</code>)}
                      </div>
                      <p className="mt-2 text-sm font-medium leading-relaxed text-slate-900">{s.finding}</p>
                      {!!s.evidenceIds.length && (
                        <div className="mt-2 flex flex-wrap items-center gap-1">
                          <span className="text-[11px] text-slate-500">Evidence</span>
                          {s.evidenceIds.map((id) => (
                            <button key={id} onClick={() => onGotoEvidence(id)} className="rounded px-1.5 py-0.5 font-mono text-[11px] text-sky-700 ring-1 ring-inset ring-sky-200 hover:bg-sky-50">{id}</button>
                          ))}
                        </div>
                      )}
                      {s.next && <div className="mt-2 flex items-center gap-1 text-xs text-slate-500"><CornerDownRight size={13} /> {s.next}</div>}
                    </div>
                  </li>
                </Fragment>
              );
            })}
          </ol>
        )}
        {done && (
          <div className="mt-4 flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-3 text-sm text-white">
            <ArrowRight size={16} /> Result handed to the analyst. The recommendation is advisory — the decision bar below is where the case is dispositioned.
          </div>
        )}
      </Section>
    </div>
  );
}
