"use client";

import * as React from "react";
import { Plus, Pencil, Trash2, KeyRound, Loader2 } from "lucide-react";
import { AdminApi, normalizeEnumIndex, type AdminUserDto } from "@/lib/admin-api";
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

const USER_ROLE_MAP: Record<string, string> = {
  Admin: "1",
  admin: "1",
  Editor: "2",
  editor: "2",
};

export default function AdminUsersPage() {
  const [items, setItems] = React.useState<AdminUserDto[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<AdminUserDto | null>(null);
  const [saving, setSaving] = React.useState(false);

  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [fullName, setFullName] = React.useState("");
  const [role, setRole] = React.useState("2"); // 1 Admin, 2 Editor
  const [isActive, setIsActive] = React.useState(true);

  const [resetTarget, setResetTarget] = React.useState<AdminUserDto | null>(null);
  const [newPassword, setNewPassword] = React.useState("");

  const load = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setItems(await AdminApi.users.list());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tải danh sách tài khoản");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  function openCreate() {
    setEditing(null);
    setUsername("");
    setPassword("");
    setFullName("");
    setRole("2");
    setIsActive(true);
    setDialogOpen(true);
  }

  function openEdit(u: AdminUserDto) {
    setEditing(u);
    setUsername(u.username);
    setFullName(u.fullName);
    setRole(normalizeEnumIndex(u.role, USER_ROLE_MAP, "2"));
    setIsActive(u.isActive);
    setDialogOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      if (editing) {
        await AdminApi.users.update(editing.id, {
          fullName,
          role: Number(role),
          isActive,
        });
      } else {
        await AdminApi.users.create({
          username,
          password,
          fullName,
          role: Number(role),
          isActive,
        });
      }
      setDialogOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lưu tài khoản thất bại");
    } finally {
      setSaving(false);
    }
  }

  async function handleResetPw(e: React.FormEvent) {
    e.preventDefault();
    if (!resetTarget) return;
    setSaving(true);
    try {
      await AdminApi.users.resetPassword(resetTarget.id, newPassword);
      setResetTarget(null);
      setNewPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đặt lại mật khẩu thất bại");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    if (!confirm("Xóa tài khoản admin này?")) return;
    try {
      await AdminApi.users.delete(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xóa thất bại");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Tài khoản Admin</h1>
          <p className="text-muted-foreground text-sm">
            Quản lý phân quyền Admin & Editor (chỉ Admin truy cập).
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="mr-2 size-4" />
          Thêm tài khoản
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
                <TableHead>Tên đăng nhập</TableHead>
                <TableHead>Họ tên</TableHead>
                <TableHead>Vai trò</TableHead>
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
                items.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell className="font-mono font-medium">{u.username}</TableCell>
                    <TableCell>{u.fullName}</TableCell>
                    <TableCell>
                      <Badge variant={u.role === "Admin" ? "default" : "secondary"}>
                        {u.role}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={u.isActive ? "success" : "destructive"}>
                        {u.isActive ? "Hoạt động" : "Đã khóa"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right"><div className="flex items-center justify-end gap-1.5">
                      <Button variant="outline" size="xs"   onClick={() => openEdit(u)}><Pencil className="size-3.5" /> Sửa</Button>
                      <Button variant="outline" size="xs"
                        
                        
                        onClick={() => { setResetTarget(u); setNewPassword(""); }}><KeyRound className="size-3.5" /> Đặt lại MK</Button>
                      <Button variant="destructive" size="xs"   onClick={() => handleDelete(u.id)}><Trash2 className="size-3.5" /> Xóa</Button>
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
            <DialogTitle>{editing ? "Cập nhật tài khoản" : "Tạo tài khoản Admin"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            {!editing && (
              <>
                <div className="space-y-1.5">
                  <Label>Tên đăng nhập *</Label>
                  <Input value={username} onChange={(e) => setUsername(e.target.value)} required />
                </div>
                <div className="space-y-1.5">
                  <Label>Mật khẩu (≥ 8 ký tự) *</Label>
                  <Input
                    type="password"
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
              </>
            )}
            <div className="space-y-1.5">
              <Label>Họ tên *</Label>
              <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            </div>
            <div className="grid gap-3 sm:grid-cols-2 items-center">
              <div className="space-y-1.5">
                <Label>Vai trò</Label>
                <Select value={role} onChange={(e) => setRole(e.target.value)}>
                  <option value="1">Admin</option>
                  <option value="2">Editor</option>
                </Select>
              </div>
              <div className="flex items-center gap-2 pt-5">
                <Switch checked={isActive} onCheckedChange={setIsActive} id="usr-act" />
                <Label htmlFor="usr-act">Hoạt động</Label>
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

      <Dialog open={!!resetTarget} onOpenChange={(o) => !o && setResetTarget(null)}>
        <DialogContent onClose={() => setResetTarget(null)}>
          <DialogHeader>
            <DialogTitle>Đặt lại mật khẩu cho {resetTarget?.username}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleResetPw} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Mật khẩu mới (≥ 8 ký tự)</Label>
              <Input
                type="password"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setResetTarget(null)}>
                Hủy
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
                Lưu mật khẩu mới
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
