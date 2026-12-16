'use strict';
const fs = require('fs');
const path = require('path');
const config = require('./config');
const { validate } = require('./schema/validate');
const { render } = require('./render');
const { ok, fail, logger } = require('./util');

// 每个 worker 内的并发计数（限流）
let inFlight = 0;

function sendJson(res, status, body) {
  const s = JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(s) });
  res.end(s);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', d => {
      size += d.length;
      if (size > config.maxBodyBytes) {
        reject(Object.assign(new Error('请求体过大'), { code: 4000, status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(d);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function handleRender(req, res) {
  const start = Date.now();
  let payload;
  try {
    const raw = await readBody(req);
    if (!raw) return sendJson(res, 400, fail(4000, '请求体为空'));
    try {
      payload = JSON.parse(raw);
    } catch (_) {
      return sendJson(res, 400, fail(4000, '请求体不是合法 JSON'));
    }

    validate(payload);

    if (inFlight >= config.maxConcurrent) {
      return sendJson(res, 429, fail(4290, '服务繁忙，请重试'));
    }
    inFlight++;
    try {
      const data = render(payload, req);
      const body = ok(data);
      logger.info(`render ok type=${payload.type} theme=${payload.theme || 'ocean'} ` +
        `output=${data.output} ${data.width}x${data.height} ${Date.now() - start}ms`);
      sendJson(res, 200, body);
    } finally {
      inFlight--;
    }
  } catch (e) {
    const code = e.code || 5000;
    const status = e.status || (code === 4290 ? 429 : (code >= 4000 && code < 5000 ? 400 : 500));
    logger.error(`render fail code=${code} msg=${e.message}`);
    if (code >= 5000) logger.error(e.stack || '');
    sendJson(res, status, fail(code, e.message));
  }
}

function handleImage(req, res, pathname) {
  // GET /images/{filename}
  const name = decodeURIComponent(pathname.slice(config.imageRoute.length + 1));
  const safe = path.basename(name);
  const filePath = path.join(config.outputDir, safe);
  if (!/\.png$/i.test(safe) || !fs.existsSync(filePath)) {
    return sendJson(res, 404, fail(4000, '图片不存在或已过期'));
  }
  const buf = fs.readFileSync(filePath);
  res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': buf.length, 'Cache-Control': 'no-cache' });
  res.end(buf);
}

function createServer() {
  const http = require('http');
  return http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const pathname = url.pathname;

    if (req.method === 'POST' && pathname === '/api/render') {
      return handleRender(req, res);
    }
    if (req.method === 'GET' && pathname === '/health') {
      return sendJson(res, 200, ok({ status: 'ok', pid: process.pid }));
    }
    if (req.method === 'GET' && pathname.startsWith(config.imageRoute + '/')) {
      return handleImage(req, res, pathname);
    }
    sendJson(res, 404, fail(4000, 'not found'));
  });
}

module.exports = { createServer };
