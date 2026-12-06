"use client";

import * as React from "react";
import { Upload, Trash2, Copy, Check, Loader2 } from "lucide-react";
import { AdminApi, getAdminUser, type MediaFileDto } from "@/lib/admin-api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function AdminMediaPage() {
  const [files, setFiles] = React.useState<MediaFileDto[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [uploading, setUploading] = React.useState(false);
  const [copied, setCopied] = React.useState<string | null>(null);
  const [error, setError] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement>(null);

  const isAdmin = getAdminUser()?.role === "Admin";

  const load = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setFiles(await AdminApi.media.list());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi tải thư viện media");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      await AdminApi.media.upload(file);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload thất bại");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function handleDelete(fileName: string) {
    if (!confirm(`Xóa file ${fileName}?`)) return;
    try {
      await AdminApi.media.delete(fileName);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xóa file thất bại");
    }
  }

  function handleCopy(url: string) {
    navigator.clipboard.writeText(url);
    setCopied(url);
    setTimeout(() => setCopied(null), 1500);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Thư viện Media</h1>
          <p className="text-muted-foreground text-sm">
            Upload và quản lý hình ảnh sản phẩm, banner, bài viết.
          </p>
        </div>
        <div>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            onChange={handleUpload}
            className="hidden"
          />
          <Button onClick={() => inputRef.current?.click()} disabled={uploading}>
            {uploading ? (
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : (
              <Upload className="mr-2 size-4" />
            )}
            Upload ảnh
          </Button>
        </div>
      </div>

      {error && (
        <div className="bg-destructive/10 text-destructive rounded-lg border border-destructive/20 px-4 py-2.5 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center">
          <Loader2 className="mx-auto size-6 animate-spin text-muted-foreground" />
        </div>
      ) : files.length === 0 ? (
        <Card>
          <CardContent className="py-14 text-center text-sm text-muted-foreground">
            Chưa có file ảnh nào được upload.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {files.map((f) => (
            <Card key={f.fileName} className="overflow-hidden py-0 gap-0">
              <div className="bg-muted aspect-video w-full overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={f.url}
                  alt={f.fileName}
                  className="h-full w-full object-cover"
                />
              </div>
              <CardContent className="p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-xs font-medium">{f.fileName}</p>
                  {typeof f.size === "number" && (
                    <span className="text-muted-foreground text-[11px] shrink-0">
                      {Math.max(1, Math.round(f.size / 1024))} KB
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => handleCopy(f.url)}
                  >
                    {copied === f.url ? (
                      <Check className="mr-1 size-3 text-emerald-600" />
                    ) : (
                      <Copy className="mr-1 size-3" />
                    )}
                    Copy URL
                  </Button>
                  {isAdmin && (
                    <Button
                      variant="destructive"
                      size="xs"
                      onClick={() => handleDelete(f.fileName)}
                    >
                      <Trash2 className="size-3" />
                      Xóa
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
