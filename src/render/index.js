'use strict';
const echarts = require('echarts');
const { Resvg } = require('@resvg/resvg-js');
const { getTheme } = require('../themes');
const { buildChartOption } = require('./chart');
const { buildTableOption } = require('./table');
const { applyWatermark } = require('./watermark');
const { toBase64, toFile } = require('../output');
const config = require('../config');

// 渲染总调度：参数(JSON) → ECharts SSR → SVG → PNG → 输出
function render(payload, req) {
  const type = payload.type;
  const themeName = payload.theme || 'ocean';
  const outputMode = payload.output || config.defaultOutput;
  const title = (payload.title || '').trim();
  const data = payload.data || {};

  let option, size;
  if (type === 'chart') {
    // 逃生通道：直接传原生 option
    if (data.option && typeof data.option === 'object') {
      const raw = optionsFromRawOption(data.option, payload, themeName, title);
      option = raw.option;
      size = raw.size;
    } else {
      const canvas = (payload.width || payload.height)
        ? { width: payload.width || 900, height: payload.height || 560 }
        : null;
      option = buildChartOption(data, themeName, title, canvas);
      size = option.__size;
    }
  } else if (type === 'table') {
    const built = buildTableOption(data, themeName, title, null);
    option = built.option;
    size = built.size;
  } else {
    const err = new Error(`不支持的 type: ${type}`);
    err.code = 4002;
    throw err;
  }

  // 收窄尺寸后删掉辅助字段，避免 setOption 报未知属性
  delete option.__size;

  // 水印：所有输出类型（图表/表格/option透传）统一追加，走 ECharts graphic
  if (payload.watermark) applyWatermark(option, size, payload.watermark);

  // SSR：echarts.init(null) + renderer svg + ssr
  const chart = echarts.init(null, null, {
    renderer: 'svg', ssr: true, width: size.width, height: size.height,
    devicePixelRatio: 1
  });
  let svg;
  try {
    chart.setOption(option);
    svg = chart.renderToSVGString();
  } finally {
    chart.dispose();
  }

  // SVG → PNG
  const png = new Resvg(svg, {
    background: 'white',
    font: { loadSystemFonts: true, defaultFontFamily: 'Microsoft YaHei' }
  }).render().asPng();

  const meta = { width: size.width, height: size.height };
  const out = outputMode === 'url'
    ? toFile(png, req, { title, filename: payload.filename })
    : toBase64(png);
  return Object.assign({}, out, meta);
}

function optionsFromRawOption(rawOption, payload, themeName, title) {
  const w = payload.width || 900;
  const h = payload.height || 560;
  const opt = Object.assign({ animation: false }, rawOption);
  if (title && !opt.graphic) {
    const T = getTheme(themeName);
    opt.graphic = [
      { type: 'rect', left: 0, top: 0, shape: { width: w, height: 64 }, style: { fill: T.titleBg } },
      { type: 'rect', left: 0, top: 0, shape: { width: 6, height: 64 }, style: { fill: T.accent } },
      { type: 'text', left: 'center', top: 16,
        style: { text: title, fill: T.titleText, font: "bold 32px 'Microsoft YaHei',sans-serif",
          textAlign: 'center', textVerticalAlign: 'top' } }
    ];
  }
  return { option: opt, size: { width: w, height: h } };
}

module.exports = { render };
