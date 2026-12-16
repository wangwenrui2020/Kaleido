'use strict';
const { getTheme } = require('../themes');

const FONT = "'Microsoft YaHei','WenQuanYi Micro Hei','Noto Sans CJK SC',sans-serif";

// 四级字号默认值（用户要求：标题/表头/正文/副行明显区分）
const DEFAULT_FONT_SIZES = { title: 32, header: 16, cell: 14, sub: 12 };

const font = (size, weight) => `${weight ? weight + ' ' : ''}${size}px ${FONT}`;

// 粗略估算文字宽度（CJK 按 1 个字号宽，西文约 0.56 个字号宽），用于保证列宽/画布不被文字撑破
function charWidth(ch, size, bold) {
  const code = ch.codePointAt(0);
  if (code >= 0x2e80) return size;
  if (ch === ' ') return size * 0.3;
  return size * (bold ? 0.6 : 0.56);
}
function estTextWidth(str, size, bold) {
  let w = 0;
  for (const ch of String(str)) w += charWidth(ch, size, bold);
  return w;
}

// 判断是否为 delta 单元格：[值, 百分比]
function isDeltaCell(cell) {
  return Array.isArray(cell) && cell.length >= 2 &&
    typeof cell[0] !== 'object' && (typeof cell[1] === 'number' || typeof cell[1] === 'string');
}

// 判断是否两行纯文本单元格：{text, sub, type:'twoLine'}
function isTwoLineCell(cell) {
  return cell && typeof cell === 'object' && !Array.isArray(cell) &&
    cell.sub !== undefined && (cell.type === 'twoLine' || cell.text !== undefined);
}

