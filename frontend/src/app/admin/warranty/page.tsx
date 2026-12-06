"use client";

import * as React from "react";
import { Plus, Search, Pencil, Trash2, Loader2 } from "lucide-react";
import {
  AdminApi,
  getAdminUser,
  normalizeEnumIndex,
  type WarrantyRecordDto,
} from "@/lib/admin-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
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

const WARRANTY_STATUS_MAP: Record<string, string> = {
  Active: "0",
  active: "0",
  Expired: "1",
  expired: "1",
  UnderRepair: "2",
  underrepair: "2",
  InService: "2",
  inservice: "2",
};

export default function AdminWarrantyPage() {
  const [items, setItems] = React.useState<WarrantyRecordDto[]>([]);
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [search, setSearch] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<WarrantyRecordDto | null>(null);
  const [saving, setSaving] = React.useState(false);

  const [serialNumber, setSerialNumber] = React.useState("");
  const [productModel, setProductModel] = React.useState("");
  const [purchaseDate, setPurchaseDate] = React.useState("");
  const [expiryDate, setExpiryDate] = React.useState("");
  const [status, setStatus] = React.useState("0");
  const [serviceCenter, setServiceCenter] = React.useState(
    "ASUS Service Center TP.HCM - 285 CMT8"
  );

  const isAdmin = getAdminUser()?.role === "Admin";

  const load = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await AdminApi.warranty.list({
        page,
        pageSize: 12,
        search: search.trim() || undefined,
      });
      setItems(res.items);
      setTotalPages(Math.max(res.totalPages || 1, 1));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi tải bảo hành");
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  React.useEffect(() => {
    load();
  }, [load]);

  function openCreate() {
    setEditing(null);
    const today = new Date().toISOString().slice(0, 10);
    const nextYear = new Date(Date.now() + 365 * 86400000)
      .toISOString()
      .slice(0, 10);
    setSerialNumber("");
    setProductModel("");
    setPurchaseDate(today);
    setExpiryDate(nextYear);
    setStatus("0");
    setServiceCenter("ASUS Service Center TP.HCM - 285 CMT8");
    setDialogOpen(true);
  }

  function openEdit(w: WarrantyRecordDto) {
    setEditing(w);
    setSerialNumber(w.serialNumber);
    setProductModel(w.productModel);
    setPurchaseDate(w.purchaseDate.slice(0, 10));
    setExpiryDate(w.expiryDate.slice(0, 10));
    setStatus(normalizeEnumIndex(w.status, WARRANTY_STATUS_MAP, "0"));
    setServiceCenter(w.serviceCenter);
    setDialogOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const payload = {
      serialNumber: serialNumber.trim(),
      productModel: productModel.trim(),
      purchaseDate: new Date(purchaseDate).toISOString(),
      expiryDate: new Date(expiryDate).toISOString(),
      status: Number(status),
      serviceCenter,
    };
    try {
      if (editing) {
        await AdminApi.warranty.update(editing.id, payload);
      } else {
        await AdminApi.warranty.create(payload);
      }
      setDialogOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lưu bảo hành thất bại");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    if (!confirm("Xóa hồ sơ bảo hành này?")) return;
    try {
      await AdminApi.warranty.delete(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xóa hồ sơ bảo hành thất bại");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Bảo hành</h1>
          <p className="text-muted-foreground text-sm">
            Quản lý Serial Number, thời hạn bảo hành và trung tâm tiếp nhận.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="mr-2 size-4" />
          Thêm hồ sơ
        </Button>
      </div>

      {error && (
        <div className="bg-destructive/10 text-destructive rounded-lg border border-destructive/20 px-4 py-2.5 text-sm">
          {error}
        </div>
      )}

      <div className="relative max-w-sm">
        <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
        <Input
          placeholder="Tìm Serial Number hoặc Model..."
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
                <TableHead>Serial Number</TableHead>
                <TableHead>Model</TableHead>
                <TableHead>Ngày mua</TableHead>
                <TableHead>Hết hạn</TableHead>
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
                    Không có hồ sơ bảo hành.
                  </TableCell>
                </TableRow>
              ) : (
                items.map((w) => (
                  <TableRow key={w.id}>
                    <TableCell className="font-mono font-medium">
                      {w.serialNumber}
                    </TableCell>
                    <TableCell>{w.productModel}</TableCell>
                    <TableCell className="text-xs">
                      {new Date(w.purchaseDate).toLocaleDateString("vi-VN")}
                    </TableCell>
                    <TableCell className="text-xs">
                      {new Date(w.expiryDate).toLocaleDateString("vi-VN")}
                    </TableCell>
                    <TableCell>
                      {(() => {
                        const st = normalizeEnumIndex(w.status, WARRANTY_STATUS_MAP, "0");
                        return (
                          <Badge
                            variant={
                              st === "0"
                                ? "success"
                                : st === "1"
                                ? "destructive"
                                : "warning"
                            }
                          >
                            {w.statusText}
                          </Badge>
                        );
                      })()}
                    </TableCell>
                    <TableCell className="text-right"><div className="flex items-center justify-end gap-1.5">
                      <Button variant="outline" size="xs"   onClick={() => openEdit(w)}><Pencil className="size-3.5" /> Sửa</Button>
                      {isAdmin && (
                        <Button variant="destructive" size="xs"   onClick={() => handleDelete(w.id)}><Trash2 className="size-3.5" /> Xóa</Button>
                      )}
                    </div></TableCell>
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

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent onClose={() => setDialogOpen(false)}>
          <DialogHeader>
            <DialogTitle>{editing ? "Sửa bảo hành" : "Thêm hồ sơ bảo hành"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Serial Number *</Label>
                <Input value={serialNumber} onChange={(e) => setSerialNumber(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label>Model *</Label>
                <Input value={productModel} onChange={(e) => setProductModel(e.target.value)} required />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Ngày mua</Label>
                <Input type="date" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label>Ngày hết hạn</Label>
                <Input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} required />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Trạng thái</Label>
                <Select value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="0">Còn bảo hành</option>
                  <option value="1">Hết hạn</option>
                  <option value="2">Đang sửa chữa</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Trung tâm bảo hành</Label>
                <Input value={serviceCenter} onChange={(e) => setServiceCenter(e.target.value)} />
              </div>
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
