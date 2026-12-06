"use client";

import * as React from "react";
import { Download, Upload, Loader2, Database } from "lucide-react";
import { AdminApi, downloadAdminFile, type AuditLogDto } from "@/lib/admin-api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = React.useState<AuditLogDto[]>([]);
  const [summary, setSummary] = React.useState<Record<string, number> | null>(null);
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [loading, setLoading] = React.useState(true);
  const [restoring, setRestoring] = React.useState(false);
  const [restoreMsg, setRestoreMsg] = React.useState("");
  const [error, setError] = React.useState("");
  const restoreRef = React.useRef<HTMLInputElement>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [res, sum] = await Promise.all([
        AdminApi.auditLogs.list({ page, pageSize: 15 }),
        AdminApi.backup.summary().catch(() => null),
      ]);
      setLogs(res.items);
      setTotalPages(Math.max(res.totalPages || 1, 1));
      setSummary(sum);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi tải nhật ký");
    } finally {
      setLoading(false);
    }
  }, [page]);

  React.useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Nhật ký & Backup</h1>
          <p className="text-muted-foreground text-sm">
            Theo dõi lịch sử thao tác quản trị và sao lưu dữ liệu hệ thống.
          </p>
        </div>
        <div className="flex gap-2">
          <input
            ref={restoreRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              if (!confirm("Khôi phục dữ liệu từ file Backup JSON này?")) return;
              setRestoring(true);
              setError("");
              setRestoreMsg("");
              try {
                const text = await file.text();
                const json = JSON.parse(text);
                const res = await AdminApi.backup.restore(json);
                setRestoreMsg(res?.message || "Khôi phục dữ liệu thành công.");
                await load();
              } catch (err) {
                setError(err instanceof Error ? err.message : "Restore thất bại");
              } finally {
                setRestoring(false);
                if (restoreRef.current) restoreRef.current.value = "";
              }
            }}
          />
          <Button
            variant="outline"
            disabled={restoring}
            onClick={() => restoreRef.current?.click()}
          >
            {restoring ? (
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : (
              <Upload className="mr-2 size-4" />
            )}
            Restore JSON
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              downloadAdminFile("/admin/backup/export", "rog-admin-backup.json").catch(
                (err) => setError(err instanceof Error ? err.message : "Tải backup thất bại")
              )
            }
          >
            <Download className="mr-2 size-4" />
            Tải Backup JSON
          </Button>
        </div>
      </div>

      {restoreMsg && (
        <div className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 rounded-lg border border-emerald-500/20 px-4 py-2.5 text-sm">
          {restoreMsg}
        </div>
      )}

      {error && (
        <div className="bg-destructive/10 text-destructive rounded-lg border border-destructive/20 px-4 py-2.5 text-sm">
          {error}
        </div>
      )}

      {summary && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Database className="size-4" />
              Tổng quan bản ghi Database
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {Object.entries(summary).map(([k, v]) => (
              <Badge key={k} variant="secondary" className="font-mono text-xs">
                {k}: {v}
              </Badge>
            ))}
          </CardContent>
        </Card>
      )}

      <Card className="py-0 overflow-hidden">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Thời gian</TableHead>
                <TableHead>Người dùng</TableHead>
                <TableHead>Hành động</TableHead>
                <TableHead>Đối tượng</TableHead>
                <TableHead>Chi tiết</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-28 text-center">
                    <Loader2 className="mx-auto size-5 animate-spin text-muted-foreground" />
                  </TableCell>
                </TableRow>
              ) : logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                    Chưa có nhật ký nào.
                  </TableCell>
                </TableRow>
              ) : (
                logs.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="text-xs text-muted-foreground">
                      {new Date(l.createdAt).toLocaleString("vi-VN")}
                    </TableCell>
                    <TableCell className="font-mono text-xs font-medium">
                      {l.username}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{l.action}</Badge>
                    </TableCell>
                    <TableCell className="text-xs">
                      {l.entityName} {l.entityId ? `#${l.entityId}` : ""}
                    </TableCell>
                    <TableCell className="text-xs max-w-md truncate">
                      {l.details}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          Trang {page} / {totalPages}
        </span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Trước
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Sau
          </Button>
        </div>
      </div>
    </div>
  );
}
