// ECharts kutusu (vendor/echarts.min.js sayfada global `echarts` olarak yüklenir).

export function drawChart(element, option) {
  let chart = echarts.getInstanceByDom(element);
  if (!chart) {
    chart = echarts.init(element, null, { renderer: 'svg' });
    new ResizeObserver(() => chart.resize()).observe(element);
  }
  chart.setOption(option, true);
  return chart;
}