// 构建表格 option（ECharts graphic 组件，ECharts SSR 原生能力）
function buildTableOption(data, themeName, reqTitle, canvas) {
  const T = getTheme(themeName);
  const fs = Object.assign({}, DEFAULT_FONT_SIZES, data.fontSizes || {});
  const columns = Array.isArray(data.columns) ? data.columns : [];
  const rows = Array.isArray(data.rows) ? data.rows : [];
  if (!columns.length) throw new Error('columns 不能为空');

  const pad = 14;
  // 列宽：用户给的值若装不下表头文字（含 16px 加粗），自动撑到够宽，避免文字压线/被裁
  const widths = columns.map(c => {
    const lines = String(c.title || '').split('\n');
    const need = Math.ceil(Math.max(...lines.map(l => estTextWidth(l, fs.header, true)), 0)) + 28;
    return Math.max(c.width || 120, need, 60);
  });
  let totalW = widths.reduce((a, b) => a + b, 0) + pad * 2;
  // 标题比表格宽时横向撑开，避免标题被裁
  if (reqTitle) {
    const titleNeed = Math.ceil(estTextWidth(reqTitle, fs.title, true)) + 64;
    if (titleNeed > totalW) totalW = titleNeed;
  }
  const titleH = 68;
  const headH = Math.max(56, fs.header * (maxHeaderLines(columns)) + 20);
  const rowH = Math.max(54, fs.cell + fs.sub + 24);
  const showTitle = !!reqTitle;
  const titleOffset = showTitle ? titleH : 0;
  const totalH = titleOffset + headH + rows.length * rowH + 16;

  const G = [];

  // 标题栏（x/y + textAlign center 才是真正的居中锚点；用 left 会被 ECharts 当成包围盒左边界而偏右）
  if (showTitle) {
    G.push({ type: 'rect', left: 0, top: 0,
      shape: { width: totalW, height: titleH }, style: { fill: T.titleBg } });
    G.push({ type: 'rect', left: 0, top: 0,
      shape: { width: 6, height: titleH }, style: { fill: T.accent } });
    G.push({ type: 'text', x: totalW / 2, y: titleH / 2,
      style: { text: reqTitle, fill: T.titleText, font: font(fs.title, 'bold'),
        textAlign: 'center', textVerticalAlign: 'middle' } });
  }

  // 表头
  let y = titleOffset;
  G.push({ type: 'rect', left: 0, top: y,
    shape: { width: totalW, height: headH }, style: { fill: T.headBg } });
  G.push({ type: 'line', shape: { x1: 0, y1: y, x2: totalW, y2: y },
    style: { stroke: T.accent, lineWidth: 1.5 } });
  G.push({ type: 'line', shape: { x1: 0, y1: y + headH, x2: totalW, y2: y + headH },
    style: { stroke: T.accent, lineWidth: 1.5 } });
  let x = pad;
  columns.forEach((col, ci) => {
    const lines = String(col.title || '').split('\n');
    const w = widths[ci], lh = fs.header + 4;
    const startY = y + headH / 2 - (lines.length - 1) * lh / 2;
    lines.forEach((ln, k) => {
      G.push({ type: 'text', x: x + w / 2, y: startY + k * lh,
        style: { text: ln, fill: T.headText, font: font(fs.header, 'bold'),
          textAlign: 'center', textVerticalAlign: 'middle' } });
    });
    if (ci > 0) G.push({ type: 'line', shape: { x1: x, y1: y, x2: x, y2: y + headH },
      style: { stroke: T.border, lineWidth: 1 } });
    x += w;
  });
  y += headH;

  // 数据行
  rows.forEach((row, ri) => {
    G.push({ type: 'rect', left: 0, top: y,
      shape: { width: totalW, height: rowH },
      style: { fill: data.zebra === false || ri % 2 === 0 ? T.rowOdd : T.rowEven } });
    let cx = pad;
    row.forEach((cell, ci) => {
      const w = widths[ci], midX = cx + w / 2;
      const col = columns[ci] || {};

      if (isDeltaCell(cell)) {
        // 涨跌双色：[当前值, 百分比]，正=红↑ 负=绿↓
        const val = cell[0];
        const pct = Number(cell[1]);
        const upIs = col.upIs === 'down' ? 'down' : 'up';
        // 判定方向：pct 的符号；upIs=down 表示数值下降算"升"(红)
        const isUp = upIs === 'up' ? pct >= 0 : pct <= 0;
        const color = isUp ? T.up : T.down;
        const arrow = pct >= 0 ? '↑' : '↓';
        const pctText = `${arrow} ${Math.abs(pct).toFixed(2)}%`;
        G.push({ type: 'text', x: midX, y: y + rowH / 2 - fs.sub / 2 - 2,
          style: { text: String(val), fill: T.mainText, font: font(fs.cell, 'bold'),
            textAlign: 'center', textVerticalAlign: 'middle' } });
        G.push({ type: 'text', x: midX, y: y + rowH / 2 + fs.cell / 2 + 2,
          style: { text: pctText, fill: color, font: font(fs.sub),
            textAlign: 'center', textVerticalAlign: 'middle' } });
      } else if (isTwoLineCell(cell)) {
        // 两行纯文本（时间列）：不受涨跌色影响
        G.push({ type: 'text', x: midX, y: y + rowH / 2 - fs.sub / 2 - 2,
          style: { text: String(cell.text), fill: T.mainText, font: font(fs.cell, 'bold'),
            textAlign: 'center', textVerticalAlign: 'middle' } });
        G.push({ type: 'text', x: midX, y: y + rowH / 2 + fs.cell / 2 + 2,
          style: { text: String(cell.sub), fill: T.subText, font: font(fs.sub),
            textAlign: 'center', textVerticalAlign: 'middle' } });
      } else {
        // 普通单元格，全部居中；首列（序号）弱化
        const isIndex = ci === 0;
        G.push({ type: 'text', x: midX, y: y + rowH / 2,
          style: { text: String(cell == null ? '' : cell),
            fill: isIndex ? T.subText : T.mainText, font: font(fs.cell),
            textAlign: 'center', textVerticalAlign: 'middle' } });
      }
      if (ci > 0) G.push({ type: 'line', shape: { x1: cx, y1: y, x2: cx, y2: y + rowH },
        style: { stroke: T.border, lineWidth: 1 } });
      cx += w;
    });
    G.push({ type: 'line', shape: { x1: 0, y1: y + rowH, x2: totalW, y2: y + rowH },
      style: { stroke: T.border, lineWidth: 1 } });
    y += rowH;
  });

  return {
    option: { animation: false, backgroundColor: '#ffffff', graphic: G },
    size: { width: totalW, height: totalH }
  };
}

function maxHeaderLines(columns) {
  return columns.reduce((m, c) => Math.max(m, String(c.title || '').split('\n').length), 1);
}

module.exports = { buildTableOption, DEFAULT_FONT_SIZES };
