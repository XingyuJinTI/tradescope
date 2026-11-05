"use client";

import { useMemo } from "react";
import { useDemo } from "./demo-state";
import { caseEvidence, caseFollowUps, caseHypotheses, caseReplay, caseSignals, getCase } from "./selectors";
import type { Recommendation } from "./types";

/** Case data with demo state applied: follow-up revisions, revealed evidence, analyst overrides. */
export function useCaseView(caseId: string) {
  const { followUpsRun, statusFor, overrideFor } = useDemo();
  return useMemo(() => {
    const inv = getCase(caseId);
    if (!inv) return null;
    const fqs = caseFollowUps(caseId);
    const ran = fqs.filter((f) => followUpsRun.includes(f.id));
    const revision = [...ran].reverse().find((f) => f.revised);
    const updates = new Map(ran.flatMap((f) => f.signalUpdates ?? []).map((u) => [u.signalId, u]));
    const signals = caseSignals(caseId).map((s) => {
      const u = updates.get(s.id);
      return u ? { ...s, direction: u.direction, stat: u.stat ?? s.stat, revised: true } : { ...s, revised: false };
    });
    const evidence = caseEvidence(caseId).filter((e) => !e.revealedBy || followUpsRun.includes(e.revealedBy));
    const aiRecommendation: Recommendation = revision?.revised?.recommendation ?? inv.recommendation;
    return {
      inv,
      aiRecommendation,
      rationale: revision?.revised?.rationale ?? inv.rationale,
      revisedBy: revision?.id,
      override: overrideFor(caseId),
      status: statusFor(caseId),
      signals,
      evidence,
      newEvidenceIds: new Set(evidence.filter((e) => e.revealedBy).map((e) => e.id)),
      hypotheses: caseHypotheses(caseId),
      replay: caseReplay(caseId),
      followUps: fqs,
      followUpsRun: ran.map((f) => f.id),
    };
  }, [caseId, followUpsRun, statusFor, overrideFor]);
}

export type CaseView = NonNullable<ReturnType<typeof useCaseView>>;
