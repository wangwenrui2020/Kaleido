'use strict';

// 计算画布尺寸：优先用调用方给的 width/height，否则按图表数推算
function computeCanvas(count, cols, rows, width, height) {
  if (width && height) return { width, height };
  if (count === 1) return { width: width || 900, height: height || 560 };
  const w = width || Math.max(900, cols * 480);
  const h = height || (98 + rows * 400);
  return { width: w, height: h };
}

// 像素级 grid 布局（避免百分比与固定标题栏高度冲突）
// opts: { width, height, hasTitle }
function computeLayout(count, cols, rows, opts) {
  const { width, height, hasTitle } = opts;

  if (cols && rows) {
    if (cols * rows < count) {
      const err = new Error(`layout ${cols}x${rows}=${cols * rows} 放不下 ${count} 个图表`);
      err.code = 4000;
      throw err;
    }
  } else if (cols && !rows) {
    rows = Math.ceil(count / cols);
  } else if (rows && !cols) {
    cols = Math.ceil(count / rows);
  } else {
    cols = count === 1 ? 1 : count <= 4 ? 2 : 3;
    rows = Math.ceil(count / cols);
  }

  const titleBarH = hasTitle ? 64 : 0;
  const padX = 24;
  const padTop = 14;
  const padBottom = 30;
  const gapY = 34;   // 行间留出子图标题位置
  const gapX = 22;

  const areaW = width - padX * 2;
  const areaH = height - titleBarH - padTop - padBottom;
  const cw = (areaW - gapX * (cols - 1)) / cols;
  const ch = (areaH - gapY * (rows - 1)) / rows;

  const cells = [];
  for (let i = 0; i < count; i++) {
    const c = i % cols;
    const r = Math.floor(i / cols);
    const x = padX + c * (cw + gapX);
    const y = titleBarH + padTop + r * (ch + gapY);
    cells.push({
      i, c, r,
      left: Math.round(x),
      top: Math.round(y + 34),        // 顶部留 34px 给子图标题
      width: Math.round(cw),
      height: Math.round(ch - 34),
      titleLeft: Math.round(x),
      titleTop: Math.round(y),
      titleWidth: Math.round(cw),
      // 供饼图/雷达图算中心用
      cellX: Math.round(x),
      cellY: Math.round(y),
      cellW: Math.round(cw),
      cellH: Math.round(ch)
    });
  }
  return { cols, rows, cells, count };
}

module.exports = { computeCanvas, computeLayout };
