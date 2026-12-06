/**
 * Chuẩn hóa URL backend từ biến môi trường (loại bỏ khoảng trắng, dấu ngoặc kép, dấu / cuối
 * và tự thêm https:// nếu thiếu scheme để tránh lỗi Invalid rewrites của Next.js).
 */
export function resolveBackendInternalUrl(fallback = "http://127.0.0.1:5161"): string {
  const raw = (process.env.ROG_BACKEND_INTERNAL_URL || "")
    .trim()
    .replace(/^['"]+|['"]+$/g, "")
    .trim()
    .replace(/\/+$/, "");

  if (!raw) return fallback;
  if (/^https?:\/\//i.test(raw)) return raw;
  const isLocal = /^(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/i.test(raw);
  return `${isLocal ? "http" : "https"}://${raw}`;
}
