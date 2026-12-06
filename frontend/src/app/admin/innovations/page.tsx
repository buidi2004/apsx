"use client";

import * as React from "react";
import { Plus, Pencil, Trash2, Loader2 } from "lucide-react";
import {
  AdminApi,
  getAdminUser,
  type InnovationItemDto,
  type AboutStoryItemDto,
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

export default function AdminInnovationsPage() {
  const [innovations, setInnovations] = React.useState<InnovationItemDto[]>([]);
  const [stories, setStories] = React.useState<AboutStoryItemDto[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  // Innovation modal
  const [inOpen, setInOpen] = React.useState(false);
  const [editIn, setEditIn] = React.useState<InnovationItemDto | null>(null);
  const [inTag, setInTag] = React.useState("COOLING");
  const [inTitle, setInTitle] = React.useState("");
  const [inDesc, setInDesc] = React.useState("");
  const [inImg, setInImg] = React.useState("");
  const [inActive, setInActive] = React.useState(true);

  // About Story modal
  const [stOpen, setStOpen] = React.useState(false);
  const [editSt, setEditSt] = React.useState<AboutStoryItemDto | null>(null);
  const [stYear, setStYear] = React.useState("2026");
  const [stHeading, setStHeading] = React.useState("");
  const [stContent, setStContent] = React.useState("");
  const [stImg, setStImg] = React.useState("");
  const [stActive, setStActive] = React.useState(true);

  const isAdmin = getAdminUser()?.role === "Admin";

  const load = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [i, s] = await Promise.all([
        AdminApi.innovations.list(),
        AdminApi.aboutStories.list(),
      ]);
      setInnovations(Array.isArray(i) ? i : []);
      setStories(Array.isArray(s) ? s : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi tải dữ liệu công nghệ & câu chuyện");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  async function saveIn(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        tag: inTag,
        title: inTitle,
        description: inDesc,
        highlightsJson: editIn?.highlightsJson || "[]",
        imageUrl: inImg,
        sortOrder: editIn?.sortOrder || 0,
        isActive: inActive,
      };
      if (editIn) await AdminApi.innovations.update(editIn.id, payload);
      else await AdminApi.innovations.create(payload);
      setInOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lưu công nghệ thất bại");
    } finally {
      setSaving(false);
    }
  }

  async function saveSt(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        yearTag: stYear,
        heading: stHeading,
        content: stContent,
        imageUrl: stImg || null,
        sortOrder: editSt?.sortOrder || 0,
        isActive: stActive,
      };
      if (editSt) await AdminApi.aboutStories.update(editSt.id, payload);
      else await AdminApi.aboutStories.create(payload);
      setStOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lưu cột mốc thất bại");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Công nghệ & Về ROG</h1>
        <p className="text-muted-foreground text-sm">
          Quản lý nội dung & hình ảnh trang /vn/innovations và /vn/about-rog.
        </p>
      </div>

      {error && (
        <div className="bg-destructive/10 text-destructive rounded-lg border border-destructive/20 px-4 py-2.5 text-sm">
          {error}
        </div>
      )}

      <Tabs defaultValue="innovations" className="space-y-4">
        <TabsList>
          <TabsTrigger value="innovations">Công nghệ ({innovations.length})</TabsTrigger>
          <TabsTrigger value="about">Về ROG ({stories.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="innovations" className="space-y-4">
          <div className="flex justify-end">
            <Button
              onClick={() => {
                setEditIn(null);
                setInTag("COOLING");
                setInTitle("");
                setInDesc("");
                setInImg("");
                setInActive(true);
                setInOpen(true);
              }}
            >
              <Plus className="mr-2 size-4" />
              Thêm công nghệ
            </Button>
          </div>
          <Card className="py-0 overflow-hidden">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tag</TableHead>
                    <TableHead>Tiêu đề</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={4} className="h-24 text-center">
                        <Loader2 className="mx-auto size-5 animate-spin text-muted-foreground" />
                      </TableCell>
                    </TableRow>
                  ) : (
                    innovations.map((i) => (
                      <TableRow key={i.id}>
                        <TableCell>
                          <Badge variant="outline">{i.tag}</Badge>
                        </TableCell>
                        <TableCell className="font-medium">{i.title}</TableCell>
                        <TableCell>
                          <Badge variant={i.isActive ? "success" : "secondary"}>
                            {i.isActive ? "Hiển thị" : "Ẩn"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right"><div className="flex items-center justify-end gap-1.5">
                          <Button variant="outline" size="xs"
                            
                            
                            onClick={() => { setEditIn(i); setInTag(i.tag); setInTitle(i.title); setInDesc(i.description); setInImg(i.imageUrl); setInActive(i.isActive); setInOpen(true); }}><Pencil className="size-3.5" /> Sửa</Button>
                          {isAdmin && (
                            <Button variant="destructive" size="xs"
                              
                              
                              onClick={async () => {
                                if (!confirm("Xóa?")) return;
                                try { await AdminApi.innovations.delete(i.id); await load(); }
                                catch (err) { setError(err instanceof Error ? err.message : "Xóa công nghệ thất bại"); }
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

        <TabsContent value="about" className="space-y-4">
          <div className="flex justify-end">
            <Button
              onClick={() => {
                setEditSt(null);
                setStYear("2026");
                setStHeading("");
                setStContent("");
                setStImg("");
                setStActive(true);
                setStOpen(true);
              }}
            >
              <Plus className="mr-2 size-4" />
              Thêm cột mốc
            </Button>
          </div>
          <Card className="py-0 overflow-hidden">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Năm</TableHead>
                    <TableHead>Tiêu đề</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stories.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-mono font-bold">{s.yearTag}</TableCell>
                      <TableCell className="font-medium">{s.heading}</TableCell>
                      <TableCell>
                        <Badge variant={s.isActive ? "success" : "secondary"}>
                          {s.isActive ? "Hiển thị" : "Ẩn"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right"><div className="flex items-center justify-end gap-1.5">
                        <Button variant="outline" size="xs"
                          
                          
                          onClick={() => { setEditSt(s); setStYear(s.yearTag); setStHeading(s.heading); setStContent(s.content); setStImg(s.imageUrl || ""); setStActive(s.isActive); setStOpen(true); }}><Pencil className="size-3.5" /> Sửa</Button>
                        {isAdmin && (
                          <Button variant="destructive" size="xs"
                            
                            
                            onClick={async () => {
                              if (!confirm("Xóa?")) return;
                              try { await AdminApi.aboutStories.delete(s.id); await load(); }
                              catch (err) { setError(err instanceof Error ? err.message : "Xóa cột mốc thất bại"); }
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

      <Dialog open={inOpen} onOpenChange={setInOpen}>
        <DialogContent onClose={() => setInOpen(false)}>
          <DialogHeader>
            <DialogTitle>{editIn ? "Sửa công nghệ" : "Thêm công nghệ"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveIn} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Tag *</Label>
                <Input value={inTag} onChange={(e) => setInTag(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label>Tiêu đề *</Label>
                <Input value={inTitle} onChange={(e) => setInTitle(e.target.value)} required />
              </div>
            </div>
            <ImageUploadField label="Ảnh minh họa" value={inImg} onChange={setInImg} required />
            <div className="space-y-1.5">
              <Label>Mô tả</Label>
              <Textarea value={inDesc} onChange={(e) => setInDesc(e.target.value)} />
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={inActive} onCheckedChange={setInActive} id="in-act" />
              <Label htmlFor="in-act">Hiển thị</Label>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setInOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={saving}>Lưu</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={stOpen} onOpenChange={setStOpen}>
        <DialogContent onClose={() => setStOpen(false)}>
          <DialogHeader>
            <DialogTitle>{editSt ? "Sửa cột mốc" : "Thêm cột mốc"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveSt} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Năm *</Label>
                <Input value={stYear} onChange={(e) => setStYear(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label>Tiêu đề *</Label>
                <Input value={stHeading} onChange={(e) => setStHeading(e.target.value)} required />
              </div>
            </div>
            <ImageUploadField label="Ảnh (tùy chọn)" value={stImg} onChange={setStImg} />
            <div className="space-y-1.5">
              <Label>Nội dung *</Label>
              <Textarea value={stContent} onChange={(e) => setStContent(e.target.value)} required />
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={stActive} onCheckedChange={setStActive} id="st-act" />
              <Label htmlFor="st-act">Hiển thị</Label>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setStOpen(false)}>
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
