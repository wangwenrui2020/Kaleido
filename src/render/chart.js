'use strict';
const echarts = require('echarts');
const { getTheme } = require('../themes');
const { computeLayout, computeCanvas } = require('./layout');

const FONT = "'Microsoft YaHei','WenQuanYi Micro Hei','Noto Sans CJK SC',sans-serif";

const SUPPORTED_KINDS = new Set([
  'line', 'bar', 'groupedBar', 'stackedBar', 'pie', 'scatter', 'bubble', 'radar'
]);

function numOf(v) {
  return Array.isArray(v) ? (v[1] ?? v[0]) : v;
}

// 取整到"好看"的上界（约 2 位有效数字），避免坐标轴出现 231.8 这类零碎刻度
function niceCeil(x) {
  if (!isFinite(x) || x <= 0) return x;
  const mag = Math.pow(10, Math.floor(Math.log10(x)) - 1);
  return Number((Math.ceil(x / mag) * mag).toPrecision(12));
}

// 标注去重：值接近（相对差 < 0.5%）只保留一个，避免气泡重叠
function dedupeMarks(points) {
  const out = [];
  for (const p of points) {
    const dup = out.find(q => {
      const a = Math.abs(p.value), b = Math.abs(q.value);
      return Math.abs(a - b) <= Math.max(0.01, a * 0.005, b * 0.005);
    });
    if (!dup) out.push(p);
  }
  return out;
}

// 构建 markPoint（起点/峰值/谷值/终点）
function buildMarkPoint(data, categories, T) {
  if (!Array.isArray(data) || !data.length) return undefined;
  const nums = data.map(numOf).filter(v => typeof v === 'number' && isFinite(v));
  if (!nums.length) return undefined;
  const maxV = Math.max(...nums);
  const minV = Math.min(...nums);
  const idxOfVal = v => data.findIndex(x => numOf(x) === v);
  const picks = [
    { idx: 0, value: nums[0] },
    { idx: idxOfVal(maxV), value: maxV },
    { idx: idxOfVal(minV), value: minV },
    { idx: data.length - 1, value: nums[nums.length - 1] }
  ].filter(p => p.idx >= 0);
  const uniq = dedupeMarks(picks);
  // 气泡按数值文字长度自适应大小，避免 66.81 这类 5 位数字被圆圈裁掉
  const maxLen = Math.max(...uniq.map(p => String(p.value).length));
  const symbolSize = Math.max(26, 16 + maxLen * 4);
  return {
    symbol: 'circle', symbolSize,
    itemStyle: { color: T.markBg, borderColor: '#fff', borderWidth: 1.5 },
    label: { show: true, fontSize: 10, fontFamily: FONT, color: T.markText,
      formatter: pp => pp.value },
    data: uniq.map(p => ({
      coord: [categories ? categories[p.idx] : p.idx, p.value],
      value: p.value
    }))
  };
}

// 构建 markLine：threshold + avgLines
function buildMarkLine(chart, seriesData, T) {
  const lines = [];
  (chart.threshold || []).forEach((t, i) => {
    const v = typeof t === 'number' ? t : t.value;
    if (typeof v !== 'number' || !isFinite(v)) return;
    const color = (t.color || (i === 0 ? T.threshold : T.threshold2));
    lines.push({
      yAxis: v,
      lineStyle: { type: 'dashed', color, width: 1.5 },
      label: { formatter: t.label != null ? String(t.label) : String(v), position: 'insideStartTop',
        fontSize: 11, fontFamily: FONT, color, fontWeight: 'bold' }
    });
  });
  (chart.avgLines || []).forEach(a => {
    let v;
    if (a.type === 'fixed') {
      v = a.value;
    } else {
      const nums = (Array.isArray(seriesData) ? seriesData : []).map(numOf)
        .filter(n => typeof n === 'number' && isFinite(n));
      if (!nums.length) return;
      v = Math.round((nums.reduce((s, n) => s + n, 0) / nums.length) * 1000) / 1000;
    }
    if (typeof v !== 'number' || !isFinite(v)) return;
    const color = a.color || '#64748b';   // 均值线默认中性灰，与红色阈值线区分
    lines.push({
      yAxis: v,
      lineStyle: { type: a.lineType === 'solid' ? 'solid' : 'dashed', color, width: 1.5 },
      label: { formatter: a.label != null ? String(a.label) : String(v), position: 'insideEndTop',
        fontSize: 11, fontFamily: FONT, color, fontWeight: 'bold' }
    });
  });
  if (!lines.length) return undefined;
  return { silent: true, symbol: 'none', data: lines };
}

