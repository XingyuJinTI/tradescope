"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { useDemo } from "@/lib/demo-state";
import { Button } from "./ui";

export type TourAction =
  | { type: "selectSignal"; id: string }
  | { type: "viewOnChart"; id: string }
  | { type: "tab"; tab: "investigation" | "replay" }
  | { type: "clear" };

type Step = { route: string; target: string; title: string; body: string; action?: TourAction };

const STEPS: Step[] = [
  { route: "/", target: "inbox", title: "The analyst's queue", body: "Every alert arrives already investigated: an overall recommendation and the balance of supporting vs mitigating signals. Two of six are recommended to close — false positives cleared with evidence." },
  { route: "/investigations/INV-001/", target: "recommendation", title: "Recommendation first", body: "The recommendation and why, in plain English. A risk assessment, not a finding of wrongdoing — and no made-up probability.", action: { type: "clear" } },
  { route: "/investigations/INV-001/", target: "evidence-EV-001-01", title: "Signals backed by evidence cards", body: "Each signal is labelled Rule-based or AI assessment and links to evidence cards. Every metric on a card is computed from the referenced order events.", action: { type: "selectSignal", id: "S1-2" } },
  { route: "/investigations/INV-001/", target: "chart", title: "Back to the tape", body: "View on chart zooms to the exact orders, fill and cancellations behind the evidence. Click any marker to open the raw event.", action: { type: "viewOnChart", id: "EV-001-01" } },
  { route: "/investigations/INV-001/", target: "replay-panel", title: "How the agents got here", body: "A recorded replay of the specialist agents — including the supervisor sending a second round of work when the first wasn't conclusive.", action: { type: "tab", tab: "replay" } },
  { route: "/investigations/INV-001/", target: "decision", title: "The analyst stays in control", body: "Competing explanations stay open, and the analyst decides: accept, override with a required reason, or request a follow-up. Try INV-004's follow-up to watch the recommendation revise.", action: { type: "tab", tab: "investigation" } },
];

export const TOUR_EVENT = "tradescope-tour";

export function GuidedTour() {
  const { tourStep, setTourStep } = useDemo();
  const pathname = usePathname();
  const router = useRouter();
  const step = tourStep == null ? null : STEPS[tourStep];

  useEffect(() => {
    if (!step) return;
    const norm = (p: string) => p.replace(/\/?$/, "/");
    if (norm(pathname) !== norm(step.route)) {
      router.push(step.route);
      return;
    }
    let el: Element | null = null;
    const timer = setTimeout(() => {
      if (step.action) window.dispatchEvent(new CustomEvent<TourAction>(TOUR_EVENT, { detail: step.action }));
      setTimeout(() => {
        el = document.querySelector(`[data-tour="${step.target}"]`);
        el?.classList.add("tour-target");
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 180);
    }, 250);
    return () => {
      clearTimeout(timer);
      document.querySelectorAll(".tour-target").forEach((n) => n.classList.remove("tour-target"));
    };
  }, [step, pathname, router]);

  if (!step || tourStep == null) return null;
  const last = tourStep === STEPS.length - 1;
  return (
    <div role="dialog" aria-label="Guided demo" className="fixed bottom-20 left-4 right-4 z-[60] max-w-sm rounded-xl bg-[#0b1b33] p-4 text-white shadow-2xl ring-1 ring-white/10 sm:right-auto">
      <div className="flex items-center justify-between text-xs text-sky-300">
        <span>Guided demo · {tourStep + 1} of {STEPS.length}</span>
        <button aria-label="Exit guided demo" onClick={() => setTourStep(null)} className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"><X size={16} /></button>
      </div>
      <h3 className="mt-1 font-semibold">{step.title}</h3>
      <p className="mt-1 text-sm leading-relaxed text-slate-300">{step.body}</p>
      <div className="mt-3 flex items-center justify-between">
        <Button variant="onDark" disabled={tourStep === 0} onClick={() => setTourStep(tourStep - 1)}>
          <ArrowLeft size={15} /> Back
        </Button>
        <Button variant="accent" onClick={() => setTourStep(last ? null : tourStep + 1)}>
          {last ? "Finish" : "Next"} {!last && <ArrowRight size={15} />}
        </Button>
      </div>
    </div>
  );
}
