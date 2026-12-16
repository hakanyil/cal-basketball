// Oyuncunun maç maç gelişimi (çizgi grafiği).

import { num } from '../format.js';
import { base, COLORS, FONT, tooltip } from './theme.js';

const VISIBLE = 8;

/**
 * entries: [{ label, value }]; future: henüz oynanmamış haftalar için boş yer etiketleri.
 * average: genel ortalama çizgisi; recent: son `recentCount` maçın ortalaması (null ise çizilmez).
 */
export function progressOption({ entries, future, average, recent, recentCount, decimals, name }) {
  const values = entries.map((e) => e.value);
  const top = Math.max(10, ...values);
  const labels = [...entries.map((e) => e.label), ...future];
  const firstRecent = recent === null ? Infinity : entries.length - recentCount;
  // İki çizgi birbirine yakın olabilir; etiketler çakışmasın diye biri çizginin üstünde, biri altında.
  const refLine = (value, color, type, text, position) => ({
    yAxis: value,
    lineStyle: { color, width: 2, type },
    label: { show: true, position, color, fontSize: 11, formatter: text },
  });
  return {
    ...base(),
    grid: { left: 30, right: 12, top: 28, bottom: 28 },
    tooltip: { ...tooltip(), trigger: 'item', formatter: (p) => `${p.name} · ${num(p.value, decimals)} ${name}` },
    xAxis: {
      type: 'category',
      data: labels,
      boundaryGap: true,
      axisTick: { show: false },
      axisLine: { lineStyle: { color: COLORS.zero } },
      axisLabel: {
        interval: 0,
        hideOverlap: true,
        color: (_, i) => (i < entries.length ? COLORS.text : COLORS.muted),
      },
    },
    yAxis: {
      type: 'value',
      min: Math.min(0, Math.floor(Math.min(...values) / 10) * 10),
      max: Math.ceil((top * 1.15) / 10) * 10,
      axisLabel: { color: COLORS.muted },
      splitLine: { lineStyle: { color: COLORS.grid } },
    },
    dataZoom:
      labels.length > VISIBLE
        ? [{ type: 'inside', startValue: labels.length - VISIBLE, endValue: labels.length - 1, zoomLock: true }]
        : [],
    series: [
      {
        type: 'line',
        connectNulls: false,
        symbol: 'circle',
        symbolSize: 10,
        lineStyle: { color: COLORS.text, width: 2 },
        data: values.map((value, i) => {
          const color = i >= firstRecent ? COLORS.accent : COLORS.text;
          return {
            value,
            itemStyle: { color, borderColor: COLORS.bg, borderWidth: 2 },
            label: {
              show: true,
              position: 'top',
              color,
              fontFamily: `'Barlow Condensed', ${FONT}`,
              fontSize: 18,
              fontWeight: 700,
              formatter: num(value, decimals),
            },
          };
        }),
        markLine: {
          silent: true,
          symbol: 'none',
          data: [
            ...(average === null ? [] : [refLine(average, COLORS.muted, 'dashed', 'genel', 'insideEndBottom')]),
            ...(recent === null ? [] : [refLine(recent, COLORS.accent, 'solid', `son ${recentCount}`, 'insideEndTop')]),
          ],
        },
      },
    ],
  };
}