// 单个直角坐标子图
function buildCartesian(chart, i, cell, T) {
  const kind = chart.kind;
  const isStacked = kind === 'stackedBar';
  const baseKind = (kind === 'groupedBar' || kind === 'stackedBar') ? 'bar' : kind;
  const categories = chart.categories || [];
  const labelInterval = categories.length > 12 ? Math.ceil(categories.length / 12) : 0;

  const seriesList = Array.isArray(chart.series) ? chart.series : [];
  const hasBar = baseKind === 'bar' ||
    seriesList.some(s => (s.kind || baseKind) === 'bar');

  const xAxis = {
    gridIndex: i, type: 'category', data: categories,
    boundaryGap: hasBar || baseKind === 'scatter' || baseKind === 'bubble',
    axisLine: { lineStyle: { color: T.axis } }, axisTick: { show: false },
    axisLabel: { fontSize: 11, interval: labelInterval, fontFamily: FONT,
      color: T.axisText, rotate: categories.length > 8 ? 30 : 0 }
  };
  const yAxis = {
    gridIndex: i, type: 'value',
    min: chart.yMin,
    // 未指定 yMax 时顶部留 14% 余量，避免峰值处的 markPoint 气泡压到子图标题
    max: chart.yMax !== undefined ? chart.yMax : (v => {
      if (!isFinite(v.max) || !isFinite(v.min)) return v.max;
      if (v.max === v.min) return v.max + 1;
      return niceCeil(v.max + (v.max - v.min) * 0.14);
    }),
    axisLine: { show: false }, axisTick: { show: false },
    axisLabel: { fontSize: 11, fontFamily: FONT, color: T.axisText },
    splitLine: { lineStyle: { color: T.grid, type: 'solid' } }
  };

  const series = [];
  seriesList.forEach((s, si) => {
    const skind = s.kind || baseKind;
    const isBubble = skind === 'bubble';
    const color = s.color || T.series[si % T.series.length];
    const item = {
      name: s.name || `系列${si + 1}`,
      // ECharts 没有 bubble 系列类型，气泡图 = 带 symbolSize 的 scatter
      type: isBubble ? 'scatter' : skind,
      xAxisIndex: i, yAxisIndex: i,
      data: s.data || [],
      itemStyle: { color, borderRadius: skind === 'bar' ? [3, 3, 0, 0] : 0 }
    };
    if (isBubble) {
      item.data = (s.data || []).map(d => {
        if (!Array.isArray(d)) return d;
        const x = typeof d[0] === 'number' && categories[d[0]] !== undefined
          ? categories[d[0]] : d[0];
        return { value: [x, d[1], d[2]] };
      });
      item.symbolSize = val => {
        const sz = Array.isArray(val) ? Number(val[2]) : 20;
        return Math.max(10, Math.min(46, Math.sqrt(Math.max(1, sz)) * 4));
      };
      item.itemStyle = { color, opacity: 0.72, borderColor: '#fff', borderWidth: 1 };
    }
    if (skind === 'line') {
      item.smooth = false;
      item.symbol = 'none';
      item.lineStyle = { color, width: 2.2 };
      if (si === 0) {
        item.areaStyle = { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: T.areaTop }, { offset: 1, color: T.areaBottom }
        ]) };
      }
    }
    if (isStacked || s.stack) item.stack = s.stack || `stack_${i}`;
    if (skind === 'bar') item.barMaxWidth = seriesList.length > 1 ? 42 : 56;
    if (si === 0) {
      const ml = buildMarkLine(chart, s.data, T);
      if (ml) item.markLine = ml;
    }
    // 标注气泡只加在折线图、以及单系列柱状图上；分组/堆积柱多系列时不加，避免气泡刷屏
    const wantMark = skind === 'line' || (skind === 'bar' && !isStacked && kind !== 'groupedBar' && seriesList.length === 1);
    if (wantMark && s.data && s.data.length) {
      const mp = buildMarkPoint(s.data, categories, T);
      if (mp) item.markPoint = mp;
    }
    series.push(item);
  });

  return { xAxis, yAxis, series };
}

// 饼图
function buildPie(chart, i, cell, T) {
  const data = (chart.series && chart.series[0] && chart.series[0].data) || [];
  const cx = cell.cellX + cell.cellW / 2;
  const cy = cell.cellY + cell.cellH / 2;
  const r = Math.min(cell.cellW, cell.cellH) * 0.30;
  return {
    series: [{
      type: 'pie',
      center: [cx, cy], radius: r,
      data: data,
      label: { fontSize: 11, fontFamily: FONT, color: T.axisText, formatter: '{b}: {d}%' },
      itemStyle: { borderColor: '#fff', borderWidth: 1 },
      color: T.series
    }]
  };
}

