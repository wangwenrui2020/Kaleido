'use strict';
const fs = require('fs');
const path = require('path');
const config = require('../config');
const { makeFilename, timeStamp, shortRand, resolveBaseUrl } = require('../util');

// 渲染 PNG 字节 → base64 data URI
function toBase64(pngBuffer) {
  return {
    output: 'base64',
    mime: 'image/png',
    image: `data:image/png;base64,${pngBuffer.toString('base64')}`
  };
}

// 清理自定义文件名：去目录、去非法字符、限长
function sanitizeCustomName(name) {
  let s = path.basename(String(name || '').trim());
  s = s.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_');
  s = s.replace(/\.png$/i, '');
  s = s.slice(0, 80).replace(/[. ]+$/g, '');
  return s;
}

// 渲染 PNG 字节 → 落盘 + 返回下载地址
// 文件名：{标题}_{YYYYMMDD-HHmmss-SSS}_{6位随机}.png
// 并发不重名：时间精确到毫秒 + 随机串，且用 wx 独占创建，冲突自动换名重试（跨 worker 同样安全）
function toFile(pngBuffer, req, opts = {}) {
  fs.mkdirSync(config.outputDir, { recursive: true });
  const title = opts.title || '';
  const custom = opts.filename ? sanitizeCustomName(opts.filename) : '';
  const MAX_TRIES = 8;
  let filename = '';
  for (let i = 0; i < MAX_TRIES; i++) {
    if (custom && i === 0) {
      filename = `${custom}.png`;
    } else if (custom) {
      // 自定义名冲突：追加时间戳+随机串，避免覆盖已有图片
      filename = `${custom}_${timeStamp()}_${shortRand()}.png`;
    } else {
      filename = makeFilename(title, 'png');
    }
    const filePath = path.join(config.outputDir, filename);
    try {
      fs.writeFileSync(filePath, pngBuffer, { flag: 'wx' });   // wx：文件已存在则报 EEXIST，绝不覆盖
      break;
    } catch (e) {
      if (e.code === 'EEXIST' && i < MAX_TRIES - 1) continue;
      throw e;
    }
  }

  const base = resolveBaseUrl(req);
  const expiresAt = config.imageTTLHours > 0
    ? new Date(Date.now() + config.imageTTLHours * 3600 * 1000).toISOString()
    : null;

  return {
    output: 'url',
    mime: 'image/png',
    url: `${base}${config.imageRoute}/${encodeURIComponent(filename)}`,
    filename,
    expiresAt
  };
}

// 清理过期图片（供定时调用；<=0 不清理）
function cleanupExpired() {
  if (config.imageTTLHours <= 0) return 0;
  const now = Date.now();
  const ttl = config.imageTTLHours * 3600 * 1000;
  let removed = 0;
  try {
    for (const f of fs.readdirSync(config.outputDir)) {
      if (!/\.png$/i.test(f)) continue;
      const p = path.join(config.outputDir, f);
      const age = now - fs.statSync(p).mtimeMs;
      if (age > ttl) { fs.unlinkSync(p); removed++; }
    }
  } catch (_) {}
  return removed;
}

module.exports = { toBase64, toFile, cleanupExpired };
