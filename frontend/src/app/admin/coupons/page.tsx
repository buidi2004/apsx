"use client";

import * as React from "react";
import { Plus, Pencil, Trash2, Loader2 } from "lucide-react";
import {
  AdminApi,
  formatVnd,
  getAdminUser,
  normalizeEnumIndex,
  type CouponItemDto,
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

const DISCOUNT_TYPE_MAP: Record<string, string> = {
  FixedAmount: "0",
  fixedamount: "0",
  Percentage: "1",
  percentage: "1",
};

export default function AdminCouponsPage() {
  const [items, setItems] = React.useState<CouponItemDto[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<CouponItemDto | null>(null);
  const [saving, setSaving] = React.useState(false);

  const [code, setCode] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [discountType, setDiscountType] = React.useState("1");
  const [discountValue, setDiscountValue] = React.useState("10");
  const [minOrderValue, setMinOrderValue] = React.useState("0");
  const [usageLimit, setUsageLimit] = React.useState("100");
  const [isActive, setIsActive] = React.useState(true);

  const isAdmin = getAdminUser()?.role === "Admin";

  const load = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await AdminApi.coupons.list({ page: 1, pageSize: 50 });
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi tải mã giảm giá");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  function openCreate() {
    setEditing(null);
    setCode("");
    setTitle("");
    setDescription("");
    setDiscountType("1");
    setDiscountValue("10");
    setMinOrderValue("0");
    setUsageLimit("100");
    setIsActive(true);
    setDialogOpen(true);
  }

  function openEdit(c: CouponItemDto) {
    setEditing(c);
    setCode(c.code);
    setTitle(c.title);
    setDescription(c.description);
    setDiscountType(normalizeEnumIndex(c.discountType, DISCOUNT_TYPE_MAP, "1"));
    setDiscountValue(String(c.discountValue));
    setMinOrderValue(String(c.minOrderValue));
    setUsageLimit(String(c.usageLimit));
    setIsActive(c.isActive);
    setDialogOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const payload = {
      code: code.toUpperCase().trim(),
      title,
      description,
      discountType: Number(discountType),
      discountValue: Number(discountValue) || 0,
      minOrderValue: Number(minOrderValue) || 0,
      usageLimit: Number(usageLimit) || 100,
      isActive,
    };
    try {
      if (editing) {
        await AdminApi.coupons.update(editing.id, payload);
      } else {
        await AdminApi.coupons.create(payload);
      }
      setDialogOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lưu mã giảm giá thất bại");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(id: number) {
    try {
      await AdminApi.coupons.toggleActive(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cập nhật thất bại");
    }
  }

  async function handleDelete(id: number) {
    if (!confirm("Xóa mã giảm giá này?")) return;
    try {
      await AdminApi.coupons.delete(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xóa thất bại");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Mã giảm giá</h1>
          <p className="text-muted-foreground text-sm">
            Quản lý {items.length} chương trình khuyến mãi & coupon.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="mr-2 size-4" />
          Tạo mã giảm giá
        </Button>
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
                <TableHead>Mã</TableHead>
                <TableHead>Tiêu đề</TableHead>
                <TableHead>Mức giảm</TableHead>
                <TableHead>Lượt dùng</TableHead>
                <TableHead>Kích hoạt</TableHead>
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
              ) : (
                items.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-mono font-bold">{c.code}</TableCell>
                    <TableCell>
                      <div className="font-medium">{c.title}</div>
                      <div className="text-muted-foreground text-xs">
                        Đơn tối thiểu: {formatVnd(c.minOrderValue)}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {normalizeEnumIndex(c.discountType, DISCOUNT_TYPE_MAP, "0") === "1"
                          ? `${c.discountValue}%`
                          : formatVnd(c.discountValue)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs">
                      {c.usedCount} / {c.usageLimit}
                    </TableCell>
                    <TableCell>
                      <Switch
                        checked={c.isActive}
                        onCheckedChange={() => handleToggle(c.id)}
                      />
                    </TableCell>
                    <TableCell className="text-right"><div className="flex items-center justify-end gap-1.5">
                      <Button variant="outline" size="xs"   onClick={() => openEdit(c)}><Pencil className="size-3.5" /> Sửa</Button>
                      {isAdmin && (
                        <Button variant="destructive" size="xs"   onClick={() => handleDelete(c.id)}><Trash2 className="size-3.5" /> Xóa</Button>
                      )}
                    </div></TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent onClose={() => setDialogOpen(false)}>
          <DialogHeader>
            <DialogTitle>{editing ? "Sửa mã giảm giá" : "Tạo mã giảm giá"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Mã Coupon *</Label>
                <Input value={code} onChange={(e) => setCode(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label>Tiêu đề *</Label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Loại giảm</Label>
                <Select value={discountType} onChange={(e) => setDiscountType(e.target.value)}>
                  <option value="0">Số tiền cố định (VND)</option>
                  <option value="1">Phần trăm (%)</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Giá trị giảm</Label>
                <Input
                  type="number"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Đơn tối thiểu (VND)</Label>
                <Input
                  type="number"
                  value={minOrderValue}
                  onChange={(e) => setMinOrderValue(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Giới hạn lượt dùng</Label>
                <Input
                  type="number"
                  value={usageLimit}
                  onChange={(e) => setUsageLimit(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Mô tả</Label>
              <Input value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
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
    </div>
  );
}
