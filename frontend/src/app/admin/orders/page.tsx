"use client";

import * as React from "react";
import { Search, Eye, Trash2, Loader2, CheckCircle2 } from "lucide-react";
import {
  AdminApi,
  formatVnd,
  getAdminUser,
  type AdminOrderSummaryDto,
  type AdminOrderDetailDto,
} from "@/lib/admin-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const STATUS_OPTIONS = [
  { value: "", label: "Tất cả trạng thái" },
  { value: "Pending", label: "Chờ xác nhận" },
  { value: "Confirmed", label: "Đã xác nhận" },
  { value: "Shipping", label: "Đang giao" },
  { value: "Completed", label: "Hoàn thành" },
  { value: "Cancelled", label: "Đã hủy" },
];

export default function AdminOrdersPage() {
  const [items, setItems] = React.useState<AdminOrderSummaryDto[]>([]);
  const [totalCount, setTotalCount] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [search, setSearch] = React.useState("");

  React.useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("search");
    if (q) {
      queueMicrotask(() => setSearch(q));
    }
  }, []);
  const [statusFilter, setStatusFilter] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");

  const [detail, setDetail] = React.useState<AdminOrderDetailDto | null>(null);
  const [detailOpen, setDetailOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [nextStatus, setNextStatus] = React.useState("");
  const [carrier, setCarrier] = React.useState("");
  const [tracking, setTracking] = React.useState("");
  const [internalNotes, setInternalNotes] = React.useState("");

  const isAdmin = getAdminUser()?.role === "Admin";

  const load = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await AdminApi.orders.list({
        page,
        pageSize: 12,
        search: search.trim() || undefined,
        status: statusFilter || undefined,
      });
      setItems(res.items);
      setTotalCount(res.totalCount);
      setTotalPages(Math.max(res.totalPages || 1, 1));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi tải đơn hàng");
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  React.useEffect(() => {
    load();
  }, [load]);

  async function openDetail(id: number) {
    try {
      const d = await AdminApi.orders.getById(id);
      setDetail(d);
      setNextStatus(d.status);
      setCarrier(d.shippingCarrier || "");
      setTracking(d.trackingNumber || "");
      setInternalNotes(d.internalNotes || "");
      setDetailOpen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tải chi tiết đơn");
    }
  }

  async function handleUpdateStatus(e: React.FormEvent) {
    e.preventDefault();
    if (!detail) return;
    setSaving(true);
    try {
      await AdminApi.orders.updateStatus(detail.id, {
        status: nextStatus,
        shippingCarrier: carrier,
        trackingNumber: tracking,
        internalNotes,
      });
      setDetailOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cập nhật thất bại");
    } finally {
      setSaving(false);
    }
  }

  async function quickApprove(o: AdminOrderSummaryDto) {
    try {
      await AdminApi.orders.updateStatus(o.id, {
        status: "Confirmed",
        internalNotes: "Đã duyệt nhanh bởi Admin",
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Duyệt nhanh thất bại");
    }
  }

  async function handleDelete(id: number) {
    if (!confirm("Xóa đơn hàng này? Hành động không thể hoàn tác.")) return;
    try {
      await AdminApi.orders.delete(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xóa thất bại");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Đơn hàng</h1>
          <p className="text-muted-foreground text-sm">
            Quản lý {totalCount} đơn hàng từ ROG Storefront.
          </p>
        </div>
      </div>

      {error && (
        <div className="bg-destructive/10 text-destructive rounded-lg border border-destructive/20 px-4 py-2.5 text-sm">
          {error}
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-sm">
          <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            placeholder="Tìm mã đơn, tên, email, SĐT..."
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            className="pl-9"
          />
        </div>
        <Select
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value);
          }}
          className="sm:w-48"
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </Select>
      </div>

      {/* Data Table */}
      <Card className="py-0 overflow-hidden">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mã đơn</TableHead>
                <TableHead>Khách hàng</TableHead>
                <TableHead>SP</TableHead>
                <TableHead>Tổng tiền</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead>Ngày tạo</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-28 text-center text-muted-foreground">
                    <Loader2 className="mx-auto size-5 animate-spin" />
                  </TableCell>
                </TableRow>
              ) : items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                    Không có đơn hàng nào.
                  </TableCell>
                </TableRow>
              ) : (
                items.map((o) => (
                  <TableRow key={o.id}>
                    <TableCell className="font-mono text-xs font-semibold">
                      {o.orderCode}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{o.customerName}</div>
                      <div className="text-muted-foreground text-xs">
                        {o.phone} · {o.email}
                      </div>
                    </TableCell>
                    <TableCell>{o.itemsCount}</TableCell>
                    <TableCell className="font-medium">
                      {formatVnd(o.total)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          o.status === "Completed"
                            ? "success"
                            : o.status === "Cancelled"
                            ? "destructive"
                            : o.status === "Pending"
                            ? "warning"
                            : "secondary"
                        }
                      >
                        {o.statusText || o.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {new Date(o.createdAt).toLocaleDateString("vi-VN")}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {o.status === "Pending" && (
                          <Button
                            variant="outline"
                            size="xs"
                            onClick={() => quickApprove(o)}
                            title="Duyệt nhanh (Xác nhận)"
                            className="border-emerald-500/40 text-emerald-600 hover:bg-emerald-500/10 dark:text-emerald-400"
                          >
                            <CheckCircle2 className="size-3.5" />
                            Duyệt
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => openDetail(o.id)}
                          title="Chi tiết & Cập nhật"
                        >
                          <Eye className="size-3.5" />
                          Chi tiết
                        </Button>
                        {isAdmin && (
                          <Button
                            variant="destructive"
                            size="xs"
                            onClick={() => handleDelete(o.id)}
                            title="Xóa"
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

      {/* Pagination */}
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

      {/* Order Detail & Status Dialog */}
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-w-2xl" onClose={() => setDetailOpen(false)}>
          <DialogHeader>
            <DialogTitle>Đơn hàng {detail?.orderCode}</DialogTitle>
            <DialogDescription>
              {detail?.customerId ? `Thành viên #${detail.customerId} · ` : ""}
              {detail?.customerName} · {detail?.phone} · {detail?.address}
            </DialogDescription>
          </DialogHeader>

          {detail && (
            <form onSubmit={handleUpdateStatus} className="space-y-4">
              <div className="rounded-lg border divide-y text-sm">
                {detail.items.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3">
                    <div>
                      <p className="font-medium">{item.productName}</p>
                      <p className="text-muted-foreground text-xs">
                        SL: {item.quantity} × {formatVnd(item.unitPrice)}
                        {item.selectedSpecs ? ` · ${item.selectedSpecs}` : ""}
                      </p>
                    </div>
                    <span className="font-semibold">{formatVnd(item.lineTotal)}</span>
                  </div>
                ))}
                <div className="flex justify-between p-3 bg-muted/40 font-semibold">
                  <span>Tổng thanh toán</span>
                  <span>{formatVnd(detail.total)}</span>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>Trạng thái</Label>
                  <Select
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value)}
                  >
                    {STATUS_OPTIONS.filter((s) => s.value !== "").map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Đơn vị vận chuyển</Label>
                  <Input
                    value={carrier}
                    onChange={(e) => setCarrier(e.target.value)}
                    placeholder="GHN / ViettelPost"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Mã vận đơn</Label>
                  <Input
                    value={tracking}
                    onChange={(e) => setTracking(e.target.value)}
                    placeholder="VN123456"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Ghi chú nội bộ</Label>
                <Textarea
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  placeholder="Ghi chú xử lý đơn hàng..."
                />
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDetailOpen(false)}
                >
                  Đóng
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
                  Lưu cập nhật
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
