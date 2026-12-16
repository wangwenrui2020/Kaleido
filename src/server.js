'use strict';
const cluster = require('cluster');
const os = require('os');
const config = require('./config');
const { logger } = require('./util');
const { createServer } = require('./router');

// cluster：master 负责 fork 与拉起，worker 各自监听同一端口
if (cluster.isMaster || cluster.isPrimary) {
  const n = config.workers;
  logger.info(`Kaleido master starting, workers=${n}, port=${config.port}`);
  for (let i = 0; i < n; i++) cluster.fork();
  cluster.on('exit', (worker, code) => {
    logger.warn(`worker ${worker.process.pid} exited (code=${code}), restarting`);
    if (code !== 0) cluster.fork();
  });
  const shutdown = () => {
    logger.info('master shutting down');
    for (const id in cluster.workers) cluster.workers[id].kill();
    process.exit(0);
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
} else {
  const server = createServer();
  server.listen(config.port, config.host, () => {
    logger.info(`worker ${process.pid} listening on ${config.host}:${config.port}, maxConcurrent=${config.maxConcurrent}`);
  });

  // 仅第一个 worker 负责定期清理过期图片
  if (config.imageTTLHours > 0 && process.env.KALEIDO_CLEANER !== '0') {
    const { cleanupExpired } = require('./output');
    setInterval(() => {
      try { const n = cleanupExpired(); if (n) logger.info(`cleaned ${n} expired image(s)`); } catch (_) {}
    }, 30 * 60 * 1000).unref();
  }
}
