"use client";

import * as React from "react";
import { Plus, Pencil, Trash2, Loader2 } from "lucide-react";
import {
  AdminApi,
  getAdminUser,
  type SocialChannelItemDto,
  type EliteTierItemDto,
} from "@/lib/admin-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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

export default function AdminCommunityPage() {
  const [channels, setChannels] = React.useState<SocialChannelItemDto[]>([]);
  const [tiers, setTiers] = React.useState<EliteTierItemDto[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const [chOpen, setChOpen] = React.useState(false);
  const [editCh, setEditCh] = React.useState<SocialChannelItemDto | null>(null);
  const [chName, setChName] = React.useState("");
  const [chMembers, setChMembers] = React.useState("");
  const [chDesc, setChDesc] = React.useState("");
  const [chLink, setChLink] = React.useState("");
  const [chBtn, setChBtn] = React.useState("Tham gia ngay");
  const [chActive, setChActive] = React.useState(true);

  const [trOpen, setTrOpen] = React.useState(false);
  const [editTr, setEditTr] = React.useState<EliteTierItemDto | null>(null);
  const [trTier, setTrTier] = React.useState("");
  const [trRange, setTrRange] = React.useState("");
  const [trPerk, setTrPerk] = React.useState("");
  const [trActive, setTrActive] = React.useState(true);

  const isAdmin = getAdminUser()?.role === "Admin";

  const load = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [c, t] = await Promise.all([
        AdminApi.community.listChannels(),
        AdminApi.community.listTiers(),
      ]);
      setChannels(Array.isArray(c) ? c : []);
      setTiers(Array.isArray(t) ? t : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi tải dữ liệu cộng đồng");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  async function saveCh(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: chName,
        membersCount: chMembers,
        description: chDesc,
        link: chLink,
        buttonText: chBtn,
        sortOrder: editCh?.sortOrder || 0,
        isActive: chActive,
      };
      if (editCh) await AdminApi.community.updateChannel(editCh.id, payload);
      else await AdminApi.community.createChannel(payload);
      setChOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lưu kênh thất bại");
    } finally {
      setSaving(false);
    }
  }

  async function saveTr(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        tier: trTier,
        pointsRange: trRange,
        perk: trPerk,
        sortOrder: editTr?.sortOrder || 0,
        isActive: trActive,
      };
      if (editTr) await AdminApi.community.updateTier(editTr.id, payload);
      else await AdminApi.community.createTier(payload);
      setTrOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lưu hạng Elite thất bại");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Cộng đồng ROG</h1>
        <p className="text-muted-foreground text-sm">
          Quản lý Kênh cộng đồng & Hạng thành viên ROG Elite hiển thị ở /vn/community.
        </p>
      </div>

      {error && (
        <div className="bg-destructive/10 text-destructive rounded-lg border border-destructive/20 px-4 py-2.5 text-sm">
          {error}
        </div>
      )}

      <Tabs defaultValue="channels" className="space-y-4">
        <TabsList>
          <TabsTrigger value="channels">Kênh cộng đồng ({channels.length})</TabsTrigger>
          <TabsTrigger value="tiers">Hạng ROG Elite ({tiers.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="channels" className="space-y-4">
          <div className="flex justify-end">
            <Button
              onClick={() => {
                setEditCh(null);
                setChName("");
                setChMembers("");
                setChDesc("");
                setChLink("");
                setChBtn("Tham gia ngay");
                setChActive(true);
                setChOpen(true);
              }}
            >
              <Plus className="mr-2 size-4" />
              Thêm kênh
            </Button>
          </div>
          <Card className="py-0 overflow-hidden">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tên kênh</TableHead>
                    <TableHead>Thành viên</TableHead>
                    <TableHead>Liên kết</TableHead>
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
                    channels.map((c) => (
                      <TableRow key={c.id}>
                        <TableCell className="font-medium">{c.name}</TableCell>
                        <TableCell>{c.membersCount}</TableCell>
                        <TableCell className="text-xs max-w-xs truncate">{c.link}</TableCell>
                        <TableCell>
                          <Badge variant={c.isActive ? "success" : "secondary"}>
                            {c.isActive ? "Hiển thị" : "Ẩn"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right"><div className="flex items-center justify-end gap-1.5">
                          <Button variant="outline" size="xs"
                            
                            
                            onClick={() => { setEditCh(c); setChName(c.name); setChMembers(c.membersCount); setChDesc(c.description); setChLink(c.link); setChBtn(c.buttonText); setChActive(c.isActive); setChOpen(true); }}><Pencil className="size-3.5" /> Sửa</Button>
                          {isAdmin && (
                            <Button variant="destructive" size="xs"
                              
                              
                              onClick={async () => {
                                if (!confirm("Xóa?")) return;
                                try { await AdminApi.community.deleteChannel(c.id); await load(); }
                                catch (err) { setError(err instanceof Error ? err.message : "Xóa kênh thất bại"); }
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

        <TabsContent value="tiers" className="space-y-4">
          <div className="flex justify-end">
            <Button
              onClick={() => {
                setEditTr(null);
                setTrTier("");
                setTrRange("");
                setTrPerk("");
                setTrActive(true);
                setTrOpen(true);
              }}
            >
              <Plus className="mr-2 size-4" />
              Thêm hạng Elite
            </Button>
          </div>
          <Card className="py-0 overflow-hidden">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Hạng</TableHead>
                    <TableHead>Mốc điểm</TableHead>
                    <TableHead>Quyền lợi</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tiers.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell className="font-semibold">{t.tier}</TableCell>
                      <TableCell className="font-mono text-xs">{t.pointsRange}</TableCell>
                      <TableCell className="text-xs max-w-md truncate">{t.perk}</TableCell>
                      <TableCell>
                        <Badge variant={t.isActive ? "success" : "secondary"}>
                          {t.isActive ? "Hiển thị" : "Ẩn"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right"><div className="flex items-center justify-end gap-1.5">
                        <Button variant="outline" size="xs"
                          
                          
                          onClick={() => { setEditTr(t); setTrTier(t.tier); setTrRange(t.pointsRange); setTrPerk(t.perk); setTrActive(t.isActive); setTrOpen(true); }}><Pencil className="size-3.5" /> Sửa</Button>
                        {isAdmin && (
                          <Button variant="destructive" size="xs"
                            
                            
                            onClick={async () => {
                              if (!confirm("Xóa?")) return;
                              try { await AdminApi.community.deleteTier(t.id); await load(); }
                              catch (err) { setError(err instanceof Error ? err.message : "Xóa hạng Elite thất bại"); }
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

      <Dialog open={chOpen} onOpenChange={setChOpen}>
        <DialogContent onClose={() => setChOpen(false)}>
          <DialogHeader>
            <DialogTitle>{editCh ? "Sửa kênh" : "Thêm kênh cộng đồng"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveCh} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Tên kênh *</Label>
                <Input value={chName} onChange={(e) => setChName(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label>Số thành viên</Label>
                <Input value={chMembers} onChange={(e) => setChMembers(e.target.value)} />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Link tham gia *</Label>
                <Input value={chLink} onChange={(e) => setChLink(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label>Nhãn nút</Label>
                <Input value={chBtn} onChange={(e) => setChBtn(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Mô tả</Label>
              <Textarea value={chDesc} onChange={(e) => setChDesc(e.target.value)} />
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={chActive} onCheckedChange={setChActive} id="ch-act" />
              <Label htmlFor="ch-act">Hiển thị</Label>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setChOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={saving}>Lưu</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={trOpen} onOpenChange={setTrOpen}>
        <DialogContent onClose={() => setTrOpen(false)}>
          <DialogHeader>
            <DialogTitle>{editTr ? "Sửa hạng Elite" : "Thêm hạng Elite"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveTr} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Tên hạng *</Label>
                <Input value={trTier} onChange={(e) => setTrTier(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label>Mốc điểm *</Label>
                <Input value={trRange} onChange={(e) => setTrRange(e.target.value)} required />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Quyền lợi *</Label>
              <Textarea value={trPerk} onChange={(e) => setTrPerk(e.target.value)} required />
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={trActive} onCheckedChange={setTrActive} id="tr-act" />
              <Label htmlFor="tr-act">Hiển thị</Label>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setTrOpen(false)}>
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
