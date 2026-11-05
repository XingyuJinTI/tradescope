import type { MetricFn } from "./calculations";

export type Recommendation = "ESCALATE" | "CLOSE" | "FURTHER_REVIEW";
export type SignalDirection = "SUPPORTING" | "MITIGATING" | "INCONCLUSIVE";
export type ReviewStatus = "AWAITING_REVIEW" | "ACCEPTED" | "OVERRIDDEN" | "FOLLOW_UP_REQUESTED";
export type Side = "BUY" | "SELL";
export type Severity = "HIGH" | "MEDIUM" | "LOW";

export type MarketEvent = {
  id: string;
  caseId: string;
  timestamp: string; // local ISO, no zone — synthetic exchange time
  instrument: string;
  traderId: string;
  orderId?: string;
  executionId?: string;
  kind: "NEW" | "MODIFY" | "CANCEL" | "EXECUTE" | "SNAPSHOT";
  side?: Side;
  price?: number;
  quantity?: number;
  bidDepth?: number;
  askDepth?: number;
  midPrice?: number;
  lastPrice?: number;
};

export type ContextEvent = {
  id: string;
  caseId: string;
  timestamp: string;
  kind: "NEWS" | "ANNOUNCEMENT" | "FILING";
  headline: string;
  public: boolean;
  sourceTier: "OFFICIAL" | "TIER1" | "SOCIAL";
};

export type Relationship = {
  id: string;
  caseId: string;
  from: string;
  to: string;
  type: string;
  confidence: number;
  source: string;
};

export type PeerBenchmark = {
  id: string;
  caseId: string;
  metric: string;
  subjectValue: number;
  peerMedian: number;
  subjectPercentile: number;
  peerGroup: string;
  window: { start: string; end: string };
  unit: "pct" | "ms" | "qty" | "num";
};

export type MetricFormat = "pct" | "ms" | "qty" | "num" | "bps" | "x" | "hrs" | "usd" | "conf" | "pctile";

/** Metrics are never stored as numbers — the UI computes them from events at render time. */
export type MetricSpec = {
  label: string;
  fn: MetricFn;
  eventIds: string[];
  format: MetricFormat;
};

export type Evidence = {
  id: string;
  caseId: string;
  title: string;
  observation: string;
  eventIds: string[];
  signalIds: string[];
  sourceAgent: AgentName;
  metrics?: MetricSpec[];
  limitations?: string[];
  /** Only revealed after this follow-up question has been run. */
  revealedBy?: string;
};

export type Signal = {
  id: string;
  caseId: string;
  name: string;
  direction: SignalDirection;
  summary: string;
  method: "RULE" | "AI";
  evidenceIds: string[];
  sourceAgent: AgentName;
  stat?: MetricSpec;
};

export type Hypothesis = {
  id: string;
  caseId: string;
  kind: "CONCERN" | "BENIGN";
  statement: string;
  supportingEvidenceIds: string[];
  contradictingEvidenceIds: string[];
  gaps: string[];
};

export type AgentName =
  | "Investigation Agent"
  | "Trading Behaviour Agent"
  | "Market Context Agent"
  | "Entity Intelligence Agent"
  | "Evidence Review Agent";

export type ReplayStep = {
  id: string;
  caseId: string;
  order: number;
  round: number;
  agent: AgentName;
  task: string;
  tools: string[];
  finding: string;
  evidenceIds: string[];
  illustrativeMs: number;
  next?: string;
};

export type FollowUpQuestion = {
  id: string;
  caseId: string;
  question: string;
  agent: AgentName;
  answer: string;
  evidenceIds: string[];
  revised?: { recommendation: Recommendation; rationale: string };
};

export type AnalystDecision = {
  caseId: string;
  action: "ACCEPT" | "OVERRIDE" | "FOLLOW_UP" | "NOTE" | "RESET";
  reason?: string;
  overrideTo?: Recommendation;
  at: string;
};

export type Investigation = {
  id: string;
  title: string;
  scenario: string;
  instrument: string;
  instrumentName: string;
  traderId: string;
  alertType: string;
  alertTime: string;
  updatedAt: string;
  severity: Severity;
  recommendation: Recommendation;
  rationale: string;
  fidelity: "FULL" | "LIGHT";
};
