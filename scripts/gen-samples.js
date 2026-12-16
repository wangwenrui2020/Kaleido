'use strict';
/**
 * 生成全部示例/测试图片到 output/ 目录
 * 用法：node scripts/gen-samples.js
 */
const fs = require('fs');
const path = require('path');
const { render } = require('../src/render');

const OUT = path.join(__dirname, '..', 'output');
fs.mkdirSync(OUT, { recursive: true });

// ---------- 公共数据 ----------
const days = Array.from({ length: 28 }, (_, i) => {
  const d = new Date(2026, 10, 18 + i); // 11-18 ~ 12-15
  return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
});

const lte = [2.6, 2.8, 3.1, 3.4, 3.2, 2.9, 2.5, 2.2, 1.9, 1.7, 1.5, 1.3, 1.1, 1.4,
  1.8, 2.3, 2.7, 3.6, 3.9, 3.2, 2.6, 2.1, 1.8, 1.6, 1.4, 1.2, 1.1, 1.0];
const nr = [1.2, 1.4, 1.8, 2.2, 2.4, 2.8, 3.1, 3.0, 2.6, 2.2, 1.8, 1.5, 1.2, 1.0,
  0.9, 1.1, 1.4, 1.9, 2.3, 2.0, 1.7, 1.4, 1.2, 1.0, 0.8, 0.7, 0.6, 0.5];
const g45 = [1.1, 1.6, 2.0, 2.4, 2.8, 2.6, 2.2, 1.9, 1.5, 1.2, 0.9, 0.7, 0.5, 0.8,
  1.2, 1.8, 2.2, 2.9, 2.6, 2.1, 1.7, 1.3, 1.0, 0.7, 0.5, 0.3, 0.2, 0.1];

const lineChart = (title, data, threshold) => ({
  kind: 'line', title, categories: days,
  series: [{ name: title, data }],
  avgLines: [{ type: 'average', label: '均值' }],
  threshold: threshold ? [{ value: threshold, label: `阈值 ${threshold}` }] : undefined
});

// ---------- 图表样例 ----------
const samples = [];

samples.push({
  file: '01-line-avgline-threshold-ocean.png',
  payload: {
    type: 'chart', theme: 'ocean', title: '能耗指标趋势分析（单折线 · 均值线 + 阈值线）',
    data: { charts: [{ ...lineChart('杭州LTE能耗压降【天级】', lte, 3), yMin: 0, yMax: 6 }] }
  }
});

samples.push({
  file: '02-line-multi-series-ocean.png',
  payload: {
    type: 'chart', theme: 'ocean', title: '多指标趋势（单图多系列）',
    data: {
      charts: [{
        kind: 'line', title: 'LTE / NR / 4G5G 能耗压降对比', categories: days,
        series: [
          { name: 'LTE', data: lte },
          { name: 'NR', data: nr },
          { name: '4G5G总能耗增长率', data: g45 }
        ],
        avgLines: [{ type: 'average', label: '整体均值' }]
      }]
    }
  }
});

samples.push({
  file: '03-bar-grouped-ocean.png',
  payload: {
    type: 'chart', theme: 'ocean', title: '分组柱状图',
    data: {
      charts: [{
        kind: 'groupedBar', title: '季度目标完成情况', categories: ['Q1', 'Q2', 'Q3', 'Q4'],
        series: [
          { name: '实际', data: [186, 214, 198, 236] },
          { name: '计划', data: [180, 220, 210, 220] },
          { name: '去年同期', data: [160, 188, 190, 205] }
        ]
      }]
    }
  }
});

samples.push({
  file: '04-bar-stacked-ocean.png',
  payload: {
    type: 'chart', theme: 'ocean', title: '堆积柱状图',
    data: {
      charts: [{
        kind: 'stackedBar', title: '月度投资构成（万元）', categories: ['7月', '8月', '9月', '10月', '11月', '12月'],
        series: [
          { name: '5G新建', data: [120, 132, 101, 134, 90, 230] },
          { name: '4G扩容', data: [220, 182, 191, 234, 290, 330] },
          { name: '存量优化', data: [150, 232, 201, 154, 190, 330] }
        ]
      }]
    }
  }
});

