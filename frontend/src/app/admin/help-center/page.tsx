import Link from "next/link";
import { BookOpen, Keyboard, ShieldCheck, Wrench } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function AdminHelpCenterPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Help Center</h1>
        <p className="text-muted-foreground text-sm">
          Hướng dẫn sử dụng bảng điều khiển ROG Admin & phím tắt nhanh.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Keyboard className="size-4" />
              Phím tắt điều hướng
            </CardTitle>
            <CardDescription>Thao tác nhanh không cần chuột</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span>Mở Command Menu</span>
              <kbd className="bg-muted rounded border px-1.5 py-0.5 font-mono text-xs">
                ⌘K / Ctrl+K
              </kbd>
            </div>
            <div className="flex justify-between">
              <span>Đóng hộp thoại / Menu</span>
              <kbd className="bg-muted rounded border px-1.5 py-0.5 font-mono text-xs">
                ESC
              </kbd>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="size-4" />
              Phân quyền hệ thống
            </CardTitle>
            <CardDescription>Admin vs Editor</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm text-muted-foreground">
            <p>
              <strong className="text-foreground">Admin:</strong> Toàn quyền
              CRUD, xóa dữ liệu, quản lý tài khoản, xem Audit Logs & Backup.
            </p>
            <p>
              <strong className="text-foreground">Editor:</strong> Xem, thêm và
              chỉnh sửa nội dung/đơn hàng; không có quyền xóa bản ghi hoặc quản
              lý user.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Wrench className="size-4" />
              Tùy chỉnh giao diện
            </CardTitle>
            <CardDescription>Theme Settings Drawer</CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Nhấn biểu tượng thanh trượt ở góc trên bên phải Header để đổi giữa{" "}
            <strong className="text-foreground">Inset / Floating / Sidebar</strong>,{" "}
            <strong className="text-foreground">Light / Dark / System</strong> và{" "}
            <strong className="text-foreground">LTR / RTL</strong>.
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BookOpen className="size-4" />
              Tài liệu API Backend
            </CardTitle>
            <CardDescription>RogAdmin ASP.NET Core Swagger</CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            <p>
              Backend chạy mặc định tại cổng <code className="font-mono">5161</code>.
            </p>
            <Link
              href="/admin/settings"
              className="text-primary hover:underline inline-block"
            >
              Đi tới Cài đặt hệ thống →
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
