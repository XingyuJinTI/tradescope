"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ECharts, EChartsCoreOption } from "echarts/core";
import { caseContextEvents, caseMarketEvents, crossedExecutionIds } from "@/lib/selectors";
import type { MarketEvent } from "@/lib/types";
import { fmtTime } from "@/components/shared/ui";

const t = (iso: string) => new Date(iso).getTime();
const CROSS = "path://M0,2L2,0L5,3L8,0L10,2L7,5L10,8L8,10L5,7L2,10L0,8L3,5Z";
const SIDE_COLOR = { BUY: "#0284c7", SELL: "#e11d48" } as const;
const CROSS_COLOR = "#7c3aed";

async function loadEcharts() {
  const [core, charts, comps, renderers] = await Promise.all([
    import("echarts/core"), import("echarts/charts"), import("echarts/components"), import("echarts/renderers"),
  ]);
  core.use([charts.LineChart, charts.ScatterChart, comps.GridComponent, comps.TooltipComponent, comps.DataZoomComponent,
    comps.LegendComponent, comps.MarkLineComponent, comps.MarkAreaComponent, renderers.CanvasRenderer]);
  return core;
}

export function MarketTimeline({ caseId, focusIds, onRecordClick }: { caseId: string; focusIds: string[]; onRecordClick: (id: string) => void }) {
  const el = useRef<HTMLDivElement>(null);
  const chart = useRef<ECharts | null>(null);
  const clickRef = useRef(onRecordClick);
  const [ready, setReady] = useState(false);
  useEffect(() => { clickRef.current = onRecordClick; }, [onRecordClick]);

  const events = useMemo(() => caseMarketEvents(caseId), [caseId]);
  const context = useMemo(() => caseContextEvents(caseId), [caseId]);
  const focus = useMemo(() => new Set(focusIds), [focusIds]);
  const crossed = useMemo(() => crossedExecutionIds(caseId), [caseId]);

  const option = useMemo<EChartsCoreOption>(() => {
    const snaps = events.filter((e) => e.kind === "SNAPSHOT");
    const trader = events.filter((e) => e.kind !== "SNAPSHOT");
    const hasFocus = trader.some((e) => focus.has(e.id)) || context.some((c) => focus.has(c.id));
    const point = (e: MarketEvent) => {
      const on = focus.has(e.id);
      const color = e.executionId && crossed.has(e.executionId) ? CROSS_COLOR : SIDE_COLOR[e.side ?? "BUY"];
      return {
        id: e.id, value: [t(e.timestamp), e.price], raw: e,
        symbolSize: on ? 15 : e.kind === "EXECUTE" ? 11 : 9,
        itemStyle: {
          color: e.kind === "NEW" ? "#fff" : color,
          borderColor: color, borderWidth: e.kind === "NEW" ? 1.5 : 0,
          opacity: hasFocus && !on ? 0.18 : 1,
          shadowBlur: on ? 8 : 0, shadowColor: "rgba(14,165,233,.8)",
        },
        symbolRotate: e.kind === "NEW" && e.side === "SELL" ? 180 : 0,
      };
    };
    const focusTimes = [...trader.filter((e) => focus.has(e.id)), ...snaps.filter((e) => focus.has(e.id)), ...context.filter((c) => focus.has(c.id))].map((e) => t(e.timestamp));
    const markArea = focusTimes.length
      ? { silent: true, itemStyle: { color: "rgba(14,165,233,0.08)" }, data: [[{ xAxis: Math.min(...focusTimes) - 300 }, { xAxis: Math.max(...focusTimes) + 300 }]] }
      : undefined;
    const allTimes = [...snaps.map((s) => t(s.timestamp)), ...context.map((c) => t(c.timestamp))];
    const axisMin = Math.min(...allTimes), axisMax = Math.max(...allTimes);
    const axisPad = (axisMax - axisMin) * 0.01;
    const kinds: [string, MarketEvent["kind"], string][] = [["Orders placed", "NEW", "triangle"], ["Cancellations", "CANCEL", CROSS], ["Executions", "EXECUTE", "diamond"]];
    return {
      animation: false,
      textStyle: { fontFamily: "inherit" },
      legend: { top: 0, left: 50, itemWidth: 12, itemHeight: 8, textStyle: { fontSize: 11, color: "#475569" }, data: ["Mid price", "Orders placed", "Cancellations", "Executions", "Bid depth", "Ask depth"] },
      tooltip: {
        trigger: "item", confine: true, borderColor: "#e2e8f0", textStyle: { fontSize: 12, color: "#0f172a" },
        formatter: (p: { data?: { raw?: MarketEvent }; seriesName: string; value: [number, number] }) => {
          const e = p.data?.raw;
          if (!e) return `${p.seriesName}<br/>${fmtTime(new Date(p.value[0]).toISOString())}: <b>${p.value[1]}</b>`;
          return `<b>${e.id}</b> · ${e.kind} ${e.side ?? ""}<br/>${fmtTime(e.timestamp, true)}<br/>${e.quantity?.toLocaleString()} @ ${e.price?.toFixed(2)}<br/><span style="color:#64748b">Order ${e.orderId ?? "—"}${e.executionId ? ` · Exec ${e.executionId}` : ""} · ${e.traderId}</span><br/><span style="color:#0284c7">Click to inspect</span>`;
        },
      },
      grid: [{ left: 52, right: 14, top: 30, height: "57%" }, { left: 52, right: 14, top: "73%", height: "13%" }],
      xAxis: [
        { type: "time", gridIndex: 0, min: axisMin - axisPad, max: axisMax + axisPad, axisLabel: { show: false }, axisLine: { lineStyle: { color: "#cbd5e1" } }, splitLine: { show: false } },
        { type: "time", gridIndex: 1, min: axisMin - axisPad, max: axisMax + axisPad, axisLabel: { fontSize: 10, color: "#64748b", hideOverlap: true }, axisLine: { lineStyle: { color: "#cbd5e1" } } },
      ],
      yAxis: [
        { type: "value", gridIndex: 0, scale: true, axisLabel: { fontSize: 10, color: "#64748b", formatter: (v: number) => v.toFixed(2) }, splitLine: { lineStyle: { color: "#f1f5f9" } } },
        { type: "value", gridIndex: 1, name: "Depth", nameTextStyle: { fontSize: 10, color: "#94a3b8" }, axisLabel: { fontSize: 10, color: "#64748b", formatter: (v: number) => `${Math.round(v / 1000)}k` }, splitLine: { show: false }, splitNumber: 2 },
      ],
      dataZoom: [
        { type: "inside", xAxisIndex: [0, 1], filterMode: "none" },
        { type: "slider", xAxisIndex: [0, 1], height: 16, bottom: 6, filterMode: "none", borderColor: "#e2e8f0", labelFormatter: "", textStyle: { fontSize: 0 } },
      ],
      series: [
        {
          name: "Mid price", type: "line", xAxisIndex: 0, yAxisIndex: 0, showSymbol: false, step: "end",
          lineStyle: { width: 1.5, color: "#334155" }, itemStyle: { color: "#334155" },
          data: snaps.map((s) => [t(s.timestamp), s.midPrice]), z: 1,
          markLine: context.length ? {
            symbol: "none", silent: false,
            label: { formatter: (p: { data: { name: string } }) => p.data.name, fontSize: 10, color: "#92400e", position: "insideEndTop" },
            data: context.map((c) => ({ name: c.kind === "ANNOUNCEMENT" ? "Announcement" : c.kind === "FILING" ? "Filing" : c.sourceTier === "SOCIAL" ? "Social post" : "News", xAxis: t(c.timestamp),
              lineStyle: { color: focus.has(c.id) ? "#d97706" : "#f59e0b", type: "dashed", width: focus.has(c.id) ? 2 : 1 } })),
          } : undefined,
          markArea,
        },
        ...kinds.map(([name, kind, symbol]) => ({
          name, type: "scatter", xAxisIndex: 0, yAxisIndex: 0, symbol, z: kind === "EXECUTE" ? 4 : 3, cursor: "pointer",
          itemStyle: { color: "#64748b" }, data: trader.filter((e) => e.kind === kind).map(point),
        })),
        { name: "Bid depth", type: "line", xAxisIndex: 1, yAxisIndex: 1, showSymbol: false, lineStyle: { width: 1, color: "#0284c7" }, itemStyle: { color: "#0284c7" }, areaStyle: { color: "rgba(2,132,199,0.10)" }, data: snaps.map((s) => [t(s.timestamp), s.bidDepth]) },
        { name: "Ask depth", type: "line", xAxisIndex: 1, yAxisIndex: 1, showSymbol: false, lineStyle: { width: 1, color: "#e11d48" }, itemStyle: { color: "#e11d48" }, areaStyle: { color: "rgba(225,29,72,0.08)" }, data: snaps.map((s) => [t(s.timestamp), s.askDepth]) },
      ],
    };
  }, [events, context, focus, crossed]);

  // init once
  useEffect(() => {
    let disposed = false;
    let ro: ResizeObserver | undefined;
    loadEcharts().then((echarts) => {
      if (disposed || !el.current) return;
      const c = echarts.init(el.current, undefined, { renderer: "canvas" });
      chart.current = c;
      c.on("click", (p) => {
        const id = (p.data as { id?: string } | undefined)?.id;
        if (id) clickRef.current(id);
      });
      ro = new ResizeObserver(() => c.resize());
      ro.observe(el.current);
      setReady(true);
    });
    return () => { disposed = true; ro?.disconnect(); chart.current?.dispose(); chart.current = null; };
  }, []);

  // option + zoom
  useEffect(() => {
    const c = chart.current;
    if (!c || !ready) return;
    c.setOption(option, { replaceMerge: ["series"] });
    const times = [...events, ...context].filter((e) => focus.has(e.id)).map((e) => t(e.timestamp));
    if (times.length) {
      const lo = Math.min(...times), hi = Math.max(...times);
      const pad = Math.max((hi - lo) * 0.35, 4000);
      c.dispatchAction({ type: "dataZoom", startValue: lo - pad, endValue: hi + pad });
    } else {
      c.dispatchAction({ type: "dataZoom", start: 0, end: 100 });
    }
  }, [option, ready, events, context, focus]);

  return (
    <div className="relative">
      <div ref={el} className="h-[340px] w-full sm:h-[380px]" role="img" aria-label="Price, order book depth and the trader's order events over time. An accessible event list follows." />
      {!ready && <div className="absolute inset-0 grid place-items-center text-sm text-slate-400">Loading chart…</div>}
    </div>
  );
}
