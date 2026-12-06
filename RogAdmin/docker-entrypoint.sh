#!/usr/bin/env sh
set -eu

# Render cấp động biến PORT (mặc định 10000); xoá ASPNETCORE_HTTP_PORTS để tránh xung đột port
PORT="${PORT:-8080}"
unset ASPNETCORE_HTTP_PORTS ASPNETCORE_HTTPS_PORTS
export ASPNETCORE_URLS="http://0.0.0.0:${PORT}"

mkdir -p /app/data /app/wwwroot/uploads

# Đảm bảo luôn có Jwt__Key (>= 32 ký tự) để tránh crash startup nếu chưa cấu hình biến môi trường trên Render.
# Khuyến nghị: cấu hình Jwt__Key cố định trong Render Environment Variables.
if [ -z "${Jwt__Key:-}" ]; then
  KEY_FILE="/app/data/.jwt-key"
  if [ ! -f "$KEY_FILE" ]; then
    echo "WARNING: Jwt__Key is not set. Generating random key at ${KEY_FILE}. Set Jwt__Key in Render env vars for stable JWT sessions." >&2
    dd if=/dev/urandom bs=48 count=1 2>/dev/null | base64 | tr -d '\n/+=' > "$KEY_FILE"
    chmod 600 "$KEY_FILE"
  fi
  Jwt__Key="$(cat "$KEY_FILE")"
  export Jwt__Key
fi

exec dotnet RogAdmin.Api.dll
