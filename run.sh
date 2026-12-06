#!/usr/bin/env bash
# =============================================================
# run.sh — khởi động toàn bộ web (Backend .NET + Frontend Next.js)
#   ./run.sh               -> chạy cả backend (5161) + frontend (3000)
#   ./run.sh be            -> chỉ backend
#   ./run.sh fe            -> chỉ frontend
#   Ctrl+C                 -> tắt tất cả process đang chạy
# =============================================================
set -euo pipefail

cd "$(dirname "$0")"

BACKEND_DIR="RogAdmin/src/RogAdmin.Api"
FRONTEND_DIR="frontend"
LOG_DIR="$(pwd)/.run"
mkdir -p "$LOG_DIR"

BE_PORT=5161
FE_PORT=3000

# -------- Node >= 24 (yêu cầu của frontend/package.json) --------
# Chọn trực tiếp bản Node >= 24 cao nhất trong ~/.nvm (không dùng nvm.sh để tránh xung đột prefix trong ~/.npmrc)
NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
if [ -d "$NVM_DIR/versions/node" ]; then
  NODE24_BIN="$(ls -1d "$NVM_DIR"/versions/node/v* 2>/dev/null | while read -r d; do
    m="${d##*/v}"; m="${m%%.*}"
    [ "$m" -ge 24 ] 2>/dev/null && echo "$d"
  done | sort -V | tail -1)"
  [ -n "$NODE24_BIN" ] && export PATH="$NODE24_BIN/bin:$PATH"
fi
command -v node >/dev/null || { echo "❌ Chưa cài Node.js"; exit 1; }

# Báo lỗi sớm nếu Node < 24 so với engines trong frontend/package.json
MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
if [ "$MAJOR" -lt 24 ]; then
  echo "❌ Node hiện tại v$(node --version) < 24 (frontend yêu cầu >= 24)."
  echo "   Cài qua nvm:  nvm install 24 && nvm alias default 24"
  exit 1
fi
echo "Node $(node --version) | dotnet $(dotnet --version)"

# -------- tiện ích: kiểm tra port đang bị chiếm --------
check_port() {
  local port="$1" label="$2"
  if command -v lsof >/dev/null 2>&1; then
    if lsof -nP -iTCP:"${port}" -sTCP:LISTEN >/dev/null 2>&1; then
      echo "⚠️  Port ${port} (${label}) đang được sử dụng — process cũ có thể vẫn chạy."
    fi
  elif command -v ss >/dev/null 2>&1; then
    if ss -ltn 2>/dev/null | grep -q ":${port} "; then
      echo "⚠️  Port ${port} (${label}) đang được sử dụng — process cũ có thể vẫn chạy."
    fi
  fi
}

# -------- chuẩn bị frontend (node_modules) --------
if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
  echo "📦 node_modules chưa có — đang npm install frontend..."
  (cd "$FRONTEND_DIR" && npm install --no-audit --no-fund)
fi

# -------- hàm dọn dẹp khi Ctrl+C --------
PIDS=()
cleanup() {
  echo ""
  echo "🛑 Đang dừng toàn bộ services..."
  for pid in "${PIDS[@]:-}"; do
    [ -n "${pid:-}" ] && kill "$pid" 2>/dev/null || true
  done
  wait 2>/dev/null || true
  echo "✅ Đã tắt hết."
  exit 0
}
trap cleanup INT TERM

MODE="${1:-all}"

# -------- Backend (RogAdmin .NET API :5161) --------
start_backend() {
  check_port "$BE_PORT" "backend"
  echo "🚀 Backend  -> http://localhost:${BE_PORT} (Swagger: /swagger | Health: /health) | log: ${LOG_DIR}/be.log"
  (
    cd "$BACKEND_DIR"
    unset CustomBeforeMicrosoftCommonTargets CustomAfterMicrosoftCommonTargets CustomBeforeMicrosoftCSharpTargets CustomAfterMicrosoftCSharpTargets MSBuildExtensionsPath MSBuildExtensionsPath32 MSBuildExtensionsPath64 MSBuildUserExtensionsPath 2>/dev/null || true
    export ASPNETCORE_ENVIRONMENT=Development
    export ASPNETCORE_URLS="http://localhost:${BE_PORT}"
    if ! dotnet build --disable-build-servers -v q > "${LOG_DIR}/be.log" 2>&1; then
      echo "⚠️  Build lại sau clean..." >> "${LOG_DIR}/be.log"
      dotnet build --disable-build-servers --no-incremental -v q >> "${LOG_DIR}/be.log" 2>&1
    fi
    exec dotnet run --no-build --no-launch-profile >> "${LOG_DIR}/be.log" 2>&1
  ) &
  PIDS+=($!)
}

# -------- Frontend (Next.js :3000) --------
start_frontend() {
  check_port "$FE_PORT" "frontend"
  echo "🚀 Frontend -> http://localhost:${FE_PORT} | log: ${LOG_DIR}/fe.log"
  (cd "$FRONTEND_DIR" && npx next dev -p "${FE_PORT}") \
    > "${LOG_DIR}/fe.log" 2>&1 &
  PIDS+=($!)
}

echo "=============================================="
echo "  APSX — khởi động web"
echo "=============================================="

case "$MODE" in
  all) start_backend; start_frontend ;;
  be)  start_backend ;;
  fe)  start_frontend ;;
  stop)
    echo "🛑 Tắt mọi process apsx đang chạy..."
    pkill -f "RogAdmin.Api" 2>/dev/null || true
    pkill -f "next dev"    2>/dev/null || true
    pkill -f "bash ./run.sh" 2>/dev/null || true
    echo "✅ Xong."
    exit 0
    ;;
  *)
    echo "Dùng: ./run.sh [all|be|fe|stop]"
    exit 1
    ;;
esac

# -------- kiểm tra các service sống --------
for _ in $(seq 1 15); do
  be_ok=1
  fe_ok=1
  [ "$MODE" = "fe" ] || curl -sf "http://localhost:${BE_PORT}/health" >/dev/null 2>&1 || be_ok=0
  [ "$MODE" = "be" ] || curl -sf "http://localhost:${FE_PORT}" >/dev/null 2>&1 || fe_ok=0
  if [ "$be_ok" -eq 1 ] && [ "$fe_ok" -eq 1 ]; then
    break
  fi
  sleep 1
done

if [ "$MODE" != "fe" ]; then
  curl -sf "http://localhost:${BE_PORT}/health" >/dev/null 2>&1 \
    && echo "✅ Backend OK  -> http://localhost:${BE_PORT}" \
    || echo "⏳ Backend chưa phản hồi — xem ${LOG_DIR}/be.log"
fi
if [ "$MODE" != "be" ]; then
  curl -sf "http://localhost:${FE_PORT}" >/dev/null 2>&1 \
    && echo "✅ Frontend OK -> http://localhost:${FE_PORT}" \
    || echo "⏳ Frontend chưa phản hồi — xem ${LOG_DIR}/fe.log"
fi

echo ""
echo "Nhấn Ctrl+C để tắt mọi services, hoặc chạy \"./run.sh stop\" từ terminal khác."
wait
