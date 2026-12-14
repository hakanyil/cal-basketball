// Oyuncunun maç maç gelişimi (sütun grafiği).

import { num } from '../format.js';
import { base, COLORS, FONT, tooltip } from './theme.js';

const VISIBLE = 8;

/** entries: [{ label, value }]; future: henüz oynanmamış haftalar için boş yer etiketleri. */
export function progressOption({ entries, future, average, decimals, name }) {
  const values = entries.map((e) => e.value);
  const top = Math.max(10, ...values);
  const labels = [...entries.map((e) => e.label), ...future];
  return {
    ...base(),
    grid: { left: 30, right: 4, top: 24, bottom: 28 },
    tooltip: { ...tooltip(), trigger: 'item', formatter: (p) => `${p.name} · ${num(p.value, decimals)} ${name}` },
    xAxis: {
      type: 'category',
      data: labels,
      axisTick: { show: false },
      axisLine: { lineStyle: { color: '#404040' } },
      axisLabel: {
        interval: 0,
        hideOverlap: true,
        color: (_, i) => (i < entries.length ? COLORS.text : COLORS.muted),
      },
    },
    yAxis: {
      type: 'value',
      min: Math.min(0, Math.floor(Math.min(...values) / 10) * 10),
      max: Math.ceil((top * 1.1) / 10) * 10,
      axisLabel: { color: COLORS.muted },
      splitLine: { lineStyle: { color: '#1f1f1f' } },
    },
    dataZoom:
      labels.length > VISIBLE
        ? [{ type: 'inside', startValue: labels.length - VISIBLE, endValue: labels.length - 1, zoomLock: true }]
        : [],
    series: [
      {
        type: 'bar',
        barMaxWidth: 40,
        data: [
          ...values.map((value) => ({
            value,
            itemStyle: { color: COLORS.text, borderRadius: 4 },
            label: {
              show: true,
              position: 'top',
              color: COLORS.text,
              fontFamily: `'Barlow Condensed', ${FONT}`,
              fontSize: 18,
              fontWeight: 700,
              formatter: num(value, decimals),
            },
          })),
          ...future.map(() => ({
            value: top * 0.55,
            itemStyle: { color: 'transparent', borderColor: COLORS.dash, borderWidth: 1.5, borderType: 'dashed', borderRadius: 4 },
            emphasis: { disabled: true },
            tooltip: { show: false },
          })),
        ],
        markLine:
          average === null
            ? undefined
            : {
                silent: true,
                symbol: 'none',
                label: { show: false },
                lineStyle: { color: COLORS.accent, width: 2, type: 'solid' },
                data: [{ yAxis: average }],
              },
      },
    ],
  };
}
