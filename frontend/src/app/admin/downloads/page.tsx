"use client";

import * as React from "react";
import { Plus, Pencil, Trash2, Loader2 } from "lucide-react";
import {
  AdminApi,
  getAdminUser,
  type SoftwareDownloadDto,
  type WallpaperItemDto,
} from "@/lib/admin-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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

export default function AdminDownloadsPage() {
  const [downloads, setDownloads] = React.useState<SoftwareDownloadDto[]>([]);
  const [wallpapers, setWallpapers] = React.useState<WallpaperItemDto[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");

  // Software modal
  const [swOpen, setSwOpen] = React.useState(false);
  const [editSw, setEditSw] = React.useState<SoftwareDownloadDto | null>(null);
  const [swName, setSwName] = React.useState("");
  const [swVer, setSwVer] = React.useState("");
  const [swSize, setSwSize] = React.useState("");
  const [swDesc, setSwDesc] = React.useState("");
  const [swOs, setSwOs] = React.useState("Windows 11 / 10 64-bit");
  const [swUrl, setSwUrl] = React.useState("");
  const [swActive, setSwActive] = React.useState(true);

  // Wallpaper modal
  const [wpOpen, setWpOpen] = React.useState(false);
  const [editWp, setEditWp] = React.useState<WallpaperItemDto | null>(null);
  const [wpTitle, setWpTitle] = React.useState("");
  const [wpRes, setWpRes] = React.useState("3840x2160 (4K)");
  const [wpImg, setWpImg] = React.useState("");
  const [wpUrl, setWpUrl] = React.useState("");
  const [wpActive, setWpActive] = React.useState(true);
  const [saving, setSaving] = React.useState(false);

  const isAdmin = getAdminUser()?.role === "Admin";

  const load = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [d, w] = await Promise.all([
        AdminApi.downloads.list(),
        AdminApi.wallpapers.list(),
      ]);
      setDownloads(Array.isArray(d) ? d : []);
      setWallpapers(Array.isArray(w) ? w : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi tải dữ liệu");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  async function saveSw(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: swName,
        version: swVer,
        size: swSize,
        desc: swDesc,
        featuresJson: editSw?.featuresJson || "[]",
        os: swOs,
        badge: editSw?.badge || "",
        downloadUrl: swUrl,
        isActive: swActive,
        sortOrder: editSw?.sortOrder || 0,
      };
      if (editSw) await AdminApi.downloads.update(editSw.id, payload);
      else await AdminApi.downloads.create(payload);
      setSwOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lưu phần mềm thất bại");
    } finally {
      setSaving(false);
    }
  }

  async function saveWp(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title: wpTitle,
        resolution: wpRes,
        imageUrl: wpImg,
        downloadUrl: wpUrl || wpImg,
        sortOrder: editWp?.sortOrder || 0,
        isActive: wpActive,
      };
      if (editWp) await AdminApi.wallpapers.update(editWp.id, payload);
      else await AdminApi.wallpapers.create(payload);
      setWpOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lưu hình nền thất bại");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Tải về & Hình nền</h1>
        <p className="text-muted-foreground text-sm">
          Quản lý phần mềm, driver và bộ hình nền ROG hiển thị ở /vn/downloads.
        </p>
      </div>

      {error && (
        <div className="bg-destructive/10 text-destructive rounded-lg border border-destructive/20 px-4 py-2.5 text-sm">
          {error}
        </div>
      )}

      <Tabs defaultValue="software" className="space-y-4">
        <TabsList>
          <TabsTrigger value="software">Phần mềm ({downloads.length})</TabsTrigger>
          <TabsTrigger value="wallpapers">Hình nền ({wallpapers.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="software" className="space-y-4">
          <div className="flex justify-end">
            <Button
              onClick={() => {
                setEditSw(null);
                setSwName("");
                setSwVer("");
                setSwSize("");
                setSwDesc("");
                setSwUrl("");
                setSwActive(true);
                setSwOpen(true);
              }}
            >
              <Plus className="mr-2 size-4" />
              Thêm phần mềm
            </Button>
          </div>
          <Card className="py-0 overflow-hidden">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tên phần mềm</TableHead>
                    <TableHead>Phiên bản</TableHead>
                    <TableHead>Dung lượng</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={5} className="h-24 text-center">
                        <Loader2 className="mx-auto size-5 animate-spin text-muted-foreground" />
                      </TableCell>
                    </TableRow>
                  ) : (
                    downloads.map((d) => (
                      <TableRow key={d.id}>
                        <TableCell className="font-medium">{d.name}</TableCell>
                        <TableCell className="font-mono text-xs">{d.version}</TableCell>
                        <TableCell className="text-xs">{d.size}</TableCell>
                        <TableCell>
                          <Badge variant={d.isActive ? "success" : "secondary"}>
                            {d.isActive ? "Hiển thị" : "Ẩn"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right"><div className="flex items-center justify-end gap-1.5">
                          <Button variant="outline" size="xs"
                            
                            
                            onClick={() => { setEditSw(d); setSwName(d.name); setSwVer(d.version); setSwSize(d.size); setSwDesc(d.desc); setSwOs(d.os); setSwUrl(d.downloadUrl); setSwActive(d.isActive); setSwOpen(true); }}><Pencil className="size-3.5" /> Sửa</Button>
                          {isAdmin && (
                            <Button variant="destructive" size="xs"
                              
                              
                              onClick={async () => {
                                if (!confirm("Xóa?")) return;
                                try { await AdminApi.downloads.delete(d.id); await load(); }
                                catch (err) { setError(err instanceof Error ? err.message : "Xóa phần mềm thất bại"); }
                              }}><Trash2 className="size-3.5" /> Xóa</Button>
                          )}
                        </div></TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="wallpapers" className="space-y-4">
          <div className="flex justify-end">
            <Button
              onClick={() => {
                setEditWp(null);
                setWpTitle("");
                setWpRes("3840x2160 (4K)");
                setWpImg("");
                setWpUrl("");
                setWpActive(true);
                setWpOpen(true);
              }}
            >
              <Plus className="mr-2 size-4" />
              Thêm hình nền
            </Button>
          </div>
          <Card className="py-0 overflow-hidden">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tiêu đề</TableHead>
                    <TableHead>Độ phân giải</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {wallpapers.map((w) => (
                    <TableRow key={w.id}>
                      <TableCell className="font-medium">{w.title}</TableCell>
                      <TableCell className="text-xs">{w.resolution}</TableCell>
                      <TableCell>
                        <Badge variant={w.isActive ? "success" : "secondary"}>
                          {w.isActive ? "Hiển thị" : "Ẩn"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right"><div className="flex items-center justify-end gap-1.5">
                        <Button variant="outline" size="xs"
                          
                          
                          onClick={() => { setEditWp(w); setWpTitle(w.title); setWpRes(w.resolution); setWpImg(w.imageUrl); setWpUrl(w.downloadUrl); setWpActive(w.isActive); setWpOpen(true); }}><Pencil className="size-3.5" /> Sửa</Button>
                        {isAdmin && (
                          <Button variant="destructive" size="xs"
                            
                            
                            onClick={async () => {
                              if (!confirm("Xóa?")) return;
                              try { await AdminApi.wallpapers.delete(w.id); await load(); }
                              catch (err) { setError(err instanceof Error ? err.message : "Xóa hình nền thất bại"); }
                            }}><Trash2 className="size-3.5" /> Xóa</Button>
                        )}
                      </div></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={swOpen} onOpenChange={setSwOpen}>
        <DialogContent onClose={() => setSwOpen(false)}>
          <DialogHeader>
            <DialogTitle>{editSw ? "Sửa phần mềm" : "Thêm phần mềm"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveSw} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Tên phần mềm *</Label>
              <Input value={swName} onChange={(e) => setSwName(e.target.value)} required />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Phiên bản</Label>
                <Input value={swVer} onChange={(e) => setSwVer(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Dung lượng</Label>
                <Input value={swSize} onChange={(e) => setSwSize(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Link tải về *</Label>
              <Input value={swUrl} onChange={(e) => setSwUrl(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label>Mô tả</Label>
              <Textarea value={swDesc} onChange={(e) => setSwDesc(e.target.value)} />
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={swActive} onCheckedChange={setSwActive} id="sw-act" />
              <Label htmlFor="sw-act">Hiển thị</Label>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSwOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={saving}>Lưu</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={wpOpen} onOpenChange={setWpOpen}>
        <DialogContent onClose={() => setWpOpen(false)}>
          <DialogHeader>
            <DialogTitle>{editWp ? "Sửa hình nền" : "Thêm hình nền"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveWp} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Tiêu đề *</Label>
                <Input value={wpTitle} onChange={(e) => setWpTitle(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label>Độ phân giải</Label>
                <Input value={wpRes} onChange={(e) => setWpRes(e.target.value)} />
              </div>
            </div>
            <ImageUploadField label="Ảnh hình nền" value={wpImg} onChange={setWpImg} required />
            <div className="space-y-1.5">
              <Label>Link tải gốc (tùy chọn)</Label>
              <Input value={wpUrl} onChange={(e) => setWpUrl(e.target.value)} />
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={wpActive} onCheckedChange={setWpActive} id="wp-act" />
              <Label htmlFor="wp-act">Hiển thị</Label>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setWpOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={saving}>Lưu</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
