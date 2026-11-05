"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { AnalystDecision, Recommendation, ReviewStatus } from "./types";

type DemoState = {
  decisions: AnalystDecision[];
  followUpsRun: string[]; // FollowUpQuestion ids
  tourStep: number | null;
};

const KEY = "tradescope-demo-v1";
const initial: DemoState = { decisions: [], followUpsRun: [], tourStep: null };

type Ctx = DemoState & {
  record: (d: Omit<AnalystDecision, "at">) => void;
  runFollowUp: (id: string, caseId: string, question: string) => void;
  resetCase: (caseId: string) => void;
  resetAll: () => void;
  setTourStep: (n: number | null) => void;
  statusFor: (caseId: string) => ReviewStatus;
  overrideFor: (caseId: string) => Recommendation | undefined;
  hydrated: boolean;
};

const DemoCtx = createContext<Ctx | null>(null);

export function DemoStateProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DemoState>(initial);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from localStorage
      if (raw) setState({ ...initial, ...JSON.parse(raw) });
    } catch {}
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {}
  }, [state, hydrated]);

  const record = useCallback((d: Omit<AnalystDecision, "at">) => {
    setState((s) => ({ ...s, decisions: [...s.decisions, { ...d, at: new Date().toISOString() }] }));
  }, []);

  const runFollowUp = useCallback((id: string, caseId: string, question: string) => {
    setState((s) => ({
      ...s,
      followUpsRun: s.followUpsRun.includes(id) ? s.followUpsRun : [...s.followUpsRun, id],
      decisions: [...s.decisions, { caseId, action: "FOLLOW_UP", reason: question, at: new Date().toISOString() }],
    }));
  }, []);

  const resetCase = useCallback((caseId: string) => {
    setState((s) => ({
      ...s,
      decisions: s.decisions.filter((d) => d.caseId !== caseId),
      followUpsRun: s.followUpsRun.filter((id) => !id.startsWith(`FQ-${caseId.slice(4)}-`)),
    }));
  }, []);

  const resetAll = useCallback(() => setState({ ...initial }), []);
  const setTourStep = useCallback((n: number | null) => setState((s) => ({ ...s, tourStep: n })), []);

  const value = useMemo<Ctx>(() => {
    const forCase = (caseId: string) => state.decisions.filter((d) => d.caseId === caseId && d.action !== "NOTE");
    return {
      ...state, record, runFollowUp, resetCase, resetAll, setTourStep, hydrated,
      statusFor: (caseId) => {
        const last = forCase(caseId).at(-1);
        if (!last) return "AWAITING_REVIEW";
        return last.action === "ACCEPT" ? "ACCEPTED" : last.action === "OVERRIDE" ? "OVERRIDDEN" : "FOLLOW_UP_REQUESTED";
      },
      overrideFor: (caseId) => {
        const last = forCase(caseId).at(-1);
        return last?.action === "OVERRIDE" ? last.overrideTo : undefined;
      },
    };
  }, [state, record, runFollowUp, resetCase, resetAll, setTourStep, hydrated]);

  return <DemoCtx.Provider value={value}>{children}</DemoCtx.Provider>;
}

export function useDemo() {
  const c = useContext(DemoCtx);
  if (!c) throw new Error("useDemo outside provider");
  return c;
}
