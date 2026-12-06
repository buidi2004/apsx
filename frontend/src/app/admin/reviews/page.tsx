"use client";

import * as React from "react";
import { Check, X, MessageSquareReply, Trash2, Loader2, Star } from "lucide-react";
import { AdminApi, getAdminUser, type ProductReviewDto } from "@/lib/admin-api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export default function AdminReviewsPage() {
  const [items, setItems] = React.useState<ProductReviewDto[]>([]);
  const [approvedFilter, setApprovedFilter] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [replyTarget, setReplyTarget] = React.useState<ProductReviewDto | null>(null);
  const [replyText, setReplyText] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const isAdmin = getAdminUser()?.role === "Admin";

  const load = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await AdminApi.reviews.list({
        page: 1,
        pageSize: 50,
        approved: approvedFilter || undefined,
      });
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi tải đánh giá");
    } finally {
      setLoading(false);
    }
  }, [approvedFilter]);

  React.useEffect(() => {
    load();
  }, [load]);

  async function handleApprove(id: string) {
    try {
      await AdminApi.reviews.approve(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Duyệt đánh giá thất bại");
    }
  }

  async function handleReject(id: string) {
    try {
      await AdminApi.reviews.reject(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Từ chối đánh giá thất bại");
    }
  }

  async function handleReply(e: React.FormEvent) {
    e.preventDefault();
    if (!replyTarget) return;
    setSaving(true);
    try {
      await AdminApi.reviews.reply(replyTarget.id, replyText);
      setReplyTarget(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Phản hồi thất bại");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Xóa đánh giá này?")) return;
    try {
      await AdminApi.reviews.delete(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xóa đánh giá thất bại");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Đánh giá sản phẩm</h1>
          <p className="text-muted-foreground text-sm">
            Kiểm duyệt và phản hồi đánh giá từ khách hàng.
          </p>
        </div>
        <Select
          value={approvedFilter}
          onChange={(e) => setApprovedFilter(e.target.value)}
          className="sm:w-48"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="false">Chờ duyệt</option>
          <option value="true">Đã duyệt</option>
        </Select>
      </div>

      {error && (
        <div className="bg-destructive/10 text-destructive rounded-lg border border-destructive/20 px-4 py-2.5 text-sm">
          {error}
        </div>
      )}

      <Card className="py-0 overflow-hidden">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Sản phẩm</TableHead>
                <TableHead>Tác giả</TableHead>
                <TableHead>Nội dung</TableHead>
                <TableHead>Sao</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-28 text-center">
                    <Loader2 className="mx-auto size-5 animate-spin text-muted-foreground" />
                  </TableCell>
                </TableRow>
              ) : items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                    Chưa có đánh giá nào.
                  </TableCell>
                </TableRow>
              ) : (
                items.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-mono text-xs">{r.productSlug}</TableCell>
                    <TableCell className="font-medium">{r.authorName}</TableCell>
                    <TableCell className="max-w-sm">
                      <div className="font-medium truncate">{r.title}</div>
                      <div className="text-muted-foreground text-xs truncate">
                        {r.content}
                      </div>
                      {r.adminReply && (
                        <div className="text-primary text-xs mt-1 truncate">
                          ↳ Admin: {r.adminReply}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1 text-amber-500 font-medium">
                        {r.rating}
                        <Star className="size-3.5 fill-current" />
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge variant={r.isApproved ? "success" : "warning"}>
                        {r.isApproved ? "Đã duyệt" : "Chờ duyệt"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {!r.isApproved ? (
                          <Button
                            variant="outline"
                            size="xs"
                            onClick={() => handleApprove(r.id)}
                            className="border-emerald-500/40 text-emerald-600 hover:bg-emerald-500/10 dark:text-emerald-400"
                          >
                            <Check className="size-3.5" />
                            Duyệt
                          </Button>
                        ) : (
                          <Button
                            variant="outline"
                            size="xs"
                            onClick={() => handleReject(r.id)}
                            className="border-amber-500/40 text-amber-600 hover:bg-amber-500/10 dark:text-amber-400"
                          >
                            <X className="size-3.5" />
                            Ẩn
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => {
                            setReplyTarget(r);
                            setReplyText(r.adminReply || "");
                          }}
                        >
                          <MessageSquareReply className="size-3.5" />
                          Trả lời
                        </Button>
                        {isAdmin && (
                          <Button
                            variant="destructive"
                            size="xs"
                            onClick={() => handleDelete(r.id)}
                          >
                            <Trash2 className="size-3.5" />
                            Xóa
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={!!replyTarget} onOpenChange={(o) => !o && setReplyTarget(null)}>
        <DialogContent onClose={() => setReplyTarget(null)}>
          <DialogHeader>
            <DialogTitle>Phản hồi đánh giá</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleReply} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Nội dung phản hồi</Label>
              <Textarea
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setReplyTarget(null)}>
                Hủy
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
                Lưu phản hồi
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
