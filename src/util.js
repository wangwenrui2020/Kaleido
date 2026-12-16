'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('./config');

// 轻量日志：写 logs/kaleido-YYYY-MM-DD.log，同时输出到控制台
function log(level, ...args) {
  const ts = new Date().toISOString();
  const line = `[${ts}] [${level}] ${args.map(a => typeof a === 'string' ? a : JSON.stringify(a)).join(' ')}`;
  if (process.env.NODE_ENV !== 'test') console.log(line);
  try {
    fs.mkdirSync(config.logDir, { recursive: true });
    const day = new Date().toISOString().slice(0, 10);
    fs.appendFileSync(path.join(config.logDir, `kaleido-${day}.log`), line + '\n');
  } catch (_) { /* 日志失败不影响主流程 */ }
}

const logger = {
  info: (...a) => log('INFO', ...a),
  warn: (...a) => log('WARN', ...a),
  error: (...a) => log('ERROR', ...a)
};

// 时间戳：20261216-113012-482（本地时间，含毫秒）
function timeStamp(d = new Date()) {
  const p = (n, len = 2) => String(n).padStart(len, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}-${p(d.getMilliseconds(), 3)}`;
}

// 短随机串：6 位十六进制（配合 wx 独占写，保证并发不重名）
function shortRand() {
  return crypto.randomBytes(3).toString('hex');
}

// 标题 → 文件名安全片段：保留中英文/数字/下划线/连字符，其余折成下划线，限长 40 字符
function titleSlug(title, maxLen = 40) {
  let s = String(title || '').trim();
  s = s.replace(/[\\/:*?"<>|\u0000-\u001f\s]+/g, '_');
  s = s.replace(/[^\p{L}\p{N}_-]/gu, '');
  s = s.replace(/_+/g, '_').replace(/^[_-]+|[_-]+$/g, '');
  if (s.length > maxLen) s = s.slice(0, maxLen).replace(/[_-]+$/g, '');
  return s || 'chart';
}

// 生成唯一文件名：{标题}_{YYYYMMDD-HHmmss-SSS}_{6位随机}.{ext}
// 例：应急保障_杭州滨康龙湖天街开业_NR_20261216-113012-482_3f9a2c.png
function makeFilename(title, ext = 'png') {
  return `${titleSlug(title)}_${timeStamp()}_${shortRand()}.${ext}`;
}

// 统一响应包装
function ok(data) {
  return { success: true, code: 0, message: 'ok', data };
}

function fail(code, message) {
  return { success: false, code, message, data: null };
}

// 从请求 Host 拼基础 URL
function resolveBaseUrl(req) {
  if (config.baseUrl) return config.baseUrl.replace(/\/$/, '');
  const host = req && req.headers && req.headers.host ? req.headers.host : `127.0.0.1:${config.port}`;
  return `http://${host}`;
}

module.exports = { logger, makeFilename, titleSlug, timeStamp, shortRand, ok, fail, resolveBaseUrl };
