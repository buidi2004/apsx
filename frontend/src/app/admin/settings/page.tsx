"use client";

import * as React from "react";
import {
  User,
  KeyRound,
  Palette,
  Bell,
  Globe,
  Save,
  Plus,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import {
  AdminApi,
  getAdminUser,
  type SiteSettingDto,
} from "@/lib/admin-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { ImageUploadField } from "@/components/admin/image-upload-field";
import { cn } from "@/lib/utils";

type SettingsSection =
  | "profile"
  | "account"
  | "appearance"
  | "notifications"
  | "site";

const SIDEBAR_ITEMS: {
  id: SettingsSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "profile", label: "Profile", icon: User },
  { id: "account", label: "Account & Password", icon: KeyRound },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "site", label: "Site Config (CMS)", icon: Globe },
];

export default function AdminSettingsPage() {
  const [section, setSection] = React.useState<SettingsSection>("profile");
  const [user, setUser] = React.useState<{
    username: string;
    fullName: string;
    role: string;
  } | null>(null);

  const [settings, setSettings] = React.useState<SiteSettingDto[]>([]);
  const [values, setValues] = React.useState<Record<string, string>>({});
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [message, setMessage] = React.useState("");
  const [error, setError] = React.useState("");

  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [pwSaving, setPwSaving] = React.useState(false);

  const [notifOrders, setNotifOrders] = React.useState(true);
  const [notifReviews, setNotifReviews] = React.useState(true);
  const [notifLowStock, setNotifLowStock] = React.useState(true);

  const [newKeyName, setNewKeyName] = React.useState("");
  const [newKeyValue, setNewKeyValue] = React.useState("");
  const [addingKey, setAddingKey] = React.useState(false);
  const [activeTheme, setActiveTheme] = React.useState<"light" | "dark" | "system">("system");

  React.useEffect(() => {
    setUser(getAdminUser());
    const savedTheme = localStorage.getItem("rog_admin_theme");
    if (savedTheme === "light" || savedTheme === "dark" || savedTheme === "system") {
      setActiveTheme(savedTheme);
    }
    try {
      const savedNotif = localStorage.getItem("rog_admin_notif_prefs");
      if (savedNotif) {
        const parsed = JSON.parse(savedNotif) as { orders?: boolean; reviews?: boolean; lowStock?: boolean };
        if (typeof parsed.orders === "boolean") setNotifOrders(parsed.orders);
        if (typeof parsed.reviews === "boolean") setNotifReviews(parsed.reviews);
        if (typeof parsed.lowStock === "boolean") setNotifLowStock(parsed.lowStock);
      }
    } catch {}
    AdminApi.siteSettings
      .list()
      .then((list) => {
        setSettings(list);
        const map: Record<string, string> = {};
        for (const item of list) map[item.key] = item.value;
        setValues(map);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Lỗi tải cấu hình")
      )
      .finally(() => setLoading(false));
  }, []);

  function applyAdminTheme(mode: "light" | "dark" | "system") {
    localStorage.setItem("rog_admin_theme", mode);
    setActiveTheme(mode);
    const dark =
      mode === "dark" ||
      (mode === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", dark);
    setMessage(`Đã áp dụng & lưu giao diện: ${mode.toUpperCase()}.`);
  }

  function handleSaveNotifications() {
    localStorage.setItem(
      "rog_admin_notif_prefs",
      JSON.stringify({ orders: notifOrders, reviews: notifReviews, lowStock: notifLowStock })
    );
    setMessage("Đã lưu tùy chọn thông báo quản trị.");
  }

  async function handleAddSiteKey(e: React.FormEvent) {
    e.preventDefault();
    const k = newKeyName.trim();
    if (!k) return;
    setAddingKey(true);
    setError("");
    setMessage("");
    try {
      const created = await AdminApi.siteSettings.update(k, { value: newKeyValue });
      setSettings((prev) => (prev.some((s) => s.key === k) ? prev : [...prev, created]));
      setValues((prev) => ({ ...prev, [k]: newKeyValue }));
      setNewKeyName("");
      setNewKeyValue("");
      setMessage(`Đã thêm & lưu khóa cấu hình "${k}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Thêm khóa thất bại");
    } finally {
      setAddingKey(false);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");
    try {
      await AdminApi.siteSettings.updateRange(values);
      setMessage("Đã lưu cấu hình website thành công.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lưu cấu hình thất bại");
    } finally {
      setSaving(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwSaving(true);
    setMessage("");
    setError("");
    try {
      await AdminApi.account.changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setMessage("Đã đổi mật khẩu thành công.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đổi mật khẩu thất bại");
    } finally {
      setPwSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground text-sm">
          Quản lý tài khoản, giao diện và cấu hình hệ thống ROG Storefront.
        </p>
      </div>

      <Separator />

      {message && (
        <div className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 flex items-center gap-2 rounded-lg border border-emerald-500/20 px-4 py-2.5 text-sm">
          <CheckCircle2 className="size-4 shrink-0" />
          {message}
        </div>
      )}

      {error && (
        <div className="bg-destructive/10 text-destructive rounded-lg border border-destructive/20 px-4 py-2.5 text-sm">
          {error}
        </div>
      )}

      <div className="flex flex-col space-y-8 lg:flex-row lg:space-y-0 lg:space-x-12">
        {/* Left Vertical Nav (exact shadcn-admin pattern) */}
        <aside className="lg:w-56 shrink-0">
          <nav className="flex space-x-2 overflow-x-auto lg:flex-col lg:space-y-1 lg:space-x-0">
            {SIDEBAR_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id);
                    setMessage("");
                    setError("");
                  }}
                  className={cn(
                    "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors text-left",
                    active
                      ? "bg-muted text-foreground"
                      : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                  )}
                >
                  <Icon className="size-4 shrink-0" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Right Content Area */}
        <div className="flex-1 lg:max-w-3xl space-y-6">
          {section === "profile" && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-medium">Profile</h3>
                <p className="text-muted-foreground text-sm">
                  Thông tin tài khoản quản trị đang đăng nhập.
                </p>
              </div>
              <Separator />
              <div className="grid gap-4 max-w-md">
                <div className="space-y-1.5">
                  <Label>Username</Label>
                  <Input value={user?.username ?? ""} disabled />
                </div>
                <div className="space-y-1.5">
                  <Label>Full Name</Label>
                  <Input value={user?.fullName ?? ""} disabled />
                </div>
                <div className="space-y-1.5">
                  <Label>Role</Label>
                  <Input value={user?.role ?? ""} disabled />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" onClick={() => setSection("account")}>
                    <KeyRound className="mr-2 size-4" />
                    Đổi mật khẩu tài khoản →
                  </Button>
                  <Button type="button" onClick={() => setSection("site")}>
                    <Globe className="mr-2 size-4" />
                    Cấu hình & Lưu Website (CMS) →
                  </Button>
                </div>
              </div>
            </div>
          )}

          {section === "account" && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-medium">Account & Password</h3>
                <p className="text-muted-foreground text-sm">
                  Cập nhật mật khẩu đăng nhập cho tài khoản hiện tại.
                </p>
              </div>
              <Separator />
              <form
                onSubmit={handleChangePassword}
                className="space-y-4 max-w-md"
              >
                <div className="space-y-1.5">
                  <Label>Mật khẩu hiện tại</Label>
                  <Input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                  />
                </div>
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
                <Button type="submit" disabled={pwSaving}>
                  {pwSaving && (
                    <Loader2 className="mr-2 size-4 animate-spin" />
                  )}
                  Lưu mật khẩu mới
                </Button>
              </form>
            </div>
          )}

          {section === "appearance" && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-medium">Appearance</h3>
                <p className="text-muted-foreground text-sm">
                  Tùy chỉnh Light/Dark mode và kiểu Sidebar (Inset, Floating,
                  Sidebar) bằng nút cài đặt ở góc trên bên phải thanh Header.
                </p>
              </div>
              <Separator />
              <div className="grid gap-4 sm:grid-cols-3 max-w-2xl">
                {(
                  [
                    {
                      id: "light" as const,
                      title: "Light Theme",
                      preview: (
                        <div className="space-y-1.5 rounded-md bg-[#ecedef] p-2">
                          <div className="h-2 w-20 rounded-lg bg-white" />
                          <div className="h-2 w-28 rounded-lg bg-white" />
                        </div>
                      ),
                    },
                    {
                      id: "dark" as const,
                      title: "Dark Theme",
                      preview: (
                        <div className="space-y-1.5 rounded-md bg-slate-950 p-2">
                          <div className="h-2 w-20 rounded-lg bg-slate-800" />
                          <div className="h-2 w-28 rounded-lg bg-slate-800" />
                        </div>
                      ),
                    },
                    {
                      id: "system" as const,
                      title: "System Default",
                      preview: (
                        <div className="space-y-1.5 rounded-md bg-gradient-to-r from-[#ecedef] to-slate-900 p-2">
                          <div className="h-2 w-20 rounded-lg bg-white/80" />
                          <div className="h-2 w-28 rounded-lg bg-slate-700/80" />
                        </div>
                      ),
                    },
                  ]
                ).map((item) => {
                  const selected = activeTheme === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => applyAdminTheme(item.id)}
                      className={cn(
                        "rounded-lg border p-4 space-y-2 text-left transition-colors cursor-pointer",
                        selected
                          ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                          : "hover:border-primary"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium">{item.title}</span>
                        {selected && (
                          <span className="text-[11px] font-medium text-primary">
                            Đang dùng
                          </span>
                        )}
                      </div>
                      {item.preview}
                    </button>
                  );
                })}
              </div>
              <div>
                <Button type="button" onClick={() => applyAdminTheme(activeTheme)}>
                  <Save className="mr-2 size-4" />
                  Lưu giao diện
                </Button>
              </div>
            </div>
          )}

          {section === "notifications" && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-medium">Notifications</h3>
                <p className="text-muted-foreground text-sm">
                  Chọn các loại cảnh báo hiển thị trên Dashboard & Sidebar.
                </p>
              </div>
              <Separator />
              <div className="space-y-4 max-w-lg">
                <div className="flex items-center justify-between rounded-lg border p-4">
                  <div>
                    <div className="text-sm font-medium">Đơn hàng mới</div>
                    <div className="text-muted-foreground text-xs">
                      Hiển thị badge số đơn chờ xác nhận trên sidebar.
                    </div>
                  </div>
                  <Switch
                    checked={notifOrders}
                    onCheckedChange={setNotifOrders}
                  />
                </div>
                <div className="flex items-center justify-between rounded-lg border p-4">
                  <div>
                    <div className="text-sm font-medium">Đánh giá chờ duyệt</div>
                    <div className="text-muted-foreground text-xs">
                      Hiển thị badge số đánh giá cần kiểm duyệt.
                    </div>
                  </div>
                  <Switch
                    checked={notifReviews}
                    onCheckedChange={setNotifReviews}
                  />
                </div>
                <div className="flex items-center justify-between rounded-lg border p-4">
                  <div>
                    <div className="text-sm font-medium">Cảnh báo tồn kho thấp</div>
                    <div className="text-muted-foreground text-xs">
                      Cảnh báo sản phẩm sắp hết hàng trên Overview.
                    </div>
                  </div>
                  <Switch
                    checked={notifLowStock}
                    onCheckedChange={setNotifLowStock}
                  />
                </div>
                <Button type="button" onClick={handleSaveNotifications}>
                  <Save className="mr-2 size-4" />
                  Lưu cài đặt thông báo
                </Button>
              </div>
            </div>
          )}

          {section === "site" && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-medium">Site Config (CMS)</h3>
                <p className="text-muted-foreground text-sm">
                  Chỉnh sửa PromoBar, Join Republic, thông tin công ty và
                  footer trên ROG Storefront.
                </p>
              </div>
              <Separator />
              {loading ? (
                <div className="py-8">
                  <Loader2 className="size-5 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <div className="space-y-6">
                  <form onSubmit={handleAddSiteKey} className="rounded-lg border p-4 bg-muted/20 space-y-3">
                    <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Thêm khóa cấu hình mới
                    </div>
                    <div className="grid gap-2 sm:grid-cols-3">
                      <Input
                        placeholder="Tên khóa (VD: PromoBarText)"
                        value={newKeyName}
                        onChange={(e) => setNewKeyName(e.target.value)}
                        required
                      />
                      <Input
                        placeholder="Giá trị"
                        value={newKeyValue}
                        onChange={(e) => setNewKeyValue(e.target.value)}
                      />
                      <Button type="submit" variant="outline" disabled={addingKey}>
                        {addingKey ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Plus className="mr-2 size-4" />}
                        Thêm & Lưu khóa
                      </Button>
                    </div>
                  </form>

                  <form onSubmit={handleSaveSettings} className="space-y-4">
                    <div className="flex justify-end">
                      <Button type="submit" disabled={saving}>
                        {saving ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Save className="mr-2 size-4" />}
                        Lưu cấu hình website
                      </Button>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                    {settings.map((s) =>
                      s.key.endsWith("Image") ? (
                        <div key={s.key} className="sm:col-span-2">
                          <ImageUploadField
                            label={s.key}
                            value={values[s.key] ?? ""}
                            onChange={(url) =>
                              setValues((prev) => ({ ...prev, [s.key]: url }))
                            }
                          />
                        </div>
                      ) : s.key.endsWith("Html") || s.key.endsWith("Json") ? (
                        <div key={s.key} className="space-y-1.5 sm:col-span-2">
                          <Label
                            htmlFor={`set-${s.key}`}
                            className="font-mono text-xs"
                          >
                            {s.key}
                          </Label>
                          <Textarea
                            id={`set-${s.key}`}
                            value={values[s.key] ?? ""}
                            onChange={(e) =>
                              setValues((prev) => ({
                                ...prev,
                                [s.key]: e.target.value,
                              }))
                            }
                            className="font-mono text-xs min-h-24"
                          />
                        </div>
                      ) : (
                        <div key={s.key} className="space-y-1.5">
                          <Label
                            htmlFor={`set-${s.key}`}
                            className="font-mono text-xs"
                          >
                            {s.key}
                          </Label>
                          <Input
                            id={`set-${s.key}`}
                            value={values[s.key] ?? ""}
                            onChange={(e) =>
                              setValues((prev) => ({
                                ...prev,
                                [s.key]: e.target.value,
                              }))
                            }
                          />
                        </div>
                      )
                    )}
                  </div>
                  <div className="sticky bottom-4 z-20 flex justify-end rounded-lg border border-primary/25 bg-background p-3 shadow-lg">
                    <Button type="submit" disabled={saving}>
                      {saving ? (
                        <Loader2 className="mr-2 size-4 animate-spin" />
                      ) : (
                        <Save className="mr-2 size-4" />
                      )}
                      Lưu cấu hình website
                    </Button>
                  </div>
                </form>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