samples.push({
  file: '05-pie-ocean.png',
  payload: {
    type: 'chart', theme: 'ocean', title: '饼图',
    data: {
      charts: [{
        kind: 'pie', title: '流量占比',
        series: [{
          name: '流量占比',
          data: [
            { name: '视频', value: 38 }, { name: '短视频/直播', value: 24 },
            { name: '即时通讯', value: 15 }, { name: '网页浏览', value: 13 },
            { name: '其他', value: 10 }
          ]
        }]
      }]
    }
  }
});

samples.push({
  file: '06-scatter-ocean.png',
  payload: {
    type: 'chart', theme: 'ocean', title: '散点图',
    data: {
      charts: [{
        kind: 'scatter', title: '各时段用户数与速率分布',
        categories: ['08时', '10时', '12时', '14时', '16时', '18时', '20时', '22时'],
        series: [{ name: '采样点', data: [32, 48, 61, 55, 72, 88, 95, 64] }]
      }]
    }
  }
});

samples.push({
  file: '07-bubble-ocean.png',
  payload: {
    type: 'chart', theme: 'ocean', title: '气泡图',
    data: {
      charts: [{
        kind: 'bubble', title: '站点规模 × 流量 × 用户数',
        categories: ['A', 'B', 'C', 'D', 'E', 'F'],
        series: [{ name: '站点', data: [[0, 20, 35], [1, 35, 55], [2, 15, 22], [3, 42, 70], [4, 28, 40], [5, 30, 26]] }]
      }]
    }
  }
});

samples.push({
  file: '08-radar-ocean.png',
  payload: {
    type: 'chart', theme: 'ocean', title: '雷达图',
    data: {
      charts: [{
        kind: 'radar', title: '方案能力对比',
        indicators: ['覆盖', '容量', '时延', '速率', '稳定性'],
        series: [
          { name: '方案A', data: [85, 78, 90, 72, 88] },
          { name: '方案B', data: [70, 92, 75, 85, 80] }
        ]
      }]
    }
  }
});

samples.push({
  file: '09-mixed-line-bar-ocean.png',
  payload: {
    type: 'chart', theme: 'ocean', title: '折线 + 柱状混合图',
    data: {
      charts: [{
        kind: 'bar', title: '流量与用户数（折柱混合）', categories: ['1月', '2月', '3月', '4月', '5月', '6月'],
        series: [
          { name: '数据流量(GB)', kind: 'bar', data: [120, 148, 165, 190, 172, 215] },
          { name: 'RRC用户数(百)', kind: 'line', data: [95, 110, 128, 140, 135, 160] }
        ]
      }]
    }
  }
});

