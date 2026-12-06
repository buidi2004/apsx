"use client";

import * as React from "react";
import { Plus, Pencil, Trash2, Loader2 } from "lucide-react";
import { AdminApi, getAdminUser, type CampaignDto } from "@/lib/admin-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import { ImageUploadField } from "@/components/admin/image-upload-field";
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

export default function AdminCampaignsPage() {
  const [items, setItems] = React.useState<CampaignDto[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<CampaignDto | null>(null);
  const [saving, setSaving] = React.useState(false);

  const [badge, setBadge] = React.useState("HOT");
  const [title, setTitle] = React.useState("");
  const [period, setPeriod] = React.useState("");
  const [desc, setDesc] = React.useState("");
  const [img, setImg] = React.useState("");
  const [ctaText, setCtaText] = React.useState("XEM CHI TIẾT");
  const [ctaLink, setCtaLink] = React.useState("/vn/laptops-group");
  const [sortOrder, setSortOrder] = React.useState("0");
  const [isActive, setIsActive] = React.useState(true);

  const isAdmin = getAdminUser()?.role === "Admin";

  const load = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await AdminApi.campaigns.list();
      setItems(Array.isArray(res) ? res : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi tải sự kiện");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  function openCreate() {
    setEditing(null);
    setBadge("HOT");
    setTitle("");
    setPeriod("");
    setDesc("");
    setImg("");
    setCtaText("XEM CHI TIẾT");
    setCtaLink("/vn/laptops-group");
    setSortOrder("0");
    setIsActive(true);
    setDialogOpen(true);
  }

  function openEdit(c: CampaignDto) {
    setEditing(c);
    setBadge(c.badge);
    setTitle(c.title);
    setPeriod(c.period);
    setDesc(c.desc);
    setImg(c.img);
    setCtaText(c.ctaText);
    setCtaLink(c.ctaLink);
    setSortOrder(String(c.sortOrder));
    setIsActive(c.isActive);
    setDialogOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        badge,
        title,
        period,
        desc,
        img,
        ctaText,
        ctaLink,
        sortOrder: Number(sortOrder) || 0,
        isActive,
      };
      if (editing) {
        await AdminApi.campaigns.update(editing.id, payload);
      } else {
        await AdminApi.campaigns.create(payload);
      }
      setDialogOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lưu thất bại");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    if (!confirm("Xóa sự kiện này?")) return;
    try {
      await AdminApi.campaigns.delete(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xóa sự kiện thất bại");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Sự kiện & Chiến dịch</h1>
          <p className="text-muted-foreground text-sm">
            Quản lý trang /vn/events hiển thị cho người dùng.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="mr-2 size-4" />
          Thêm sự kiện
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
                <TableHead>Tiêu đề</TableHead>
                <TableHead>Nhãn</TableHead>
                <TableHead>Thời gian</TableHead>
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
                    <TableCell className="font-medium max-w-sm truncate">{c.title}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{c.badge}</Badge>
                    </TableCell>
                    <TableCell className="text-xs">{c.period}</TableCell>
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
        <DialogContent className="max-w-xl" onClose={() => setDialogOpen(false)}>
          <DialogHeader>
            <DialogTitle>{editing ? "Sửa sự kiện" : "Thêm sự kiện"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Tiêu đề *</Label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label>Nhãn (Badge)</Label>
                <Input value={badge} onChange={(e) => setBadge(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Thời gian diễn ra</Label>
              <Input value={period} onChange={(e) => setPeriod(e.target.value)} />
            </div>
            <ImageUploadField label="Ảnh sự kiện" value={img} onChange={setImg} required />
            <div className="space-y-1.5">
              <Label>Mô tả</Label>
              <Textarea value={desc} onChange={(e) => setDesc(e.target.value)} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Nút CTA</Label>
                <Input value={ctaText} onChange={(e) => setCtaText(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Link CTA</Label>
                <Input value={ctaLink} onChange={(e) => setCtaLink(e.target.value)} />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={isActive} onCheckedChange={setIsActive} id="camp-act" />
              <Label htmlFor="camp-act">Hiển thị</Label>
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
