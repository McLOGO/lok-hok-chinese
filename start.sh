#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
PORT="${1:-8765}"
echo "樂學中文已啟動：http://127.0.0.1:${PORT}/"
echo "（亦可試用本機其他位址的同一埠號。）按 Ctrl+C 結束。"
exec python3 -m http.server "$PORT" --bind 0.0.0.0
