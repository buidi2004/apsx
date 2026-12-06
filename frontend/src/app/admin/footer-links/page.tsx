"use client";

import * as React from "react";
import { Plus, Pencil, Trash2, Loader2 } from "lucide-react";
import {
  AdminApi,
  getAdminUser,
  normalizeEnumIndex,
  type FooterLinkDto,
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

const FOOTER_GROUP_MAP: Record<string, string> = {
  Footer: "1",
  footer: "1",
  Legal: "2",
  legal: "2",
  Social: "3",
  social: "3",
};

const GROUP_LABELS: Record<string, string> = {
  "1": "Footer",
  "2": "Legal",
  "3": "Social",
};

export default function AdminFooterLinksPage() {
  const [items, setItems] = React.useState<FooterLinkDto[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<FooterLinkDto | null>(null);
  const [saving, setSaving] = React.useState(false);

  const [label, setLabel] = React.useState("");
  const [href, setHref] = React.useState("");
  const [group, setGroup] = React.useState("1");
  const [sortOrder, setSortOrder] = React.useState("0");
  const [isActive, setIsActive] = React.useState(true);

  const isAdmin = getAdminUser()?.role === "Admin";

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      setItems(await AdminApi.footerLinks.list());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi tải footer links");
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
    setHref("");
    setGroup("1");
    setSortOrder("0");
    setIsActive(true);
    setDialogOpen(true);
  }

  function openEdit(item: FooterLinkDto) {
    setEditing(item);
    setLabel(item.label);
    setHref(item.href);
    setGroup(normalizeEnumIndex(item.group, FOOTER_GROUP_MAP, "1"));
    setSortOrder(String(item.sortOrder));
    setIsActive(item.isActive);
    setDialogOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        label,
        href,
        group: Number(group),
        sortOrder: Number(sortOrder) || 0,
        isActive,
      };
      if (editing) {
        await AdminApi.footerLinks.update(editing.id, payload);
      } else {
        await AdminApi.footerLinks.create(payload);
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
    if (!confirm("Xóa link này?")) return;
    try {
      await AdminApi.footerLinks.delete(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xóa link thất bại");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Footer & Social Links</h1>
          <p className="text-muted-foreground text-sm">
            Quản lý toàn bộ liên kết chân trang, pháp lý và mạng xã hội trên FE.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="mr-2 size-4" />
          Thêm liên kết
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
                <TableHead>Nhãn</TableHead>
                <TableHead>Nhóm</TableHead>
                <TableHead>Đường dẫn</TableHead>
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
                items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.label}</TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {GROUP_LABELS[normalizeEnumIndex(item.group, FOOTER_GROUP_MAP, "1")] ??
                          item.group}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-xs truncate">
                      {item.href}
                    </TableCell>
                    <TableCell>
                      <Badge variant={item.isActive ? "success" : "secondary"}>
                        {item.isActive ? "Hiển thị" : "Ẩn"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right"><div className="flex items-center justify-end gap-1.5">
                      <Button variant="outline" size="xs"   onClick={() => openEdit(item)}><Pencil className="size-3.5" /> Sửa</Button>
                      {isAdmin && (
                        <Button variant="destructive" size="xs"   onClick={() => handleDelete(item.id)}><Trash2 className="size-3.5" /> Xóa</Button>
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
            <DialogTitle>{editing ? "Sửa liên kết" : "Thêm liên kết"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Nhãn hiển thị *</Label>
              <Input value={label} onChange={(e) => setLabel(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label>Đường dẫn (Href) *</Label>
              <Input value={href} onChange={(e) => setHref(e.target.value)} required />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Nhóm</Label>
                <Select value={group} onChange={(e) => setGroup(e.target.value)}>
                  <option value="1">Footer</option>
                  <option value="2">Legal</option>
                  <option value="3">Social</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Thứ tự</Label>
                <Input type="number" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={isActive} onCheckedChange={setIsActive} id="fl-act" />
              <Label htmlFor="fl-act">Hiển thị</Label>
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
