#!/bin/bash
cd "$(dirname "$0")"
PORT=8765
echo "🕹️ 正在启动立体视觉抓娃娃机本地服务: http://localhost:${PORT}"
(sleep 1 && open "http://localhost:${PORT}") &
python3 -m http.server "${PORT}" --bind 127.0.0.1
