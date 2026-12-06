"use client";

import * as React from "react";
import { Plus, Pencil, Trash2, Loader2 } from "lucide-react";
import { AdminApi, getAdminUser, type DealerDto } from "@/lib/admin-api";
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

export default function AdminDealersPage() {
  const [items, setItems] = React.useState<DealerDto[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<DealerDto | null>(null);
  const [saving, setSaving] = React.useState(false);

  const [name, setName] = React.useState("");
  const [slug, setSlug] = React.useState("");
  const [logoUrl, setLogoUrl] = React.useState("");
  const [hotline, setHotline] = React.useState("");
  const [websiteUrl, setWebsiteUrl] = React.useState("");
  const [cityCoverage, setCityCoverage] = React.useState("Toàn quốc");
  const [storeCount, setStoreCount] = React.useState("1");
  const [isOfficialPartner, setIsOfficialPartner] = React.useState(true);

  const isAdmin = getAdminUser()?.role === "Admin";

  const load = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await AdminApi.dealers.list({ page: 1, pageSize: 50 });
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi tải đại lý");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  function openCreate() {
    setEditing(null);
    setName("");
    setSlug("");
    setLogoUrl("");
    setHotline("");
    setWebsiteUrl("");
    setCityCoverage("Toàn quốc");
    setStoreCount("1");
    setIsOfficialPartner(true);
    setDialogOpen(true);
  }

  function openEdit(d: DealerDto) {
    setEditing(d);
    setName(d.name);
    setSlug(d.slug);
    setLogoUrl(d.logoUrl || "");
    setHotline(d.hotline);
    setWebsiteUrl(d.websiteUrl);
    setCityCoverage(d.cityCoverage);
    setStoreCount(String(d.storeCount));
    setIsOfficialPartner(d.isOfficialPartner);
    setDialogOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const payload = {
      name,
      slug,
      logoUrl,
      websiteUrl,
      hotline,
      isOfficialPartner,
      storeCount: Number(storeCount) || 1,
      cityCoverage,
    };
    try {
      if (editing) {
        await AdminApi.dealers.update(editing.id, payload);
      } else {
        await AdminApi.dealers.create(payload);
      }
      setDialogOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lưu đại lý thất bại");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    if (!confirm("Xóa đại lý này?")) return;
    try {
      await AdminApi.dealers.delete(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xóa đại lý thất bại");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Đại lý ủy quyền</h1>
          <p className="text-muted-foreground text-sm">
            Quản lý {items.length} đối tác bán lẻ chính hãng ROG.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="mr-2 size-4" />
          Thêm đại lý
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
                <TableHead>Tên đại lý</TableHead>
                <TableHead>Hotline</TableHead>
                <TableHead>Khu vực</TableHead>
                <TableHead>Số cửa hàng</TableHead>
                <TableHead>Đối tác</TableHead>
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
                items.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell>
                      <div className="font-medium">{d.name}</div>
                      <div className="text-muted-foreground text-xs">{d.websiteUrl}</div>
                    </TableCell>
                    <TableCell>{d.hotline || "—"}</TableCell>
                    <TableCell>{d.cityCoverage}</TableCell>
                    <TableCell>{d.storeCount}</TableCell>
                    <TableCell>
                      <Badge variant={d.isOfficialPartner ? "success" : "secondary"}>
                        {d.isOfficialPartner ? "Official" : "Standard"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right"><div className="flex items-center justify-end gap-1.5">
                      <Button variant="outline" size="xs"   onClick={() => openEdit(d)}><Pencil className="size-3.5" /> Sửa</Button>
                      {isAdmin && (
                        <Button variant="destructive" size="xs"   onClick={() => handleDelete(d.id)}><Trash2 className="size-3.5" /> Xóa</Button>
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
            <DialogTitle>{editing ? "Sửa đại lý" : "Thêm đại lý"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Tên đại lý *</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label>Slug *</Label>
                <Input value={slug} onChange={(e) => setSlug(e.target.value)} required />
              </div>
            </div>
            <ImageUploadField
              label="Logo đại lý"
              value={logoUrl}
              onChange={setLogoUrl}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Hotline</Label>
                <Input value={hotline} onChange={(e) => setHotline(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Website</Label>
                <Input value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Khu vực</Label>
                <Input value={cityCoverage} onChange={(e) => setCityCoverage(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Số cửa hàng</Label>
                <Input type="number" value={storeCount} onChange={(e) => setStoreCount(e.target.value)} />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={isOfficialPartner} onCheckedChange={setIsOfficialPartner} id="dl-off" />
              <Label htmlFor="dl-off">Đối tác chính thức (Official Partner)</Label>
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
