'use strict';
const { hasTheme } = require('../themes');
const { SUPPORTED_KINDS } = require('../render/chart');

// 错误码
const ERR = {
  OK: 0,
  PARAM: 4000,
  MISSING: 4001,
  TYPE: 4002,
  KIND: 4003,
  THEME: 4004,
  DATA: 4005,
  BUSY: 4290,
  RENDER: 5000,
  IO: 5001
};

function bad(code, message) {
  const e = new Error(message);
  e.code = code;
  return e;
}

// 校验并规范化入参；抛出的错误带 code
function validate(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw bad(ERR.PARAM, '请求体必须是 JSON 对象');
  }
  const type = payload.type;
  if (type !== 'chart' && type !== 'table') {
    throw bad(ERR.TYPE, 'type 必须为 chart 或 table');
  }
  // 标题必填（chart/table 通用，URL 模式还用于生成图片文件名）
  if (typeof payload.title !== 'string' || !payload.title.trim()) {
    throw bad(ERR.MISSING, '缺少 title：标题为必填项');
  }
  if (payload.title.trim().length > 200) {
    throw bad(ERR.PARAM, 'title 过长（最多 200 字符）');
  }
  if (payload.theme !== undefined && !hasTheme(payload.theme)) {
    throw bad(ERR.THEME, `theme 不支持: ${payload.theme}（可选 ocean/sky/indigo/slate）`);
  }
  if (payload.output !== undefined && payload.output !== 'base64' && payload.output !== 'url') {
    throw bad(ERR.PARAM, 'output 必须为 base64 或 url');
  }
  if (payload.width !== undefined && payload.width !== null && !(Number(payload.width) > 0)) {
    throw bad(ERR.PARAM, 'width 必须为正数');
  }
  if (payload.height !== undefined && payload.height !== null && !(Number(payload.height) > 0)) {
    throw bad(ERR.PARAM, 'height 必须为正数');
  }
  // 水印：字符串或对象，text 不能为空
  if (payload.watermark !== undefined && payload.watermark !== null) {
    const wm = payload.watermark;
    if (typeof wm === 'string') {
      if (!wm.trim()) throw bad(ERR.PARAM, 'watermark 不能为空字符串');
      if (wm.length > 100) throw bad(ERR.PARAM, 'watermark 文字过长（最多 100 字符）');
    } else if (typeof wm === 'object' && !Array.isArray(wm)) {
      if (typeof wm.text !== 'string' || !wm.text.trim()) {
        throw bad(ERR.PARAM, 'watermark.text 不能为空');
      }
      if (wm.opacity !== undefined && !(Number(wm.opacity) >= 0 && Number(wm.opacity) <= 1)) {
        throw bad(ERR.PARAM, 'watermark.opacity 必须在 0~1 之间');
      }
      if (wm.fontSize !== undefined && !(Number(wm.fontSize) > 0)) {
        throw bad(ERR.PARAM, 'watermark.fontSize 必须为正数');
      }
      if (wm.rotate !== undefined && !Number.isFinite(Number(wm.rotate))) {
        throw bad(ERR.PARAM, 'watermark.rotate 必须为数字（角度）');
      }
    } else {
      throw bad(ERR.PARAM, 'watermark 必须为字符串或对象');
    }
  }

  const data = payload.data;
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw bad(ERR.MISSING, '缺少 data');
  }

  if (type === 'chart') {
    if (data.option && typeof data.option === 'object') {
      // 逃生通道：原样透传
      return;
    }
    if (!Array.isArray(data.charts) || data.charts.length === 0) {
      throw bad(ERR.MISSING, '参数错误：charts 不能为空');
    }
    data.charts.forEach((c, i) => {
      if (!c || typeof c !== 'object') throw bad(ERR.DATA, `charts[${i}] 必须是对象`);
      if (!SUPPORTED_KINDS.has(c.kind)) {
        throw bad(ERR.KIND, `charts[${i}].kind 不支持: ${c.kind}`);
      }
      if (!Array.isArray(c.series) || c.series.length === 0) {
        throw bad(ERR.DATA, `charts[${i}].series 不能为空`);
      }
      if (c.kind !== 'pie' && c.kind !== 'radar' &&
          (!Array.isArray(c.categories) || c.categories.length === 0)) {
        throw bad(ERR.DATA, `charts[${i}].categories 不能为空`);
      }
    });
    if (data.cols !== undefined && !(Number(data.cols) > 0)) throw bad(ERR.PARAM, 'cols 必须为正数');
    if (data.rows !== undefined && !(Number(data.rows) > 0)) throw bad(ERR.PARAM, 'rows 必须为正数');
  } else {
    if (!Array.isArray(data.columns) || data.columns.length === 0) {
      throw bad(ERR.MISSING, 'columns 不能为空');
    }
    if (!Array.isArray(data.rows) || data.rows.length === 0) {
      throw bad(ERR.MISSING, 'rows 不能为空');
    }
    // 列数一致性：允许行长度 <= columns 长度
    data.columns.forEach((c, i) => {
      if (!c || typeof c !== 'object') throw bad(ERR.DATA, `columns[${i}] 必须是对象`);
    });
  }
}

module.exports = { validate, ERR };