// 雷达图
function buildRadar(chart, i, cell, T) {
  const indicators = (chart.indicators || []).map(x =>
    typeof x === 'string' ? { name: x, max: 100 } : x);
  const cx = cell.cellX + cell.cellW / 2;
  const cy = cell.cellY + cell.cellH / 2;
  const r = Math.min(cell.cellW, cell.cellH) * 0.28;
  const values = (chart.series || []).map((s, si) => {
    const color = T.series[si % T.series.length];
    return { name: s.name || `系列${si + 1}`, value: s.data || [],
      lineStyle: { color }, itemStyle: { color },
      areaStyle: { color, opacity: 0.15 } };
  });
  return {
    radar: {
      center: [cx, cy], radius: r,
      indicator: indicators,
      axisName: { fontSize: 11, fontFamily: FONT, color: T.axisText },
      splitLine: { lineStyle: { color: T.grid } },
      splitArea: { areaStyle: { color: ['#ffffff', '#f8fafc'] } }
    },
    series: [{ type: 'radar', data: values }]
  };
}

// 主构建函数：语义化 data → ECharts option
function buildChartOption(data, themeName, reqTitle, canvas) {
  const T = getTheme(themeName);
  const charts = Array.isArray(data.charts) ? data.charts : [];
  if (!charts.length) throw new Error('charts 不能为空');
  charts.forEach((c, i) => {
    if (!SUPPORTED_KINDS.has(c.kind)) {
      throw new Error(`图表[${i}] kind 不支持: ${c.kind}`);
    }
  });

  // 先算列行（用于画布默认尺寸），再定布局
  const tmp = computeLayout(charts.length, data.cols, data.rows,
    { width: 1000, height: 1000, hasTitle: !!reqTitle });
  const size = computeCanvas(charts.length, tmp.cols, tmp.rows,
    canvas && canvas.width, canvas && canvas.height);
  const L = computeLayout(charts.length, data.cols, data.rows,
    { width: size.width, height: size.height, hasTitle: !!reqTitle });

  const opt = {
    animation: false,
    backgroundColor: '#ffffff',
    textStyle: { fontFamily: FONT },
    grid: [], title: [], xAxis: [], yAxis: [], series: []
  };

  // 顶部标题栏
  if (reqTitle) {
    opt.graphic = [
      { type: 'rect', left: 0, top: 0, shape: { width: size.width, height: 64 }, style: { fill: T.titleBg } },
      { type: 'rect', left: 0, top: 0, shape: { width: 6, height: 64 }, style: { fill: T.accent } },
      { type: 'text', left: 'center', top: 16,
        style: { text: reqTitle, fill: T.titleText, font: `bold 32px ${FONT}`,
          textAlign: 'center', textVerticalAlign: 'top' } }
    ];
  }

  charts.forEach((c, i) => {
    const cell = L.cells[i];
    if (c.title) {
      opt.title.push({
        text: c.title, left: cell.titleLeft, top: cell.titleTop,
        textStyle: { fontSize: 19, fontWeight: 'bold', fontFamily: FONT, color: T.subTitle }
      });
    }

    if (c.kind === 'pie') {
      opt.series.push(...buildPie(c, i, cell, T).series);
    } else if (c.kind === 'radar') {
      const r = buildRadar(c, i, cell, T);
      opt.radar = opt.radar || [];
      opt.radar.push(r.radar);
      opt.series.push(...r.series);
    } else {
      // 直角坐标系图表用独立计数器，避免饼图/雷达图占位导致 gridIndex 错位
      const ci = opt.grid.length;
      const parts = buildCartesian(c, ci, cell, T);
      opt.grid.push({
        left: cell.left, top: cell.top, width: cell.width, height: cell.height,
        containLabel: true
      });
      opt.xAxis.push(parts.xAxis);
      opt.yAxis.push(parts.yAxis);
      opt.series.push(...parts.series);
    }
  });

  // 单图多系列图例
  if (charts.length === 1 && charts[0].kind !== 'pie' && charts[0].kind !== 'radar' &&
      Array.isArray(charts[0].series) && charts[0].series.length > 1) {
    opt.legend = [{
      top: reqTitle ? 72 : 6, left: 'center',
      data: charts[0].series.map((s, si) => s.name || `系列${si + 1}`),
      textStyle: { fontSize: 12, fontFamily: FONT, color: T.axisText },
      itemWidth: 14, itemHeight: 10
    }];
  }

  ['grid', 'title', 'xAxis', 'yAxis', 'legend', 'series'].forEach(k => {
    if (!opt[k] || !opt[k].length) delete opt[k];
  });
  opt.__size = size;
  return opt;
}

module.exports = { buildChartOption, SUPPORTED_KINDS };
