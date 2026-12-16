'use strict';

// 4 套主题，图表与表格共用同一组主题名，保证视觉统一。
// 颜色值全部为 ECharts 原生支持格式（十六进制 / rgba）。

const THEMES = {
  ocean: {
    name: 'ocean',
    titleBg: '#1e3a8a', accent: '#3b82f6', titleText: '#ffffff',
    // 折线/柱状
    line: '#2563eb',
    areaTop: 'rgba(59,130,246,0.30)', areaBottom: 'rgba(59,130,246,0.02)',
    grid: '#e8eefb', axis: '#8aa0c4', axisText: '#64748b', subTitle: '#1e3a8a',
    threshold: '#dc2626', threshold2: '#ea580c',
    markBg: '#1e3a8a', markText: '#ffffff',
    // 图表系列多色（分组/多指标用）
    series: ['#2563eb', '#3b82f6', '#60a5fa', '#0ea5e9', '#6366f1', '#8b5cf6', '#14b8a6', '#f59e0b'],
    // 表格
    headBg: '#dbe4f3', headText: '#22304a', rowOdd: '#ffffff', rowEven: '#f4f8fd',
    border: '#dbe3f0', mainText: '#1f2937', up: '#dc2626', down: '#059669', subText: '#64748b'
  },
  sky: {
    name: 'sky',
    titleBg: '#0284c7', accent: '#38bdf8', titleText: '#ffffff',
    line: '#0ea5e9',
    areaTop: 'rgba(14,165,233,0.28)', areaBottom: 'rgba(14,165,233,0.02)',
    grid: '#e0f2fe', axis: '#7dd3fc', axisText: '#64748b', subTitle: '#0369a1',
    threshold: '#e11d48', threshold2: '#f59e0b',
    markBg: '#0369a1', markText: '#ffffff',
    series: ['#0ea5e9', '#38bdf8', '#0284c7', '#06b6d4', '#6366f1', '#8b5cf6', '#14b8a6', '#f59e0b'],
    headBg: '#e0f2fe', headText: '#0369a1', rowOdd: '#ffffff', rowEven: '#f0f9ff',
    border: '#cbe6f6', mainText: '#0c4a6e', up: '#e11d48', down: '#0d9488', subText: '#64748b'
  },
  indigo: {
    name: 'indigo',
    titleBg: '#312e81', accent: '#6366f1', titleText: '#ffffff',
    line: '#4f46e5',
    areaTop: 'rgba(99,102,241,0.28)', areaBottom: 'rgba(99,102,241,0.02)',
    grid: '#eef2ff', axis: '#a5b4fc', axisText: '#64748b', subTitle: '#3730a3',
    threshold: '#dc2626', threshold2: '#f59e0b',
    markBg: '#3730a3', markText: '#ffffff',
    series: ['#4f46e5', '#6366f1', '#818cf8', '#0ea5e9', '#8b5cf6', '#a855f7', '#14b8a6', '#f59e0b'],
    headBg: '#eef2ff', headText: '#3730a3', rowOdd: '#ffffff', rowEven: '#f5f6fe',
    border: '#dfe3f6', mainText: '#1e1b4b', up: '#dc2626', down: '#059669', subText: '#64748b'
  },
  slate: {
    name: 'slate',
    titleBg: '#0f172a', accent: '#2563eb', titleText: '#f1f5f9',
    line: '#3b82f6',
    areaTop: 'rgba(59,130,246,0.26)', areaBottom: 'rgba(59,130,246,0.02)',
    grid: '#eef2f7', axis: '#94a3b8', axisText: '#64748b', subTitle: '#0f172a',
    threshold: '#dc2626', threshold2: '#ea580c',
    markBg: '#1e293b', markText: '#ffffff',
    series: ['#3b82f6', '#2563eb', '#60a5fa', '#0ea5e9', '#6366f1', '#8b5cf6', '#14b8a6', '#f59e0b'],
    headBg: '#e2e8f0', headText: '#1e293b', rowOdd: '#ffffff', rowEven: '#f1f5f9',
    border: '#cbd5e1', mainText: '#0f172a', up: '#dc2626', down: '#059669', subText: '#64748b'
  }
};

const DEFAULT_THEME = 'ocean';

function getTheme(name) {
  return THEMES[name] || THEMES[DEFAULT_THEME];
}

function hasTheme(name) {
  return Object.prototype.hasOwnProperty.call(THEMES, name);
}

module.exports = { THEMES, DEFAULT_THEME, getTheme, hasTheme };
