"use client";

import * as React from "react";
import { Plus, Pencil, Trash2, Loader2 } from "lucide-react";
import { AdminApi, getAdminUser, type ProductCategoryDto } from "@/lib/admin-api";
import { Button } from "@/components/ui/button";
import { ImageUploadField } from "@/components/admin/image-upload-field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

export default function AdminCategoriesPage() {
  const [items, setItems] = React.useState<ProductCategoryDto[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<ProductCategoryDto | null>(null);
  const [saving, setSaving] = React.useState(false);

  const [label, setLabel] = React.useState("");
  const [imageUrl, setImageUrl] = React.useState("");
  const [href, setHref] = React.useState("");
  const [sortOrder, setSortOrder] = React.useState("0");
  const [isActive, setIsActive] = React.useState(true);

  const isAdmin = getAdminUser()?.role === "Admin";

  const load = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setItems(await AdminApi.categories.list());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi tải danh mục");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  function openCreate() {
    setEditing(null);
    setLabel("");
    setImageUrl("");
    setHref("");
    setSortOrder("0");
    setIsActive(true);
    setDialogOpen(true);
  }

  function openEdit(c: ProductCategoryDto) {
    setEditing(c);
    setLabel(c.label);
    setImageUrl(c.imageUrl);
    setHref(c.href);
    setSortOrder(String(c.sortOrder));
    setIsActive(c.isActive);
    setDialogOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        label,
        imageUrl,
        href,
        sortOrder: Number(sortOrder) || 0,
        isActive,
      };
      if (editing) {
        await AdminApi.categories.update(editing.id, payload);
      } else {
        await AdminApi.categories.create(payload);
      }
      setDialogOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lưu danh mục thất bại");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    if (!confirm("Xóa danh mục này?")) return;
    try {
      await AdminApi.categories.delete(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xóa thất bại");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Danh mục sản phẩm</h1>
          <p className="text-muted-foreground text-sm">
            Quản lý {items.length} danh mục hiển thị trên trang chủ.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="mr-2 size-4" />
          Thêm danh mục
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
                <TableHead>Tên danh mục</TableHead>
                <TableHead>Đường dẫn</TableHead>
                <TableHead>Thứ tự</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-28 text-center">
                    <Loader2 className="mx-auto size-5 animate-spin text-muted-foreground" />
                  </TableCell>
                </TableRow>
              ) : (
                items.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">{c.label}</TableCell>
                    <TableCell className="text-muted-foreground text-xs max-w-xs truncate">
                      {c.href}
                    </TableCell>
                    <TableCell>{c.sortOrder}</TableCell>
                    <TableCell>
                      <Badge variant={c.isActive ? "success" : "secondary"}>
                        {c.isActive ? "Hiển thị" : "Ẩn"}
                      </Badge>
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
            <DialogTitle>{editing ? "Sửa danh mục" : "Thêm danh mục"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Tên danh mục *</Label>
              <Input value={label} onChange={(e) => setLabel(e.target.value)} required />
            </div>
            <ImageUploadField
              label="Ảnh danh mục"
              value={imageUrl}
              onChange={setImageUrl}
              required
            />
            <div className="space-y-1.5">
              <Label>Đường dẫn *</Label>
              <Input value={href} onChange={(e) => setHref(e.target.value)} required />
            </div>
            <div className="grid gap-3 sm:grid-cols-2 items-center">
              <div className="space-y-1.5">
                <Label>Thứ tự</Label>
                <Input
                  type="number"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                />
              </div>
              <div className="flex items-center gap-2 pt-5">
                <Switch checked={isActive} onCheckedChange={setIsActive} id="cat-act" />
                <Label htmlFor="cat-act">Hiển thị</Label>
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
