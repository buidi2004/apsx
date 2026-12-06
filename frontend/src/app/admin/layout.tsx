import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/admin-shell";

export const metadata: Metadata = {
  title: "ROG Admin — Shadcn Dashboard",
  description: "Hệ thống quản trị nội dung và bán hàng ROG ASUS Việt Nam",
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AdminShell>{children}</AdminShell>;
}
