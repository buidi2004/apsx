"use client";

import * as React from "react";
import Link from "next/link";
import { Search, Pencil, Trash2, Loader2, ShoppingBag, KeyRound, Coins } from "lucide-react";
import {
  AdminApi,
  formatVnd,
  getAdminUser,
  normalizeEnumIndex,
  type CustomerDetailWithOrdersDto,
  type CustomerItemDto,
} from "@/lib/admin-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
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

const CUSTOMER_TIER_MAP: Record<string, string> = {
  Elite: "0",
  elite: "0",
  Master: "1",
  master: "1",
  Champion: "2",
  champion: "2",
};

export default function AdminCustomersPage() {
  const [items, setItems] = React.useState<CustomerItemDto[]>([]);
  const [totalCount, setTotalCount] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [search, setSearch] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");

  const [editing, setEditing] = React.useState<CustomerItemDto | null>(null);
  const [orderHistory, setOrderHistory] = React.useState<CustomerDetailWithOrdersDto | null>(null);
  const [historyLoading, setHistoryLoading] = React.useState(false);
  const [pointsTarget, setPointsTarget] = React.useState<CustomerItemDto | null>(null);
  const [deltaPoints, setDeltaPoints] = React.useState("100");
  const [pointsReason, setPointsReason] = React.useState("");
  const [resetTarget, setResetTarget] = React.useState<CustomerItemDto | null>(null);
  const [resetPwd, setResetPwd] = React.useState("");
  const [resetResult, setResetResult] = React.useState("");
  const [fullName, setFullName] = React.useState("");
  const [phoneNumber, setPhoneNumber] = React.useState("");
  const [tier, setTier] = React.useState("0");
  const [points, setPoints] = React.useState("0");
  const [isActive, setIsActive] = React.useState(true);
  const [saving, setSaving] = React.useState(false);

  const isAdmin = getAdminUser()?.role === "Admin";

  const load = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await AdminApi.customers.list({
        page,
        pageSize: 12,
        search: search.trim() || undefined,
      });
      setItems(res.items);
      setTotalCount(res.totalCount);
      setTotalPages(Math.max(res.totalPages || 1, 1));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi tải khách hàng");
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  React.useEffect(() => {
    load();
  }, [load]);

  async function openOrderHistory(id: number) {
    setHistoryLoading(true);
    try {
      const detail = await AdminApi.customers.getOrders(id);
      setOrderHistory(detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tải lịch sử đơn hàng");
    } finally {
      setHistoryLoading(false);
    }
  }

  function openEdit(c: CustomerItemDto) {
    setEditing(c);
    setFullName(c.fullName);
    setPhoneNumber(c.phoneNumber);
    setTier(normalizeEnumIndex(c.tier, CUSTOMER_TIER_MAP, "0"));
    setPoints(String(c.points));
    setIsActive(c.isActive);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      await AdminApi.customers.update(editing.id, {
        fullName,
        phoneNumber,
        tier: Number(tier),
        points: Number(points) || 0,
        isActive,
      });
      setEditing(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cập nhật thất bại");
    } finally {
      setSaving(false);
    }
  }

  async function handleAdjustPoints(e: React.FormEvent) {
    e.preventDefault();
    if (!pointsTarget) return;
    setSaving(true);
    try {
      await AdminApi.customers.adjustPoints(pointsTarget.id, Number(deltaPoints) || 0, pointsReason);
      setPointsTarget(null);
      setPointsReason("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Điều chỉnh điểm thất bại");
    } finally {
      setSaving(false);
    }
  }

  async function handleResetCustomerPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resetTarget) return;
    setSaving(true);
    try {
      const res = await AdminApi.customers.resetPassword(resetTarget.id, resetPwd.trim() || undefined);
      setResetResult(`Mật khẩu mới: ${res.newPassword}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đặt lại mật khẩu thất bại");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    if (!confirm("Xóa khách hàng này?")) return;
    try {
      await AdminApi.customers.delete(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xóa thất bại");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Khách hàng</h1>
        <p className="text-muted-foreground text-sm">
          Quản lý {totalCount} thành viên ROG Elite & điểm thưởng.
        </p>
      </div>

      {error && (
        <div className="bg-destructive/10 text-destructive rounded-lg border border-destructive/20 px-4 py-2.5 text-sm">
          {error}
        </div>
      )}

      <div className="relative max-w-sm">
        <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
        <Input
          placeholder="Tìm email, họ tên, SĐT..."
          value={search}
          onChange={(e) => {
            setPage(1);
            setSearch(e.target.value);
          }}
          className="pl-9"
        />
      </div>

      <Card className="py-0 overflow-hidden">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Khách hàng</TableHead>
                <TableHead>SĐT</TableHead>
                <TableHead>Hạng</TableHead>
                <TableHead>Điểm</TableHead>
                <TableHead>Giỏ hàng</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-28 text-center">
                    <Loader2 className="mx-auto size-5 animate-spin text-muted-foreground" />
                  </TableCell>
                </TableRow>
              ) : items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                    Không có khách hàng nào.
                  </TableCell>
                </TableRow>
              ) : (
                items.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>
                      <div className="font-medium">{c.fullName}</div>
                      <div className="text-muted-foreground text-xs">{c.email}</div>
                    </TableCell>
                    <TableCell>{c.phoneNumber}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{c.tierName}</Badge>
                    </TableCell>
                    <TableCell className="font-mono">{c.points}</TableCell>
                    <TableCell>
                      <Badge variant={c.cartItemCount > 0 ? "secondary" : "outline"}>
                        {c.cartItemCount} SP
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={c.isActive ? "success" : "destructive"}>
                        {c.isActive ? "Hoạt động" : "Đã khóa"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => openOrderHistory(c.id)}
                          title="Xem lịch sử đơn hàng"
                          disabled={historyLoading}
                        >
                          <ShoppingBag className="size-3.5" />
                          Đơn hàng
                        </Button>
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => {
                            setPointsTarget(c);
                            setDeltaPoints("100");
                            setPointsReason("");
                          }}
                          title="Cộng/trừ điểm thưởng"
                        >
                          <Coins className="size-3.5" />
                          Điểm
                        </Button>
                        {isAdmin && (
                          <Button
                            variant="outline"
                            size="xs"
                            onClick={() => {
                              setResetTarget(c);
                              setResetPwd("");
                              setResetResult("");
                            }}
                            title="Đặt lại mật khẩu"
                          >
                            <KeyRound className="size-3.5" />
                            Đặt lại MK
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => openEdit(c)}
                          title="Chỉnh sửa"
                        >
                          <Pencil className="size-3.5" />
                          Sửa
                        </Button>
                        {isAdmin && (
                          <Button
                            variant="destructive"
                            size="xs"
                            onClick={() => handleDelete(c.id)}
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

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent onClose={() => setEditing(null)}>
          <DialogHeader>
            <DialogTitle>Cập nhật khách hàng</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Họ tên</Label>
              <Input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Số điện thoại</Label>
              <Input
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                required
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Hạng thành viên</Label>
                <Select value={tier} onChange={(e) => setTier(e.target.value)}>
                  <option value="0">Elite</option>
                  <option value="1">Master</option>
                  <option value="2">Champion</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Điểm tích lũy</Label>
                <Input
                  type="number"
                  value={points}
                  onChange={(e) => setPoints(e.target.value)}
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                checked={isActive}
                onCheckedChange={setIsActive}
                id="cust-active"
              />
              <Label htmlFor="cust-active">Tài khoản đang hoạt động</Label>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditing(null)}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
                Lưu
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!orderHistory} onOpenChange={(o) => !o && setOrderHistory(null)}>
        <DialogContent className="max-w-2xl" onClose={() => setOrderHistory(null)}>
          <DialogHeader>
            <DialogTitle>Đơn hàng của {orderHistory?.fullName}</DialogTitle>
          </DialogHeader>
          {orderHistory && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3 rounded-lg border p-3 text-sm bg-muted/30">
                <div>
                  <div className="text-muted-foreground text-xs">Tổng đơn hàng</div>
                  <div className="font-bold">{orderHistory.orderCount} đơn</div>
                </div>
                <div>
                  <div className="text-muted-foreground text-xs">Tổng chi tiêu</div>
                  <div className="font-bold text-primary">{formatVnd(orderHistory.totalSpent)}</div>
                </div>
                <div>
                  <div className="text-muted-foreground text-xs">Hạng / Điểm</div>
                  <div className="font-bold">{orderHistory.tier} · {orderHistory.points} điểm</div>
                </div>
              </div>

              {orderHistory.orders.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">
                  Thành viên này chưa đặt đơn hàng nào.
                </p>
              ) : (
                <div className="rounded-lg border divide-y max-h-80 overflow-y-auto text-sm">
                  {orderHistory.orders.map((ord) => (
                    <div key={ord.id} className="flex items-center justify-between gap-3 p-3">
                      <div>
                        <div className="font-mono text-xs font-semibold">{ord.orderCode}</div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {new Date(ord.createdAt).toLocaleString("vi-VN")} · {ord.itemsCount} SP
                          {ord.shippingCarrier ? ` · ${ord.shippingCarrier}` : ""}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge
                          variant={
                            ord.status === "Completed"
                              ? "success"
                              : ord.status === "Cancelled"
                              ? "destructive"
                              : ord.status === "Pending"
                              ? "warning"
                              : "secondary"
                          }
                        >
                          {ord.statusText || ord.status}
                        </Badge>
                        <span className="font-semibold whitespace-nowrap">{formatVnd(ord.total)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <DialogFooter>
                <Link
                  href={`/admin/orders?search=${encodeURIComponent(orderHistory.email)}`}
                  className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                >
                  Lọc trong Quản lý đơn hàng →
                </Link>
                <Button type="button" variant="outline" onClick={() => setOrderHistory(null)}>
                  Đóng
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
      <Dialog open={!!pointsTarget} onOpenChange={(o) => !o && setPointsTarget(null)}>
        <DialogContent onClose={() => setPointsTarget(null)}>
          <DialogHeader>
            <DialogTitle>Điều chỉnh điểm thưởng: {pointsTarget?.fullName}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAdjustPoints} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Số điểm cộng / trừ (VD: 500 hoặc -100)</Label>
              <Input
                type="number"
                value={deltaPoints}
                onChange={(e) => setDeltaPoints(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Lý do điều chỉnh</Label>
              <Input
                value={pointsReason}
                onChange={(e) => setPointsReason(e.target.value)}
                placeholder="Tặng điểm tri ân / Điều chỉnh đơn..."
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPointsTarget(null)}>
                Hủy
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
                Lưu điểm
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!resetTarget} onOpenChange={(o) => !o && setResetTarget(null)}>
        <DialogContent onClose={() => setResetTarget(null)}>
          <DialogHeader>
            <DialogTitle>Đặt lại mật khẩu: {resetTarget?.email}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleResetCustomerPassword} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Mật khẩu mới (để trống để tự sinh ngẫu nhiên)</Label>
              <Input
                value={resetPwd}
                onChange={(e) => setResetPwd(e.target.value)}
                placeholder="Rog@123456"
              />
            </div>
            {resetResult && (
              <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm font-mono text-emerald-600 dark:text-emerald-400">
                {resetResult}
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setResetTarget(null)}>
                Đóng
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
                Đặt lại mật khẩu
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
