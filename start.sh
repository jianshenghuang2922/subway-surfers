#!/usr/bin/env bash
# 一键启动（macOS / Linux / Git Bash）：
#   ./start.sh            默认 8080，自动开浏览器
#   ./start.sh 9000       指定端口
#   ./start.sh --no-open  不开浏览器
set -u
cd "$(dirname "$0")"

PY=""
if command -v python3 >/dev/null 2>&1; then PY=python3
elif command -v python >/dev/null 2>&1; then PY=python
fi

if [ -z "$PY" ]; then
  echo "未找到 Python 3，请先安装 Python 3.7+（https://www.python.org/downloads/）"
  exit 1
fi

exec "$PY" server/serve.py "$@"
