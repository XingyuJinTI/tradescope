# TradeScope — surveillance investigation workbench (concept demo)

From a surveillance alert to an explainable, evidence-backed analyst decision.
**100% synthetic data. Frontend-only. No backend, API keys or live LLM calls.**
Not affiliated with any exchange or bank.

## Run locally

```bash
npm install
npm run dev          # http://localhost:3000
```

## Quality gates

```bash
npm run validate     # every evidence/signal/event reference resolves; every metric computes
npm run typecheck
npm run lint
npm run build        # static site → out/
npx serve out        # preview the exact production build
```

## Deploy & share a link

There is no server. `npm run build` emits plain HTML/JS to `out/`; any static host works.

**Vercel (recommended)**

```bash
npx vercel login               # once
npx vercel deploy --prod       # from this folder; accept the defaults
```

Then in the Vercel dashboard → Project → Settings → **Deployment Protection**: make sure the
production URL is **not** behind Vercel Authentication, or the recipient will hit a login wall.
Open the URL in an incognito window to confirm, including a direct case link
(`/investigations/INV-001/`).

**Fallback:** drag the `out/` folder onto https://app.netlify.com/drop.

## How it's built

| Concern | Where |
|---|---|
| Seeded synthetic order flow (INV-001/003/004 full; others light) | `data/market-events.ts` |
| News, relationships, peer benchmarks | `data/context.ts` |
| Hand-authored cases, signals, evidence, hypotheses, replay, follow-ups | `data/cases.ts` |
| Metric functions — every number in the UI is computed from events | `lib/calculations.ts` |
| Demo state (decisions, follow-ups, tour) in `localStorage` | `lib/demo-state.tsx` |
| Fixture integrity check | `scripts/validate-fixtures.ts` |

Signals are labelled **Rule-based** (deterministic detector) or **AI assessment** (model
synthesis that must cite evidence). Agent activity is a clearly labelled pre-recorded replay.

## 2-minute walkthrough

1. Inbox → click **Try the guided demo** (or open INV-001).
2. Recommendation + signal balance → select *Fills only on the opposite side*.
3. Evidence card → **View on chart** → click a marker to inspect the raw event.
4. Competing hypotheses → why sector news doesn't explain it.
5. **Agent activity** tab → Start → note the round-2 delegation.
6. INV-004 → **Request follow-up** → "Can the shared-address link…" → recommendation revises to Escalate.
7. Contrast INV-003: high cancel rate, but a market maker → Close.
