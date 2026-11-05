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
  { route: "/", target: "inbox", title: "The analyst's queue", body: "Every surveillance alert arrives with an overall recommendation and a count of supporting vs mitigating signals, so analysts can triage in seconds." },
  { route: "/investigations/INV-001/", target: "recommendation", title: "Recommendation first", body: "Open a case and the first thing you see is the recommendation and why — in plain English, with the balance of signals. No made-up probability.", action: { type: "clear" } },
  { route: "/investigations/INV-001/", target: "signals", title: "Signals from specialist analyses", body: "Each signal is labelled Rule-based (a deterministic detector) or AI assessment (a model synthesis that must cite evidence). Here we select the opposite-side execution signal.", action: { type: "selectSignal", id: "S1-2" } },
  { route: "/investigations/INV-001/", target: "evidence-EV-001-01", title: "Evidence, not assertions", body: "Every metric on a card is computed live from the referenced order events. Event IDs are visible and inspectable.", action: { type: "selectSignal", id: "S1-2" } },
  { route: "/investigations/INV-001/", target: "chart", title: "Back to the tape", body: "View on chart zooms to the exact orders, fill and cancellations behind the evidence. Click any marker to open the raw event.", action: { type: "viewOnChart", id: "EV-001-01" } },
  { route: "/investigations/INV-001/", target: "hypotheses", title: "Competing explanations", body: "The benign explanation is kept on the table with its own evidence. Observed behaviour is separated from intent." },
  { route: "/investigations/INV-001/", target: "replay-panel", title: "How the agents got here", body: "An illustrative replay of the specialist agents — including the supervisor sending a second round of work when the first wasn't conclusive.", action: { type: "tab", tab: "replay" } },
  { route: "/investigations/INV-001/", target: "decision", title: "The analyst stays in control", body: "Accept, override with a required reason, or request a follow-up. Every action lands in an audit log. That's the product: recommendation → signal → evidence → event → decision.", action: { type: "tab", tab: "investigation" } },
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
