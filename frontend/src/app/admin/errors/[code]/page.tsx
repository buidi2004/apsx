import Link from "next/link";
import { Button } from "@/components/ui/button";

const ERROR_COPY: Record<
  string,
  { title: string; description: string }
> = {
  "401": {
    title: "Unauthorized Access",
    description:
      "Vui lòng đăng nhập với tài khoản hợp lệ để truy cập tài nguyên này.",
  },
  "403": {
    title: "Access Forbidden",
    description:
      "Bạn không có quyền truy cập vào trang hoặc thao tác này.",
  },
  "404": {
    title: "Oops! Page Not Found!",
    description:
      "Trang bạn đang tìm kiếm không tồn tại hoặc đã bị di chuyển.",
  },
  "500": {
    title: "Oops! Something went wrong :')",
    description:
      "Hệ thống gặp sự cố ngoài ý muốn. Vui lòng thử lại sau.",
  },
  "503": {
    title: "Website is under maintenance!",
    description:
      "Hệ thống đang được bảo trì. Vui lòng quay lại trong ít phút.",
  },
};

export default async function AdminErrorPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const info = ERROR_COPY[code] ?? ERROR_COPY["404"];

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center text-center px-4">
      <h1 className="text-7xl font-bold tracking-tight">{code}</h1>
      <span className="mt-2 text-lg font-medium">{info.title}</span>
      <p className="text-muted-foreground mt-2 max-w-md text-sm">
        {info.description}
      </p>
      <div className="mt-6 flex gap-3">
        <Link href="/admin">
          <Button>Back to Dashboard</Button>
        </Link>
      </div>
    </div>
  );
}
