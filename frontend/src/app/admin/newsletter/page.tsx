"use client";

import * as React from "react";
import { Download, Trash2, Loader2, Plus } from "lucide-react";
import {
  AdminApi,
  downloadAdminFile,
  getAdminUser,
  type NewsletterItemDto,
} from "@/lib/admin-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function AdminNewsletterPage() {
  const [items, setItems] = React.useState<NewsletterItemDto[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [addOpen, setAddOpen] = React.useState(false);
  const [newEmail, setNewEmail] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const isAdmin = getAdminUser()?.role === "Admin";

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await AdminApi.newsletter.list();
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi tải danh sách newsletter");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Newsletter Subscribers</h1>
          <p className="text-muted-foreground text-sm">
            Danh sách {items.length} email đăng ký nhận bản tin từ Footer.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            onClick={() => {
              setNewEmail("");
              setAddOpen(true);
            }}
          >
            <Plus className="mr-2 size-4" />
            Thêm Email
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              downloadAdminFile("/admin/newsletter/export-csv", "newsletter-subscribers.csv").catch(
                (err) => setError(err instanceof Error ? err.message : "Xuất CSV thất bại")
              )
            }
          >
            <Download className="mr-2 size-4" />
            Xuất CSV
          </Button>
        </div>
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
                <TableHead>Email</TableHead>
                <TableHead>Ngày đăng ký</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={3} className="h-24 text-center">
                    <Loader2 className="mx-auto size-5 animate-spin text-muted-foreground" />
                  </TableCell>
                </TableRow>
              ) : items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="h-24 text-center text-muted-foreground">
                    Chưa có email đăng ký nào.
                  </TableCell>
                </TableRow>
              ) : (
                items.map((n) => (
                  <TableRow key={n.id}>
                    <TableCell className="font-medium">{n.email}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {new Date(n.subscribedAtUtc).toLocaleString("vi-VN")}
                    </TableCell>
                    <TableCell className="text-right">
                      {isAdmin && (
                        <Button
                          variant="destructive"
                          size="xs"
                          onClick={async () => {
                            if (!confirm("Xóa email này?")) return;
                            try {
                              await AdminApi.newsletter.delete(n.id);
                              await load();
                            } catch (err) {
                              setError(err instanceof Error ? err.message : "Xóa email thất bại");
                            }
                          }}
                        >
                          <Trash2 className="size-3.5" />
                          Xóa
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent onClose={() => setAddOpen(false)}>
          <DialogHeader>
            <DialogTitle>Thêm người nhận bản tin</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newEmail.trim()) return;
              setSaving(true);
              try {
                await AdminApi.newsletter.add(newEmail.trim());
                setAddOpen(false);
                await load();
              } catch (err) {
                setError(err instanceof Error ? err.message : "Thêm email thất bại");
              } finally {
                setSaving(false);
              }
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label>Email *</Label>
              <Input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="email@example.com"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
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