samples.push({
  file: '10-grid-3x3-mixed-ocean.png',
  payload: {
    type: 'chart', theme: 'ocean', title: '核心指标总览（3列 × 3行 九宫格混合）',
    data: {
      cols: 3, rows: 3,
      charts: [
        { ...lineChart('LTE能耗压降', lte, 3), yMin: 0, yMax: 6 },
        { kind: 'bar', title: '小区数分布', categories: ['滨康天街外围', '地铁', '天街室内'], series: [{ name: '小区数', data: [70, 14, 24] }] },
        { kind: 'pie', title: '流量占比', series: [{ name: '占比', data: [{ name: '5G', value: 52 }, { name: '4G', value: 38 }, { name: '其他', value: 10 }] }] },
        { kind: 'groupedBar', title: '季度完成情况', categories: ['Q1', 'Q2', 'Q3', 'Q4'], series: [{ name: '实际', data: [186, 214, 198, 236] }, { name: '计划', data: [180, 220, 210, 220] }] },
        { kind: 'stackedBar', title: '投资构成', categories: ['9月', '10月', '11月', '12月'], series: [{ name: '5G', data: [101, 134, 90, 230] }, { name: '4G', data: [191, 234, 290, 330] }] },
        { kind: 'scatter', title: '时段分布', categories: ['08时', '10时', '12时', '14时', '16时', '18时'], series: [{ name: '用户', data: [32, 48, 61, 55, 72, 88] }] },
        { kind: 'radar', title: '能力雷达', indicators: ['覆盖', '容量', '时延', '速率', '稳定性'], series: [{ name: '方案A', data: [85, 78, 90, 72, 88] }] },
        { kind: 'bar', title: '折柱混合', categories: ['1月', '2月', '3月', '4月'], series: [{ name: '流量', kind: 'bar', data: [120, 148, 165, 190] }, { name: '用户', kind: 'line', data: [95, 110, 128, 140] }] },
        { kind: 'line', title: '多指标折线', categories: ['1月', '2月', '3月', '4月', '5月'], series: [{ name: 'LTE', data: lte.slice(0, 5) }, { name: 'NR', data: nr.slice(0, 5) }] }
      ]
    }
  }
});

samples.push({
  file: '11-grid-2col-3row-line-ocean.png',
  payload: {
    type: 'chart', theme: 'ocean', title: '核心指标趋势总览（2列 × 3行）',
    data: {
      cols: 2, rows: 3,
      charts: [
        { ...lineChart('数据流量【天级】', lte.filter(v => v < 4), 3), yMin: 0, yMax: 6 },
        { ...lineChart('RRC连接用户数【天级】', nr.map(v => Math.round(v * 100)), 150), yMin: 0, yMax: 350 },
        { kind: 'line', title: '无线接通率(%)', categories: days.slice(0, 14), series: [{ name: '接通率', data: [99.61, 99.62, 99.49, 99.55, 99.68, 99.71, 99.64, 99.58, 99.72, 99.69, 99.75, 99.66, 99.60, 99.63] }], avgLines: [{ type: 'average', label: '均值' }], yMin: 99.4, yMax: 99.8 },
        { kind: 'line', title: '无线掉线率(%)', categories: days.slice(0, 14), series: [{ name: '掉线率', data: [0.01, 0.02, 0.01, 0.03, 0.01, 0.02, 0.01, 0.01, 0.02, 0.01, 0.01, 0.02, 0.01, 0.01] }], avgLines: [{ type: 'average', label: '均值' }], threshold: [{ value: 0.05, label: '预警线 0.05' }] },
        { kind: 'line', title: '上行速率(Mbps)', categories: days.slice(0, 14), series: [{ name: '上行', data: [4.2, 4.5, 4.1, 4.8, 5.0, 4.6, 4.3, 4.9, 5.2, 4.7, 4.4, 5.1, 4.8, 4.6] }], avgLines: [{ type: 'average', label: '均值' }] },
        { kind: 'line', title: '下行速率(Mbps)', categories: days.slice(0, 14), series: [{ name: '下行', data: [35, 38, 34, 42, 45, 40, 36, 44, 48, 41, 37, 46, 43, 39] }], avgLines: [{ type: 'average', label: '均值' }] }
      ]
    }
  }
});

samples.push({
  file: '12-grid-1col-3row-bar-ocean.png',
  payload: {
    type: 'chart', theme: 'ocean', title: '站点容量对比（1列 × 3行）',
    data: {
      cols: 1, rows: 3,
      charts: [
        { kind: 'bar', title: '数据流量(GB)', categories: ['滨康天街外围', '地铁', '滨康天街室内'], series: [{ name: '流量', data: [66.81, 10.77, 7.54] }] },
        { kind: 'bar', title: 'RRC连接最大用户数', categories: ['滨康天街外围', '地铁', '滨康天街室内'], series: [{ name: '用户数', data: [1745, 426, 317] }] },
        { kind: 'bar', title: '无线接通率(%)', categories: ['滨康天街外围', '地铁', '滨康天街室内'], series: [{ name: '接通率', data: [99.61, 99.62, 99.49] }], yMin: 99, threshold: [{ value: 99.5, label: '考核线 99.5' }] }
      ]
    }
  }
});

