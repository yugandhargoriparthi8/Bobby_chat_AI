#!/data/data/com.termux/files/usr/bin/bash
# Starts the BOBBY web server in the background in Termux.
cd "$(dirname "$0")" || exit 1
if [ -f bobby.pid ] && kill -0 "$(cat bobby.pid)" 2>/dev/null; then
  echo "BOBBY is already running (PID $(cat bobby.pid))."
  echo "Open http://127.0.0.1:8000 in Chrome."
  exit 0
fi
termux-wake-lock >/dev/null 2>&1 || true
nohup uvicorn main:app --host 127.0.0.1 --port 8000 > bobby.log 2>&1 &
echo $! > bobby.pid
sleep 2
if kill -0 "$(cat bobby.pid)" 2>/dev/null; then
  echo "BOBBY server started in the background."
  echo "Open http://127.0.0.1:8000 in Chrome."
  echo "To stop it, run: bash stop_bobby.sh"
else
  echo "BOBBY did not start. Check bobby.log with: cat bobby.log"
fi
