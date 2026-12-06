"use client";

import * as React from "react";
import { Plus, Pencil, Trash2, Loader2 } from "lucide-react";
import {
  AdminApi,
  getAdminUser,
  type ServiceCenterDto,
  type WarrantyPolicyDto,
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

export default function AdminSupportCmsPage() {
  const [centers, setCenters] = React.useState<ServiceCenterDto[]>([]);
  const [policies, setPolicies] = React.useState<WarrantyPolicyDto[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const [scOpen, setScOpen] = React.useState(false);
  const [editSc, setEditSc] = React.useState<ServiceCenterDto | null>(null);
  const [scName, setScName] = React.useState("");
  const [scCity, setScCity] = React.useState("");
  const [scAddress, setScAddress] = React.useState("");
  const [scPhone, setScPhone] = React.useState("");
  const [scHours, setScHours] = React.useState("08:00 - 18:00 (T2 - T7)");
  const [scActive, setScActive] = React.useState(true);

  const [wpOpen, setWpOpen] = React.useState(false);
  const [editWp, setEditWp] = React.useState<WarrantyPolicyDto | null>(null);
  const [wpTitle, setWpTitle] = React.useState("");
  const [wpDesc, setWpDesc] = React.useState("");
  const [wpActive, setWpActive] = React.useState(true);

  const isAdmin = getAdminUser()?.role === "Admin";

  const load = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [c, p] = await Promise.all([
        AdminApi.serviceCenters.list(),
        AdminApi.warrantyPolicies.list(),
      ]);
      setCenters(Array.isArray(c) ? c : []);
      setPolicies(Array.isArray(p) ? p : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi tải trung tâm & chính sách bảo hành");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  async function saveSc(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: scName,
        city: scCity,
        address: scAddress,
        phone: scPhone,
        operatingHours: scHours,
        sortOrder: editSc?.sortOrder || 0,
        isActive: scActive,
      };
      if (editSc) await AdminApi.serviceCenters.update(editSc.id, payload);
      else await AdminApi.serviceCenters.create(payload);
      setScOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lưu trung tâm thất bại");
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
        description: wpDesc,
        sortOrder: editWp?.sortOrder || 0,
        isActive: wpActive,
      };
      if (editWp) await AdminApi.warrantyPolicies.update(editWp.id, payload);
      else await AdminApi.warrantyPolicies.create(payload);
      setWpOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lưu chính sách thất bại");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Hỗ trợ & Chính sách</h1>
        <p className="text-muted-foreground text-sm">
          Quản lý Trung tâm bảo hành và Chính sách bảo hành hiển thị trên /vn/support.
        </p>
      </div>

      {error && (
        <div className="bg-destructive/10 text-destructive rounded-lg border border-destructive/20 px-4 py-2.5 text-sm">
          {error}
        </div>
      )}

      <Tabs defaultValue="centers" className="space-y-4">
        <TabsList>
          <TabsTrigger value="centers">Trung tâm BH ({centers.length})</TabsTrigger>
          <TabsTrigger value="policies">Chính sách BH ({policies.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="centers" className="space-y-4">
          <div className="flex justify-end">
            <Button
              onClick={() => {
                setEditSc(null);
                setScName("");
                setScCity("");
                setScAddress("");
                setScPhone("");
                setScActive(true);
                setScOpen(true);
              }}
            >
              <Plus className="mr-2 size-4" />
              Thêm trung tâm
            </Button>
          </div>
          <Card className="py-0 overflow-hidden">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tên trung tâm</TableHead>
                    <TableHead>Thành phố</TableHead>
                    <TableHead>Địa chỉ</TableHead>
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
                    centers.map((c) => (
                      <TableRow key={c.id}>
                        <TableCell className="font-medium">{c.name}</TableCell>
                        <TableCell>{c.city}</TableCell>
                        <TableCell className="text-xs max-w-xs truncate">{c.address}</TableCell>
                        <TableCell>
                          <Badge variant={c.isActive ? "success" : "secondary"}>
                            {c.isActive ? "Hiển thị" : "Ẩn"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right"><div className="flex items-center justify-end gap-1.5">
                          <Button variant="outline" size="xs"
                            
                            
                            onClick={() => { setEditSc(c); setScName(c.name); setScCity(c.city); setScAddress(c.address); setScPhone(c.phone); setScHours(c.operatingHours); setScActive(c.isActive); setScOpen(true); }}><Pencil className="size-3.5" /> Sửa</Button>
                          {isAdmin && (
                            <Button variant="destructive" size="xs"
                              
                              
                              onClick={async () => {
                                if (!confirm("Xóa?")) return;
                                try { await AdminApi.serviceCenters.delete(c.id); await load(); }
                                catch (err) { setError(err instanceof Error ? err.message : "Xóa trung tâm thất bại"); }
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

        <TabsContent value="policies" className="space-y-4">
          <div className="flex justify-end">
            <Button
              onClick={() => {
                setEditWp(null);
                setWpTitle("");
                setWpDesc("");
                setWpActive(true);
                setWpOpen(true);
              }}
            >
              <Plus className="mr-2 size-4" />
              Thêm chính sách
            </Button>
          </div>
          <Card className="py-0 overflow-hidden">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tiêu đề</TableHead>
                    <TableHead>Mô tả</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {policies.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-medium">{p.title}</TableCell>
                      <TableCell className="text-xs max-w-md truncate">{p.description}</TableCell>
                      <TableCell>
                        <Badge variant={p.isActive ? "success" : "secondary"}>
                          {p.isActive ? "Hiển thị" : "Ẩn"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right"><div className="flex items-center justify-end gap-1.5">
                        <Button variant="outline" size="xs"
                          
                          
                          onClick={() => { setEditWp(p); setWpTitle(p.title); setWpDesc(p.description); setWpActive(p.isActive); setWpOpen(true); }}><Pencil className="size-3.5" /> Sửa</Button>
                        {isAdmin && (
                          <Button variant="destructive" size="xs"
                            
                            
                            onClick={async () => {
                              if (!confirm("Xóa?")) return;
                              try { await AdminApi.warrantyPolicies.delete(p.id); await load(); }
                              catch (err) { setError(err instanceof Error ? err.message : "Xóa chính sách thất bại"); }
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

      <Dialog open={scOpen} onOpenChange={setScOpen}>
        <DialogContent onClose={() => setScOpen(false)}>
          <DialogHeader>
            <DialogTitle>{editSc ? "Sửa trung tâm" : "Thêm trung tâm"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveSc} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Tên trung tâm *</Label>
                <Input value={scName} onChange={(e) => setScName(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label>Thành phố *</Label>
                <Input value={scCity} onChange={(e) => setScCity(e.target.value)} required />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Địa chỉ *</Label>
              <Input value={scAddress} onChange={(e) => setScAddress(e.target.value)} required />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Điện thoại</Label>
                <Input value={scPhone} onChange={(e) => setScPhone(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Giờ làm việc</Label>
                <Input value={scHours} onChange={(e) => setScHours(e.target.value)} />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={scActive} onCheckedChange={setScActive} id="sc-act" />
              <Label htmlFor="sc-act">Hiển thị</Label>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setScOpen(false)}>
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
            <DialogTitle>{editWp ? "Sửa chính sách" : "Thêm chính sách"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveWp} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Tiêu đề *</Label>
              <Input value={wpTitle} onChange={(e) => setWpTitle(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label>Nội dung *</Label>
              <Textarea value={wpDesc} onChange={(e) => setWpDesc(e.target.value)} required />
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={wpActive} onCheckedChange={setWpActive} id="wpol-act" />
              <Label htmlFor="wpol-act">Hiển thị</Label>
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
