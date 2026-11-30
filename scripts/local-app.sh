#!/usr/bin/env bash
set -euo pipefail

root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)
runtime="$root/.local-app"
frontend_url=http://127.0.0.1:5173
backend_url=http://127.0.0.1:3000
umask 077
mkdir -p "$runtime"
exec 9>"$runtime/lock"
flock 9

# A PID can be reused. Match the kernel start time before signaling a process.
process_start() {
  local record
  IFS= read -r record < "/proc/$1/stat" || return 1
  awk '{ if ($1 != "Z") print $20 }' <<< "${record##*) }"
}

owned_pid() {
  local pid started current file="$runtime/$1.pid"
  [[ -f $file ]] || return 1
  read -r pid started < "$file" || return 1
  [[ $pid =~ ^[1-9][0-9]*$ && $started =~ ^[0-9]+$ ]] || return 1
  current=$(process_start "$pid" 2>/dev/null) || return 1
  [[ $current == "$started" ]] || return 1
  printf '%s\n' "$pid"
}

stop_server() {
  local name=$1 pid
  if pid=$(owned_pid "$name"); then
    kill -TERM "$pid"
    for ((attempt=0; attempt<50; attempt++)); do
      if ! owned_pid "$name" >/dev/null; then break; fi
      sleep 0.1
    done
    if owned_pid "$name" >/dev/null; then
      printf '%s did not stop. See %s/%s.log\n' "$name" "$runtime" "$name" >&2
      return 1
    fi
  fi
  # The next launch replaces the old PID record.
}

stop_all() {
  local failed=0
  stop_server frontend || failed=1
  stop_server backend || failed=1
  return "$failed"
}

launch() {
  local name=$1 dir=$2 pid started
  shift 2
  (cd "$dir" && exec nohup "$@" </dev/null > "$runtime/$name.log" 2>&1 9>&-) &
  pid=$!
  started=$(process_start "$pid" 2>/dev/null)
  [[ -n $started ]]
  printf '%s %s\n' "$pid" "$started" > "$runtime/$name.pid"
}

verify_http() {
  owned_pid backend >/dev/null && owned_pid frontend >/dev/null &&
    curl --fail --silent --max-time 2 --output /dev/null "$frontend_url/" &&
    curl --fail --silent --max-time 2 "$backend_url/api/health" |
      node -e 'const data=JSON.parse(require("node:fs").readFileSync(0,"utf8")); process.exitCode = data.status === "ok" ? 0 : 1' 2>/dev/null &&
    curl --fail --silent --max-time 3 -H "Origin: $frontend_url" -D - -o /dev/null "$backend_url/api/careers" |
      tr -d '\r' | grep -Fxqi "Access-Control-Allow-Origin: $frontend_url"
}

case "${1:-}" in
  start)
    if [[ $(git -C "$root" branch --show-current) != frontend-integration ]]; then
      printf 'Run this script from the frontend-integration worktree.\n' >&2
      exit 1
    fi
    if [[ ! -f $root/backend/.env || ! -d $root/backend/node_modules ||
          ! -f $root/frontend/node_modules/vite/bin/vite.js ]]; then
      printf 'Configure backend/.env and run npm ci in backend and frontend first.\n' >&2
      exit 1
    fi
    if owned_pid backend >/dev/null && owned_pid frontend >/dev/null && verify_http; then
      printf 'Already running at %s. Use stop then start to reload backend code.\n' "$frontend_url"
      exit 0
    fi
    (cd "$root/backend" && node scripts/check-local-app.js)
    stop_all
    if ss -H -ltn '( sport = :3000 or sport = :5173 )' | grep -q .; then
      printf 'Port 3000 or 5173 is occupied. Stop the other listener before starting.\n' >&2
      exit 1
    fi
    trap 'stop_all || true' EXIT
    launch backend "$root/backend" env NODE_ENV=development HOST=127.0.0.1 PORT=3000 node src/server.js
    launch frontend "$root/frontend" env VITE_API_BASE_URL="$backend_url" node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5173 --strictPort
    for ((attempt=0; attempt<40; attempt++)); do
      if verify_http; then
        trap - EXIT
        printf 'Frontend %s\nBackend %s\nLogs %s\n' "$frontend_url" "$backend_url" "$runtime"
        exit 0
      fi
      if ! owned_pid backend >/dev/null || ! owned_pid frontend >/dev/null; then break; fi
      sleep 0.25
    done
    printf 'Startup checks failed. See %s for server logs.\n' "$runtime" >&2
    exit 1
    ;;
  stop)
    stop_all
    printf 'Local frontend and backend stopped.\n'
    ;;
  *)
    printf 'Usage: %s <start|stop>\n' "$0" >&2
    exit 2
    ;;
esac
