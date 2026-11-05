/**
 * Deterministic synthetic order-flow generator (fixed seeds).
 * INV-001, INV-003 and INV-004 get full book/price timelines; the lighter cases
 * get small hand-placed event sets. All data is fictional.
 */
import type { MarketEvent, Side } from "@/lib/types";

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const p2 = (n: number) => String(n).padStart(2, "0");
const p3 = (n: number) => String(n).padStart(3, "0");
export const isoAt = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}.${p3(d.getMilliseconds())}`;
};
const ms = (iso: string) => new Date(iso).getTime();
const r2 = (x: number) => Math.round(x * 100) / 100;

type Partial = Omit<MarketEvent, "caseId" | "instrument">;
const mk = (caseId: string, instrument: string) => (e: Partial): MarketEvent => ({ caseId, instrument, ...e });

/* ───────────────────────── INV-001 · Potential spoofing (NVTX) ───────────────────────── */
function genInv001(): MarketEvent[] {
  const rnd = mulberry32(1001);
  const ev = mk("INV-001", "NVTX");
  const T = "T-4471";
  const base = ms("2026-10-14T10:30:00.000");
  const DUR = 720_000, STEP = 2000;
  const CYCLES = [65_000, 220_000, 380_000, 550_000];
  const FILL = 5600;

  // mean-reverting noise per 2s slot
  const noise: number[] = [];
  let w = 0;
  for (let i = 0; i <= DUR / STEP; i++) {
    w = w * 0.92 + (rnd() < 0.5 ? -1 : 1) * (rnd() < 0.35 ? 0.01 : 0);
    noise.push(w);
  }
  const dip = (d: number) => (d < 0 ? 0 : d < FILL ? (-0.03 * d) / FILL : d < FILL + 8000 ? -0.03 + (0.02 * (d - FILL)) / 8000 : -0.01);
  const mid = (o: number) => r2(48.2 + noise[Math.min(noise.length - 1, Math.floor(o / STEP))] + CYCLES.reduce((a, s) => a + dip(o - s), 0));
  const live = (o: number) => CYCLES.some((s) => o >= s + 350 && o <= s + FILL + 1300);

  const out: MarketEvent[] = [];
  for (let i = 0, o = 0; o <= DUR; i++, o += STEP) {
    const spoof = live(o) ? 27_500 : 0;
    out.push(ev({
      id: `E1-S${p3(i + 1)}`, timestamp: isoAt(base + o), traderId: "MARKET", kind: "SNAPSHOT",
      midPrice: mid(o), lastPrice: mid(o), bidDepth: Math.round(12_000 + (rnd() - 0.5) * 3000), askDepth: Math.round(12_000 + (rnd() - 0.5) * 3000 + spoof),
    }));
  }
  CYCLES.forEach((s, ci) => {
    const k = ci + 1;
    const ask = r2(mid(s) + 0.01);
    const sizes = [9000, 8500, 10_000];
    sizes.forEach((q, j) => out.push(ev({ id: `E1-C${k}-N${j + 1}`, timestamp: isoAt(base + s + [0, 180, 350][j]), traderId: T, orderId: `O-1${k}0${j + 1}`, kind: "NEW", side: "SELL", price: r2(ask + 0.01 * (j + 1)), quantity: q })));
    const bid = r2(mid(s + FILL - 400) - 0.01);
    out.push(ev({ id: `E1-C${k}-B`, timestamp: isoAt(base + s + FILL - 400), traderId: T, orderId: `O-1${k}04`, kind: "NEW", side: "BUY", price: bid, quantity: 600 }));
    out.push(ev({ id: `E1-C${k}-X`, timestamp: isoAt(base + s + FILL), traderId: T, orderId: `O-1${k}04`, executionId: `X-1${k}01`, kind: "EXECUTE", side: "BUY", price: bid, quantity: 600 }));
    let c = s + FILL;
    sizes.forEach((q, j) => {
      c += 300 + Math.round(rnd() * 250) + (j === 0 ? 500 : 0);
      out.push(ev({ id: `E1-C${k}-K${j + 1}`, timestamp: isoAt(base + c), traderId: T, orderId: `O-1${k}0${j + 1}`, kind: "CANCEL", side: "SELL", price: r2(ask + 0.01 * (j + 1)), quantity: q }));
    });
  });
  // ordinary passive orders — behave like normal liquidity
  const passive: [string, number, Side, number, number, "EXECUTE" | "CANCEL", number][] = [
    ["P1", 40_000, "BUY", 300, -0.05, "EXECUTE", 182_000],
    ["P2", 290_000, "BUY", 400, -0.06, "CANCEL", 481_000],
    ["P3", 450_000, "SELL", 300, 0.04, "EXECUTE", 644_000],
  ];
  passive.forEach(([id, o, side, q, off, end, eo], i) => {
    const px = r2(mid(o) + off);
    out.push(ev({ id: `E1-${id}N`, timestamp: isoAt(base + o), traderId: T, orderId: `O-150${i + 1}`, kind: "NEW", side, price: px, quantity: q }));
    out.push(ev({ id: `E1-${id}${end === "EXECUTE" ? "X" : "K"}`, timestamp: isoAt(base + eo), traderId: T, orderId: `O-150${i + 1}`, kind: end, side, price: px, quantity: q, ...(end === "EXECUTE" ? { executionId: `X-150${i + 1}` } : {}) }));
  });
  return out;
}

/* ───────────────────────── INV-003 · Legitimate market making (KLRA) ───────────────────────── */
function genInv003(): MarketEvent[] {
  const rnd = mulberry32(3003);
  const ev = mk("INV-003", "KLRA");
  const T = "T-2208";
  const base = ms("2026-10-15T13:00:00.000");
  const DUR = 600_000, STEP = 2000;
  const noise: number[] = [];
  let w = 0;
  for (let i = 0; i <= DUR / STEP; i++) {
    w = w * 0.95 + (rnd() < 0.5 ? -1 : 1) * (rnd() < 0.3 ? 0.01 : 0);
    noise.push(w);
  }
  const mid = (o: number) => r2(22.75 + noise[Math.min(noise.length - 1, Math.floor(o / STEP))]);
  const out: MarketEvent[] = [];
  for (let i = 0, o = 0; o <= DUR; i++, o += STEP) {
    out.push(ev({ id: `E3-S${p3(i + 1)}`, timestamp: isoAt(base + o), traderId: "MARKET", kind: "SNAPSHOT", midPrice: mid(o), lastPrice: mid(o), bidDepth: Math.round(9000 + (rnd() - 0.5) * 2400), askDepth: Math.round(9000 + (rnd() - 0.5) * 2400) }));
  }
  let o = 1000, i = 1;
  let prev: { i: number; b: number; s: number; filled: Set<Side> } | null = null;
  while (o < DUR - 2000) {
    const m = mid(o);
    if (prev) {
      for (const side of ["BUY", "SELL"] as Side[]) {
        if (prev.filled.has(side)) continue;
        const px = side === "BUY" ? prev.b : prev.s;
        const through = side === "BUY" ? px > m : px < m; // market traded through the quote → it fills
        out.push(ev({ id: `E3-Q${p3(prev.i)}-${side[0]}${through ? "X" : "K"}`, timestamp: isoAt(base + o - 5), traderId: T, orderId: `O-3${p3(prev.i)}${side[0]}`, kind: through ? "EXECUTE" : "CANCEL", side, price: px, quantity: 500, ...(through ? { executionId: `X-3${p3(prev.i)}${side[0]}` } : {}) }));
      }
    }
    const b = r2(m - 0.01), s = r2(m + 0.01);
    out.push(ev({ id: `E3-Q${p3(i)}-BN`, timestamp: isoAt(base + o), traderId: T, orderId: `O-3${p3(i)}B`, kind: "NEW", side: "BUY", price: b, quantity: 500 }));
    out.push(ev({ id: `E3-Q${p3(i)}-SN`, timestamp: isoAt(base + o + 2), traderId: T, orderId: `O-3${p3(i)}S`, kind: "NEW", side: "SELL", price: s, quantity: 500 }));
    const gap = 3000 + Math.round(rnd() * 3000);
    const filled = new Set<Side>();
    for (const side of ["BUY", "SELL"] as Side[]) {
      if (rnd() < 0.065) {
        filled.add(side);
        out.push(ev({ id: `E3-Q${p3(i)}-${side[0]}X`, timestamp: isoAt(base + o + Math.round(gap * (0.2 + rnd() * 0.6))), traderId: T, orderId: `O-3${p3(i)}${side[0]}`, executionId: `X-3${p3(i)}${side[0]}`, kind: "EXECUTE", side, price: side === "BUY" ? b : s, quantity: 500 }));
      }
    }
    prev = { i, b, s, filled };
    o += gap;
    i++;
  }
  return out;
}

/* ───────────────────────── INV-004 · Possible insider dealing (BRVN) ───────────────────────── */
function genInv004(): MarketEvent[] {
  const rnd = mulberry32(4004);
  const ev = mk("INV-004", "BRVN");
  const T = "T-6630";
  const days = ["2026-10-19", "2026-10-20", "2026-10-21"];
  const rumor = ms("2026-10-20T11:15:00.000");
  const price = (when: number, day: number, slot: number, j: number) => {
    if (day === 2) return 31.1 + 0.02 * slot + j;
    const pre = 26.3 + 0.01 * (day * 14 + slot) * 0.6;
    const bump = when > rumor ? Math.min(0.5, ((when - rumor) / 3_600_000) * 0.11) : 0;
    return pre + bump + j;
  };
  const out: MarketEvent[] = [];
  let n = 1;
  days.forEach((d, day) => {
    for (let slot = 0; slot < 14; slot++) {
      const when = ms(`${d}T09:30:00.000`) + slot * 1_800_000;
      const m = r2(price(when, day, slot, (rnd() - 0.5) * 0.06));
      out.push(ev({ id: `E4-S${p3(n++)}`, timestamp: isoAt(when), traderId: "MARKET", kind: "SNAPSHOT", midPrice: m, lastPrice: m, bidDepth: Math.round(6000 + rnd() * 3000), askDepth: Math.round(6000 + rnd() * 3000) }));
    }
  });
  const fills: [string, string, Side, number, number][] = [
    ["B1", "2026-10-19T14:08:12.000", "BUY", 4000, 0.01],
    ["B2", "2026-10-20T10:21:40.000", "BUY", 6000, 0.01],
    ["B3", "2026-10-20T15:38:05.000", "BUY", 5000, 0.01],
    ["S1", "2026-10-21T09:46:30.000", "SELL", 15_000, -0.01],
  ];
  fills.forEach(([id, ts, side, q, off], k) => {
    const when = ms(ts);
    const day = days.indexOf(ts.slice(0, 10));
    const slot = Math.floor((when - ms(`${ts.slice(0, 10)}T09:30:00.000`)) / 1_800_000);
    const px = r2(price(when, day, slot, 0) + off);
    out.push(ev({ id: `E4-${id}N`, timestamp: isoAt(when), traderId: T, orderId: `O-400${k + 1}`, kind: "NEW", side, price: px, quantity: q }));
    out.push(ev({ id: `E4-${id}X`, timestamp: isoAt(when + 850), traderId: T, orderId: `O-400${k + 1}`, executionId: `X-400${k + 1}`, kind: "EXECUTE", side, price: px, quantity: q }));
  });
  return out;
}

/* ───────────────────────── Lighter cases ───────────────────────── */
/** Book snapshots for the lighter cases: mid/depth functions of ms offset. */
function snapSeries(ev: (e: Partial) => MarketEvent, prefix: string, base: number, from: number, to: number, step: number,
  mid: (o: number) => number, depth: (o: number) => [number, number]): MarketEvent[] {
  const out: MarketEvent[] = [];
  for (let i = 0, o = from; o <= to; i++, o += step) {
    const m = r2(mid(o));
    const [bid, ask] = depth(o);
    out.push(ev({ id: `${prefix}-S${p3(i + 1)}`, timestamp: isoAt(base + o), traderId: "MARKET", kind: "SNAPSHOT", midPrice: m, lastPrice: m, bidDepth: Math.round(bid), askDepth: Math.round(ask) }));
  }
  return out;
}

function genInv002(): MarketEvent[] {
  const rnd = mulberry32(2002);
  const ev = mk("INV-002", "ORCQ");
  const T = "T-3189";
  const b = ms("2026-10-16T11:12:00.000");
  const quiet = (o: number) => o > -5000 && o < 8000; // no background noise around the layering sequence
  const noise = new Map<number, number>();
  let w = 0;
  for (let o = -40_000; o <= 40_000; o += 1000) { w = w * 0.9 + (rnd() < 0.3 ? (rnd() < 0.5 ? -0.01 : 0.01) : 0); noise.set(o, quiet(o) ? 0 : w); }
  const layered = (o: number) => o >= 400 && o <= 3500;
  const out: MarketEvent[] = snapSeries(ev, "E2", b, -40_000, 40_000, 1000,
    (o) => 64.5 + (noise.get(o) ?? 0) + (o >= 500 && o < 3600 ? (o < 1000 ? 0.01 : 0.02) : 0),
    () => [10_000 + (rnd() - 0.5) * 1200, 10_000 + (rnd() - 0.5) * 1200],
  ).map((e) => (layered(ms(e.timestamp) - b) ? { ...e, bidDepth: e.bidDepth! + 10_000 } : e));
  [64.48, 64.47, 64.46, 64.45, 64.44].forEach((px, i) => {
    out.push(ev({ id: `E2-L${i + 1}N`, timestamp: isoAt(b + i * 100), traderId: T, orderId: `O-200${i + 1}`, kind: "NEW", side: "BUY", price: px, quantity: 2000 }));
    out.push(ev({ id: `E2-L${i + 1}K`, timestamp: isoAt(b + 3100 + i * 100), traderId: T, orderId: `O-200${i + 1}`, kind: "CANCEL", side: "BUY", price: px, quantity: 2000 }));
  });
  out.push(ev({ id: "E2-SN", timestamp: isoAt(b + 2100), traderId: T, orderId: "O-2006", kind: "NEW", side: "SELL", price: 64.53, quantity: 800 }));
  out.push(ev({ id: "E2-SX", timestamp: isoAt(b + 2300), traderId: T, orderId: "O-2006", executionId: "X-2001", kind: "EXECUTE", side: "SELL", price: 64.53, quantity: 800 }));
  return out;
}

function genInv005(): MarketEvent[] {
  const rnd = mulberry32(5005);
  const ev = mk("INV-005", "TQLM");
  const day = "2026-10-17T";
  const times = ["15:02:11.204", "15:14:38.550", "15:31:02.017", "15:47:49.903"];
  const px = [12.4, 12.42, 12.41, 12.43];
  const base = ms(`${day}14:58:00.000`);
  // price path passes through each cross price; small noise elsewhere
  const anchors: [number, number][] = [[0, 12.39], ...times.map((tm, i) => [ms(day + tm) - base, px[i]] as [number, number]), [54 * 60_000, 12.43]];
  const interp = (o: number) => {
    const k = anchors.findIndex(([a]) => a > o);
    if (k <= 0) return anchors[anchors.length - 1][1];
    const [a0, p0] = anchors[k - 1], [a1, p1] = anchors[k];
    return p0 + ((p1 - p0) * (o - a0)) / (a1 - a0);
  };
  const out: MarketEvent[] = snapSeries(ev, "E5", base, 0, 54 * 60_000, 30_000,
    (o) => interp(o) + (rnd() < 0.25 ? (rnd() < 0.5 ? -0.01 : 0.01) : 0),
    () => [4000 + rnd() * 3000, 4000 + rnd() * 3000]);
  times.forEach((tm, i) => {
    const ts = day + tm;
    const [buyer, seller] = i % 2 === 0 ? ["A-5501", "A-5502"] : ["A-5502", "A-5501"];
    out.push(ev({ id: `E5-X${i + 1}B`, timestamp: ts, traderId: buyer, executionId: `X-500${i + 1}`, kind: "EXECUTE", side: "BUY", price: px[i], quantity: 5000 }));
    out.push(ev({ id: `E5-X${i + 1}S`, timestamp: ts, traderId: seller, executionId: `X-500${i + 1}`, kind: "EXECUTE", side: "SELL", price: px[i], quantity: 5000 }));
  });
  return out;
}

function genInv006(): MarketEvent[] {
  const rnd = mulberry32(6006);
  const ev = mk("INV-006", "HXPR");
  const T = "T-7012";
  const b = ms("2026-10-13T14:29:50.000");
  const release = 10_000; // 14:30:00 relative to b
  // calm before the release; sharp market-wide drop and thinning book after it
  const out: MarketEvent[] = snapSeries(ev, "E6", b, -20_000, 70_000, 1000,
    (o) => o < release ? 91.22 + (rnd() < 0.2 ? (rnd() < 0.5 ? -0.01 : 0.01) : 0)
      : o < release + 2500 ? 91.22 + (rnd() < 0.3 ? (rnd() < 0.5 ? -0.01 : 0.01) : 0)
      : 91.22 - 0.62 * (1 - Math.exp(-(o - release - 2500) / 9000)) + (rnd() - 0.5) * 0.06,
    (o) => {
      const thin = o < release ? 1 : 0.3 + 0.35 * (1 - Math.exp(-(o - release) / 30_000));
      return [8000 * thin * (0.85 + rnd() * 0.3), 8000 * thin * (0.85 + rnd() * 0.3)];
    });
  const orders: [Side, number, number][] = [
    ["BUY", 91.2, 600], ["SELL", 91.26, 600], ["BUY", 91.18, 400], ["SELL", 91.28, 400], ["BUY", 91.15, 800],
    ["SELL", 91.3, 800], ["BUY", 91.1, 500], ["SELL", 91.35, 500], ["BUY", 91.05, 300],
  ];
  orders.forEach(([side, px, q], i) => {
    out.push(ev({ id: `E6-O${i + 1}N`, timestamp: isoAt(b + i * 900), traderId: T, orderId: `O-600${i + 1}`, kind: "NEW", side, price: px, quantity: q }));
    if (i < 7) out.push(ev({ id: `E6-O${i + 1}K`, timestamp: isoAt(b + 10_400 + i * 320), traderId: T, orderId: `O-600${i + 1}`, kind: "CANCEL", side, price: px, quantity: q }));
  });
  return out;
}

const byTs = (a: MarketEvent, b: MarketEvent) => ms(a.timestamp) - ms(b.timestamp);

export const marketEvents: MarketEvent[] = [
  ...genInv001(), ...genInv002(), ...genInv003(), ...genInv004(), ...genInv005(), ...genInv006(),
].sort(byTs);

/** Helper for authoring evidence: IDs of this case's events matching a predicate. */
export const idsWhere = (caseId: string, pred: (e: MarketEvent) => boolean) =>
  marketEvents.filter((e) => e.caseId === caseId && pred(e)).map((e) => e.id);

export const between = (from: string, to: string) => (e: MarketEvent) => ms(e.timestamp) >= ms(from) && ms(e.timestamp) <= ms(to);
