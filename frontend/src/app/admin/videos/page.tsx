"use client";

import * as React from "react";
import { Plus, Pencil, Trash2, Loader2 } from "lucide-react";
import { AdminApi, getAdminUser, type VideoItemDto } from "@/lib/admin-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

export default function AdminVideosPage() {
  const [items, setItems] = React.useState<VideoItemDto[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<VideoItemDto | null>(null);
  const [saving, setSaving] = React.useState(false);

  const [title, setTitle] = React.useState("");
  const [videoUrl, setVideoUrl] = React.useState("");
  const [thumbnailUrl, setThumbnailUrl] = React.useState("");
  const [isBig, setIsBig] = React.useState(false);
  const [sortOrder, setSortOrder] = React.useState("0");
  const [isActive, setIsActive] = React.useState(true);

  const isAdmin = getAdminUser()?.role === "Admin";

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      setItems(await AdminApi.videos.list());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi tải videos");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  function openCreate() {
    setEditing(null);
    setTitle("");
    setVideoUrl("");
    setThumbnailUrl("");
    setIsBig(false);
    setSortOrder("0");
    setIsActive(true);
    setDialogOpen(true);
  }

  function openEdit(v: VideoItemDto) {
    setEditing(v);
    setTitle(v.title);
    setVideoUrl(v.videoUrl);
    setThumbnailUrl(v.thumbnailUrl);
    setIsBig(v.isBig);
    setSortOrder(String(v.sortOrder));
    setIsActive(v.isActive);
    setDialogOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title,
        videoUrl,
        thumbnailUrl,
        isBig,
        sortOrder: Number(sortOrder) || 0,
        isActive,
      };
      if (editing) {
        await AdminApi.videos.update(editing.id, payload);
      } else {
        await AdminApi.videos.create(payload);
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
    if (!confirm("Xóa video này?")) return;
    try {
      await AdminApi.videos.delete(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xóa video thất bại");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Videos ROG</h1>
          <p className="text-muted-foreground text-sm">
            Quản lý danh sách video nổi bật hiển thị trên trang chủ.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="mr-2 size-4" />
          Thêm Video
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
                <TableHead>Video URL</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-28 text-center">
                    <Loader2 className="mx-auto size-5 animate-spin text-muted-foreground" />
                  </TableCell>
                </TableRow>
              ) : (
                items.map((v) => (
                  <TableRow key={v.id}>
                    <TableCell className="font-medium max-w-sm truncate">{v.title}</TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-xs truncate">
                      {v.videoUrl}
                    </TableCell>
                    <TableCell>
                      <Badge variant={v.isActive ? "success" : "secondary"}>
                        {v.isActive ? "Hiển thị" : "Ẩn"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right"><div className="flex items-center justify-end gap-1.5">
                      <Button variant="outline" size="xs"   onClick={() => openEdit(v)}><Pencil className="size-3.5" /> Sửa</Button>
                      {isAdmin && (
                        <Button variant="destructive" size="xs"   onClick={() => handleDelete(v.id)}><Trash2 className="size-3.5" /> Xóa</Button>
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
            <DialogTitle>{editing ? "Sửa Video" : "Thêm Video"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Tiêu đề *</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label>Link Video (YouTube/MP4) *</Label>
              <Input value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} required />
            </div>
            <ImageUploadField
              label="Ảnh Thumbnail Video"
              value={thumbnailUrl}
              onChange={setThumbnailUrl}
              required
            />
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <Switch checked={isBig} onCheckedChange={setIsBig} id="vid-big" />
                <Label htmlFor="vid-big">Video lớn</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={isActive} onCheckedChange={setIsActive} id="vid-act" />
                <Label htmlFor="vid-act">Hiển thị</Label>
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
