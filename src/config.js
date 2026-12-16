'use strict';
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

function intEnv(name, def) {
  const v = process.env[name];
  if (v === undefined || v === '') return def;
  const n = parseInt(v, 10);
  return Number.isFinite(n) && n > 0 ? n : def;
}

const config = {
  root: ROOT,
  port: intEnv('PORT', 3000),
  host: process.env.HOST || '0.0.0.0',
  // cluster worker 数：默认 CPU 核数，可用 WORKERS 覆盖
  workers: intEnv('WORKERS', require('os').cpus().length),
  // 单 worker 同时渲染上限，超了返回 429
  maxConcurrent: intEnv('MAX_CONCURRENT', 2),
  // 单次渲染超时（毫秒）
  renderTimeout: intEnv('RENDER_TIMEOUT', 30000),
  // 请求体大小上限（字节），默认 5MB
  maxBodyBytes: intEnv('MAX_BODY_BYTES', 5 * 1024 * 1024),
  // URL 模式输出目录与静态路由
  outputDir: path.join(ROOT, 'output'),
  imageRoute: '/images',
  // 图片有效期（小时），到期可被清理；<=0 表示不清理
  imageTTLHours: intEnv('IMAGE_TTL_HOURS', 24),
  // 基础 URL，用于拼图片下载地址；未设则用请求 Host
  baseUrl: process.env.BASE_URL || '',
  // 默认输出模式：base64 / url
  defaultOutput: process.env.DEFAULT_OUTPUT === 'url' ? 'url' : 'base64',
  // 日志目录
  logDir: path.join(ROOT, 'logs')
};

module.exports = config;
