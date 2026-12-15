// Skor farkı grafiği. Yalnızca ECharts `option` nesnesi döndürür.

import { clock, quarterName, upper } from '../format.js';
import { base, COLORS, FONT, tooltip } from './theme.js';

const signed = (v) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0');

function yLimit(flow) {
  const max = Math.max(0, ...flow.map((p) => Math.abs(p.margin)));
  return Math.max(10, Math.ceil((max + 2) / 10) * 10);
}

function xAxis(axis, compact) {
  const common = {
    type: 'value',
    min: 0,
    max: axis.max,
    axisLine: { show: false },
    axisTick: { show: false },
    splitLine: { show: false },
  };
  if (!axis.byQuarter) {
    return { ...common, axisLabel: { formatter: (v) => clock(v), color: COLORS.muted, hideOverlap: true } };
  }
  return {
    ...common,
    interval: 0.5,
    axisLabel: {
      color: COLORS.muted,
      formatter(v) {
        if (v % 1 !== 0.5) return '';
        const q = axis.quarters[Math.floor(v)];
        return compact || q > 4 ? quarterName(q) : `${q}. çeyrek`;
      },
    },
  };
}

function yAxis(limit) {
  return {
    type: 'value',
    min: -limit,
    max: limit,
    interval: limit > 30 ? 20 : 10,
    axisLabel: { color: COLORS.muted, formatter: signed },
    splitLine: { lineStyle: { color: COLORS.grid } },
  };
}

/** Çeyrek ayraçları ve sıfır çizgisi. */
const guides = (axis) => ({
  silent: true,
  symbol: 'none',
  label: { show: false },
  animation: false,
  lineStyle: { color: COLORS.dash, type: 'dashed' },
  data: [
    ...(axis.byQuarter ? axis.quarters.slice(1).map((_, i) => ({ xAxis: i + 1 })) : []),
    { yAxis: 0, lineStyle: { color: COLORS.zero, type: 'solid' } },
  ],
});

const lineData = (flow, axis) => [
  [0, 0],
  ...flow.map((p) => [axis.x(p), p.margin]),
  ...(flow.length ? [[axis.max, flow.at(-1).margin]] : []),
];

export function scoreFlowOption({ teams, flow, axis, moments, compact, describe }) {
  const limit = yLimit(flow);
  const run = moments.find((m) => m.kind === 'run')?.run;
  const runData = run
    ? [
        run.start ? [axis.x(flow[run.start - 1]), flow[run.start - 1].margin] : [0, 0],
        ...flow.slice(run.start, run.end + 1).map((p) => [axis.x(p), p.margin]),
      ]
    : [];
  const corner = (team, position) => ({
    type: 'text',
    left: 36,
    ...position,
    silent: true,
    style: { text: `${upper(team)} ÖNDE`, fill: COLORS.muted, font: `600 11px ${FONT}` },
  });

  return {
    ...base(),
    grid: { left: 30, right: 14, top: 22, bottom: 28 },
    xAxis: xAxis(axis, compact),
    yAxis: yAxis(limit),
    graphic: [corner(teams.A, { top: 4 }), corner(teams.B, { bottom: 34 })],
    tooltip: {
      ...tooltip(),
      trigger: 'axis',
      axisPointer: { lineStyle: { color: COLORS.muted }, label: { show: false } },
      formatter: (items) => describe(items[0].axisValue),
    },
    series: [
      {
        type: 'line',
        step: 'end',
        showSymbol: false,
        data: lineData(flow, axis),
        lineStyle: { color: COLORS.text, width: 2 },
        itemStyle: { color: COLORS.text },
        areaStyle: { color: COLORS.text, opacity: 0.1 },
        markLine: guides(axis),
      },
      {
        type: 'line',
        step: 'end',
        showSymbol: false,
        silent: true,
        tooltip: { show: false },
        data: runData,
        lineStyle: { color: COLORS.accent, width: 3.5, cap: 'round' },
        itemStyle: { color: COLORS.accent },
        z: 3,
      },
      {
        type: 'scatter',
        symbolSize: 20,
        z: 4,
        data: moments.map((m) => ({
          value: [axis.x(m.point), m.point.margin],
          itemStyle: {
            color: COLORS.bg,
            borderColor: m.kind === 'run' ? COLORS.accent : COLORS.text,
            borderWidth: 1.5,
            opacity: 1,
          },
          label: { show: true, formatter: String(m.number), color: COLORS.text, fontSize: 11, fontWeight: 700 },
        })),
      },
    ],
  };
}

/** İki maçın skor farkı üst üste. */
export function compareFlowOption({ lines, compact }) {
  const limit = yLimit(lines.flatMap((l) => l.flow));
  const longest = lines.reduce((a, b) => (b.axis.max > a.axis.max ? b : a));
  return {
    ...base(),
    grid: { left: 30, right: 14, top: 36, bottom: 28 },
    legend: { top: 0, textStyle: { color: COLORS.text }, icon: 'roundRect', itemHeight: 4, itemWidth: 14 },
    xAxis: xAxis(longest.axis, compact),
    yAxis: yAxis(limit),
    series: lines.map((l, i) => ({
      name: l.name,
      type: 'line',
      step: 'end',
      showSymbol: false,
      color: l.color,
      data: lineData(l.flow, l.axis),
      lineStyle: { width: 2 },
      markLine: i ? undefined : guides(longest.axis),
    })),
  };
}
