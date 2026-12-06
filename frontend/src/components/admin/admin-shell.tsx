"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  AdminApi,
  clearAdminAuth,
  getAdminToken,
  getAdminUser,
  type AdminAuthUser,
  type DashboardStatsDto,
} from "@/lib/admin-api";
import { AdminSidebar } from "./admin-sidebar";
import { AdminHeader } from "./admin-header";
import { CommandMenu } from "./command-menu";
import {
  ConfigDrawer,
  type LayoutDir,
  type SidebarVariant,
  type ThemeMode,
} from "./config-drawer";
import { cn } from "@/lib/utils";

const THEME_STORAGE_KEY = "rog_admin_theme";
const VARIANT_STORAGE_KEY = "rog_admin_sidebar_variant";
const DIR_STORAGE_KEY = "rog_admin_dir";

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isLoginPage = pathname === "/admin/login";

  const [ready, setReady] = React.useState(false);
  const [user, setUser] = React.useState<AdminAuthUser | null>(null);
  const [stats, setStats] = React.useState<DashboardStatsDto | null>(null);
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [commandOpen, setCommandOpen] = React.useState(false);
  const [configOpen, setConfigOpen] = React.useState(false);

  const [theme, setTheme] = React.useState<ThemeMode>("system");
  const [isDark, setIsDark] = React.useState(false);
  const [variant, setVariant] = React.useState<SidebarVariant>("inset");
  const [dir, setDir] = React.useState<LayoutDir>("ltr");

  const applyTheme = React.useCallback((mode: ThemeMode) => {
    const dark =
      mode === "dark" ||
      (mode === "system" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    setIsDark(dark);
    document.documentElement.classList.toggle("dark", dark);
  }, []);

  React.useEffect(() => {
    const savedTheme = (localStorage.getItem(THEME_STORAGE_KEY) as ThemeMode) || "system";
    const savedVariant =
      (localStorage.getItem(VARIANT_STORAGE_KEY) as SidebarVariant) || "inset";
    const savedDir = (localStorage.getItem(DIR_STORAGE_KEY) as LayoutDir) || "ltr";
    setTheme(savedTheme);
    setVariant(savedVariant);
    setDir(savedDir);
    applyTheme(savedTheme);
  }, [applyTheme]);

  const handleThemeChange = React.useCallback(
    (next: ThemeMode) => {
      setTheme(next);
      localStorage.setItem(THEME_STORAGE_KEY, next);
      applyTheme(next);
    },
    [applyTheme]
  );

  const toggleTheme = React.useCallback(() => {
    handleThemeChange(isDark ? "light" : "dark");
  }, [handleThemeChange, isDark]);

  const handleVariantChange = React.useCallback((v: SidebarVariant) => {
    setVariant(v);
    localStorage.setItem(VARIANT_STORAGE_KEY, v);
  }, []);

  const handleDirChange = React.useCallback((d: LayoutDir) => {
    setDir(d);
    localStorage.setItem(DIR_STORAGE_KEY, d);
  }, []);

  const handleResetConfig = React.useCallback(() => {
    handleThemeChange("system");
    handleVariantChange("inset");
    handleDirChange("ltr");
  }, [handleThemeChange, handleVariantChange, handleDirChange]);

  React.useEffect(() => {
    if (isLoginPage) {
      setReady(true);
      return;
    }

    const token = getAdminToken();
    if (!token) {
      router.replace("/vn/account/login?redirect=/admin");
      return;
    }

    setUser(getAdminUser());
    setReady(true);

    AdminApi.dashboard
      .getStats()
      .then((data) => setStats(data))
      .catch(() => {});
  }, [isLoginPage, router]);

  const handleLogout = React.useCallback(() => {
    clearAdminAuth();
    router.replace("/vn/account/login");
  }, [router]);

  if (isLoginPage) {
    return (
      <div className="shadcn-admin-theme min-h-screen bg-background text-foreground">
        {children}
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="shadcn-admin-theme flex min-h-screen items-center justify-center bg-background text-muted-foreground text-sm">
        Đang tải không gian quản trị...
      </div>
    );
  }

  return (
    <div
      dir={dir}
      className={cn(
        "shadcn-admin-theme flex min-h-screen text-foreground",
        variant === "inset" ? "bg-sidebar" : "bg-background"
      )}
    >
      <AdminSidebar
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        variant={variant}
        user={user}
        stats={stats}
        onLogout={handleLogout}
      />

      <div
        className={cn(
          "flex min-w-0 flex-1 flex-col bg-background",
          variant === "inset" &&
            "md:m-2 md:ml-0 md:rounded-xl md:border md:shadow-sm"
        )}
      >
        <AdminHeader
          onToggleSidebar={() => {
            if (window.innerWidth < 768) {
              setMobileOpen((v) => !v);
            } else {
              setCollapsed((v) => !v);
            }
          }}
          onOpenCommand={() => setCommandOpen(true)}
          onOpenConfig={() => setConfigOpen(true)}
          isDark={isDark}
          onToggleTheme={toggleTheme}
          user={user}
          onLogout={handleLogout}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>

      <CommandMenu
        open={commandOpen}
        onOpenChange={setCommandOpen}
        isAdmin={user?.role === "Admin"}
        onToggleTheme={toggleTheme}
        isDark={isDark}
      />

      <ConfigDrawer
        open={configOpen}
        onOpenChange={setConfigOpen}
        theme={theme}
        onThemeChange={handleThemeChange}
        variant={variant}
        onVariantChange={handleVariantChange}
        dir={dir}
        onDirChange={handleDirChange}
        onReset={handleResetConfig}
      />
    </div>
  );
}
