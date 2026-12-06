"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

export default function AdminLoginRedirectPage() {
  const router = useRouter();

  React.useEffect(() => {
    router.replace("/vn/account/login?redirect=/admin");
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center gap-2 text-sm text-muted-foreground">
      <Loader2 className="size-4 animate-spin" />
      Đang chuyển đến trang đăng nhập chung...
    </div>
  );
}