// 三套备选主题（同一张折线图）
['sky', 'indigo', 'slate'].forEach((theme, idx) => {
  samples.push({
    file: `1${3 + idx}-line-theme-${theme}.png`,
    payload: {
      type: 'chart', theme, title: `主题对比 · ${theme}`,
      data: { charts: [{ ...lineChart('杭州NR能耗压降【天级】', nr, 1), yMin: 0, yMax: 4 }] }
    }
  });
});

// ---------- 表格样例 ----------
const emergencyColumns = [
  { title: '序号', width: 50 },
  { title: '时间', width: 130 },
  { title: '场景', width: 130 },
  { title: '小区数', width: 70 },
  { title: '数据流量\n(GB/较日常)', width: 150, type: 'delta' },
  { title: 'RRC连接最大\n用户数\n(个/较日常)', width: 165, type: 'delta' },
  { title: '无线接通率\n(%)', width: 110 },
  { title: '无线掉线率\n(%)', width: 100 }
];
const emergencyRows = [
  ['0', { text: '26年12月15日', sub: '09时45分', type: 'twoLine' }, '滨康天街外围', 70, [66.81, 72.19], [1745, -10.97], '99.61', '0.01'],
  ['1', { text: '26年12月15日', sub: '09时45分', type: 'twoLine' }, '地铁', 14, [10.77, -5.11], [426, -9.94], '99.62', '0.0'],
  ['2', { text: '26年12月15日', sub: '09时45分', type: 'twoLine' }, '滨康天街室内', 24, [7.54, -10.56], [317, 2.26], '99.49', '0.06']
];
const tableTitle = '【应急保障】杭州滨康龙湖天街开业（NR）';
['ocean', 'sky', 'indigo', 'slate'].forEach((theme, idx) => {
  samples.push({
    file: `${16 + idx}-table-emergency-${theme}.png`,
    payload: { type: 'table', theme, title: tableTitle, data: { columns: emergencyColumns, rows: emergencyRows } }
  });
});

// ---------- 水印样例（图表 + 表格，所有输出类型通用） ----------
samples.push({
  file: '20-watermark-chart-ocean.png',
  payload: {
    type: 'chart', theme: 'ocean', title: '销售额趋势分析（带水印）',
    watermark: '内部资料 禁止外传',
    data: {
      charts: [{
        kind: 'line', title: '月度销售额',
        categories: ['1月', '2月', '3月', '4月', '5月', '6月'],
        series: [{ name: '销售额', data: [120, 200, 150, 180, 230, 210] }],
        avgLines: [{ type: 'average', label: '均值' }],
        threshold: [{ value: 200, label: '目标' }]
      }]
    }
  }
});
samples.push({
  file: '21-watermark-table-ocean.png',
  payload: {
    type: 'table', theme: 'ocean', title: tableTitle,
    watermark: { text: '内部资料 禁止外传', opacity: 0.14, fontSize: 22, rotate: -25 },
    data: { columns: emergencyColumns, rows: emergencyRows }
  }
});

// ---------- 生成 ----------
const results = [];
for (const s of samples) {
  try {
    const r = render(s.payload, {});
    const b64 = r.image.split(',')[1];
    fs.writeFileSync(path.join(OUT, s.file), Buffer.from(b64, 'base64'));
    results.push(`OK   ${s.file}  ${r.width}x${r.height}`);
  } catch (e) {
    results.push(`FAIL ${s.file}  ${e.message}`);
  }
}
console.log(results.join('\n'));
const failed = results.filter(x => x.startsWith('FAIL')).length;
console.log(`\n共 ${results.length} 张，成功 ${results.length - failed}，失败 ${failed}`);
