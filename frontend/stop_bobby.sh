#!/data/data/com.termux/files/usr/bin/bash
cd "$(dirname "$0")" || exit 1
if [ -f bobby.pid ]; then
  PID=$(cat bobby.pid)
  kill "$PID" 2>/dev/null || true
  rm -f bobby.pid
fi
termux-wake-unlock >/dev/null 2>&1 || true
echo "BOBBY server stop requested."
