"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function GlobalSegmentError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("FE error boundary caught:", error);
  }, [error]);

  return (
    <div
      style={{
        minHeight: "70vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "40px 24px",
        background: "#0a0a0c",
        color: "#fff",
        textAlign: "center",
      }}
    >
      <span
        style={{
          color: "#ff0036",
          fontSize: "12px",
          fontWeight: 800,
          letterSpacing: "2px",
          textTransform: "uppercase",
        }}
      >
        {"// ROG SYSTEM"}
      </span>
      <h1 style={{ fontSize: "26px", fontWeight: 900, margin: "12px 0 8px" }}>
        Đã xảy ra sự cố tạm thời
      </h1>
      <p style={{ color: "#aaa", maxWidth: "460px", fontSize: "14px", lineHeight: 1.6 }}>
        Trang đang gặp lỗi kết nối hoặc dữ liệu chưa sẵn sàng. Bạn có thể thử tải lại hoặc quay về trang chủ.
      </p>
      <div style={{ display: "flex", gap: "12px", marginTop: "20px" }}>
        <button
          type="button"
          onClick={() => reset()}
          style={{
            background: "#ff0036",
            color: "#fff",
            border: "none",
            padding: "10px 20px",
            borderRadius: "4px",
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          Thử lại
        </button>
        <Link
          href="/vn"
          style={{
            background: "#1c1c24",
            color: "#fff",
            border: "1px solid #333",
            padding: "10px 20px",
            borderRadius: "4px",
            fontWeight: 700,
            textDecoration: "none",
          }}
        >
          Về trang chủ
        </Link>
      </div>
    </div>
  );
}
