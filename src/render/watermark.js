'use strict';

// 水印模块：用 ECharts graphic 旋转文字平铺覆盖整张画布（纯 ECharts SSR 能力，无额外依赖）
const FONT = "'Microsoft YaHei','WenQuanYi Micro Hei','Noto Sans CJK SC',sans-serif";

// 规范化入参：支持 "水印文字" 简写，或 {text, fontSize, opacity, color, rotate, gapX, gapY} 完整对象
function normalizeWatermark(wm, size) {
  if (wm === undefined || wm === null) return null;
  const cfg = (typeof wm === 'string') ? { text: wm } : (typeof wm === 'object' ? wm : null);
  if (!cfg) return null;
  const text = cfg.text != null ? String(cfg.text).trim() : '';
  if (!text) return null;

  const minDim = Math.min(size.width || 900, size.height || 560);
  const fontSize = Number(cfg.fontSize) > 0
    ? Number(cfg.fontSize)
    : Math.max(18, Math.min(48, Math.round(minDim / 24)));
  const rotateDeg = Number.isFinite(Number(cfg.rotate)) ? Number(cfg.rotate) : -30;
  const opacity = (Number(cfg.opacity) >= 0 && Number(cfg.opacity) <= 1)
    ? Number(cfg.opacity)
    : 0.14;
  const gapX = Number(cfg.gapX) > 0 ? Number(cfg.gapX) : Math.max(fontSize * 10, 240);
  const gapY = Number(cfg.gapY) > 0 ? Number(cfg.gapY) : Math.max(fontSize * 6, 150);

  return {
    text,
    fontSize,
    rotate: rotateDeg * Math.PI / 180,
    opacity,
    color: cfg.color || '#64748b',
    gapX,
    gapY
  };
}

// 生成水印 graphic 元素数组（斜向平铺、隔行错位，覆盖整张画布）
function buildWatermarkElements(wm, size) {
  const cfg = normalizeWatermark(wm, size);
  if (!cfg) return [];
  const els = [];
  const { text, fontSize, rotate, opacity, color, gapX, gapY } = cfg;
  // 旋转后覆盖范围要外扩，避免边角露出
  const padX = gapX;
  const padY = gapY;
  let row = 0;
  for (let y = -padY; y <= size.height + padY; y += gapY, row++) {
    const offset = (row % 2) * (gapX / 2);   // 隔行错位，避免竖直接缝
    for (let x = -padX; x <= size.width + padX; x += gapX) {
      els.push({
        type: 'text',
        silent: true,
        z: 100,
        x: x + offset,
        y,
        rotation: rotate,
        style: {
          text,
          fill: color,
          opacity,
          font: `bold ${fontSize}px ${FONT}`,
          textAlign: 'center',
          textVerticalAlign: 'middle'
        }
      });
    }
  }
  return els;
}

// 把水印挂到已有 option 上（追加到 graphic 最后，保证盖在内容之上）
function applyWatermark(option, size, wm) {
  const els = buildWatermarkElements(wm, size);
  if (!els.length) return option;
  if (!option.graphic) {
    option.graphic = els;
  } else if (Array.isArray(option.graphic)) {
    option.graphic = option.graphic.concat(els);
  } else {
    option.graphic = [option.graphic].concat(els);
  }
  return option;
}

module.exports = { applyWatermark, normalizeWatermark, buildWatermarkElements };
