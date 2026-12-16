#!/usr/bin/env bash
# Kaleido 启动脚本（欧拉 / 龙蜥 / 通用 Linux）
# 用法：./start.sh            （后台运行，日志写 logs/）
#       ./start.sh foreground （前台运行，便于 systemd 使用）

set -e
cd "$(dirname "$0")"

export PORT="${PORT:-3000}"
export WORKERS="${WORKERS:-$(nproc 2>/dev/null || echo 2)}"
export MAX_CONCURRENT="${MAX_CONCURRENT:-2}"

if [ "$1" = "foreground" ]; then
  exec node src/server.js
else
  mkdir -p logs
  nohup node src/server.js > logs/kaleido.out 2>&1 &
  echo "Kaleido started pid=$! port=$PORT workers=$WORKERS"
fi
