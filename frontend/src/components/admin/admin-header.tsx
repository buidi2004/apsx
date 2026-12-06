"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  PanelLeft,
  Search,
  Sun,
  Moon,
  LogOut,
  Settings,
  SlidersHorizontal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import type { AdminAuthUser } from "@/lib/admin-api";
import { cn } from "@/lib/utils";

interface AdminHeaderProps {
  onToggleSidebar: () => void;
  onOpenCommand: () => void;
  onOpenConfig: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  user: AdminAuthUser | null;
  onLogout: () => void;
}

const TOP_LINKS = [
  { label: "Overview", href: "/admin" },
  { label: "Customers", href: "/admin/customers" },
  { label: "Products", href: "/admin/products" },
  { label: "Settings", href: "/admin/settings" },
];

export function AdminHeader({
  onToggleSidebar,
  onOpenCommand,
  onOpenConfig,
  isDark,
  onToggleTheme,
  user,
  onLogout,
}: AdminHeaderProps) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = React.useState(false);

  return (
    <header className="bg-background/95 supports-[backdrop-filter]:bg-background/60 sticky top-0 z-30 flex h-14 items-center gap-3 border-b px-4 backdrop-blur sm:px-6 rounded-t-xl">
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={onToggleSidebar}
        aria-label="Thu gọn / mở rộng sidebar"
      >
        <PanelLeft className="size-4" />
      </Button>

      <Separator orientation="vertical" className="h-5" />

      <nav className="hidden lg:flex items-center gap-4 text-sm">
        {TOP_LINKS.map((link) => {
          const active =
            link.href === "/admin"
              ? pathname === "/admin"
              : pathname.startsWith(link.href);
          return (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "transition-colors hover:text-foreground",
                active
                  ? "text-foreground font-medium"
                  : "text-muted-foreground"
              )}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>

      <div className="ml-auto flex items-center gap-1.5">
        <button
          type="button"
          onClick={onOpenCommand}
          className="bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground inline-flex h-8 w-40 items-center justify-between rounded-md border px-2.5 text-xs transition-colors sm:w-56"
        >
          <span className="flex items-center gap-2">
            <Search className="size-3.5" />
            <span>Search</span>
          </span>
          <kbd className="bg-background text-muted-foreground pointer-events-none hidden h-5 items-center gap-0.5 rounded border px-1.5 font-mono text-[10px] font-medium sm:inline-flex">
            ⌘K
          </kbd>
        </button>

        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onToggleTheme}
          aria-label="Đổi giao diện Sáng / Tối"
        >
          {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </Button>

        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onOpenConfig}
          aria-label="Cài đặt giao diện"
          title="Theme Settings"
        >
          <SlidersHorizontal className="size-4" />
        </Button>

        <div className="relative ml-1">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="flex items-center gap-2 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Menu tài khoản"
          >
            <Avatar className="size-8 border">
              <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                {(user?.fullName || user?.username || "AD")
                  .slice(0, 2)
                  .toUpperCase()}
              </AvatarFallback>
            </Avatar>
          </button>

          {menuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setMenuOpen(false)}
              />
              <div className="bg-popover text-popover-foreground absolute right-0 z-50 mt-2 w-56 rounded-lg border p-1 shadow-lg">
                <div className="px-2.5 py-2 border-b mb-1">
                  <p className="text-sm font-medium leading-none">
                    {user?.fullName || user?.username}
                  </p>
                  <p className="text-muted-foreground mt-1 text-xs">
                    @{user?.username} · {user?.role}
                  </p>
                </div>
                <Link
                  href="/admin/settings"
                  onClick={() => setMenuOpen(false)}
                  className="hover:bg-accent flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm"
                >
                  <Settings className="size-4 text-muted-foreground" />
                  Settings
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onLogout();
                  }}
                  className="hover:bg-destructive/10 text-destructive flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-sm"
                >
                  <LogOut className="size-4" />
                  Log out
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
