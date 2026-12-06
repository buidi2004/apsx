"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ShieldCheck,
  LogOut,
  ChevronsUpDown,
  ChevronRight,
  ExternalLink,
  X,
  Check,
  Settings,
  BadgeCheck,
} from "lucide-react";
import { ADMIN_NAV_GROUPS, ADMIN_TEAMS } from "./admin-nav";
import type { SidebarVariant } from "./config-drawer";
import type { AdminAuthUser, DashboardStatsDto } from "@/lib/admin-api";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

interface AdminSidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  variant: SidebarVariant;
  user: AdminAuthUser | null;
  stats: DashboardStatsDto | null;
  onLogout: () => void;
}

export function AdminSidebar({
  collapsed,
  mobileOpen,
  onCloseMobile,
  variant,
  user,
  stats,
  onLogout,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const isAdmin = user?.role === "Admin";
  const [teamIdx, setTeamIdx] = React.useState(0);
  const [teamMenuOpen, setTeamMenuOpen] = React.useState(false);
  const [userMenuOpen, setUserMenuOpen] = React.useState(false);
  const [openGroups, setOpenGroups] = React.useState<Record<string, boolean>>({});

  const activeTeam = ADMIN_TEAMS[teamIdx] ?? ADMIN_TEAMS[0];

  const toggleSub = (key: string, el?: HTMLElement | null) => {
    setOpenGroups((prev) => {
      const nextOpen = !(prev[key] ?? false);
      if (nextOpen && el) {
        requestAnimationFrame(() => {
          el.scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
      }
      return { ...prev, [key]: nextOpen };
    });
  };

  const sidebarContent = (isMobile: boolean) => {
    const isCollapsed = !isMobile && collapsed;
    return (
      <div
        className={cn(
          "bg-sidebar text-sidebar-foreground flex h-full min-h-0 flex-col",
          variant === "sidebar" && "border-r border-sidebar-border",
          variant === "floating" &&
            "rounded-xl border border-sidebar-border shadow-md"
        )}
      >
        {/* Team Switcher */}
        <div className="relative flex h-14 shrink-0 items-center justify-between px-3">
          <button
            type="button"
            onClick={() => !isCollapsed && setTeamMenuOpen((v) => !v)}
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-1.5 py-1.5 hover:bg-sidebar-accent transition-colors w-full text-left",
              isCollapsed && "justify-center px-0"
            )}
          >
            <div className="bg-sidebar-primary text-sidebar-primary-foreground flex size-8 shrink-0 items-center justify-center rounded-lg">
              <ShieldCheck className="size-4" />
            </div>
            {!isCollapsed && (
              <>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">{activeTeam.name}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {activeTeam.plan}
                  </span>
                </div>
                <ChevronsUpDown className="size-4 text-muted-foreground shrink-0" />
              </>
            )}
          </button>

          {teamMenuOpen && !isCollapsed && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setTeamMenuOpen(false)}
              />
              <div className="bg-popover text-popover-foreground absolute top-14 left-3 right-3 z-50 rounded-lg border p-1 shadow-lg">
                <div className="px-2 py-1 text-xs font-medium text-muted-foreground">
                  Workspaces
                </div>
                {ADMIN_TEAMS.map((t, idx) => (
                  <button
                    key={t.name}
                    type="button"
                    onClick={() => {
                      setTeamIdx(idx);
                      setTeamMenuOpen(false);
                    }}
                    className="hover:bg-accent flex w-full items-center justify-between rounded-md px-2 py-1.5 text-sm"
                  >
                    <span className="flex items-center gap-2">
                      <Check
                        className={cn(
                          "size-3.5",
                          idx === teamIdx ? "opacity-100" : "opacity-0"
                        )}
                      />
                      <span>{t.name}</span>
                    </span>
                    <kbd className="text-muted-foreground text-[10px] font-mono">
                      {t.shortcut}
                    </kbd>
                  </button>
                ))}
              </div>
            </>
          )}

          {isMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="ml-2 rounded-md p-1.5 text-muted-foreground hover:bg-sidebar-accent"
              aria-label="Đóng menu"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        {/* Navigation Groups */}
        <div
          data-lenis-prevent
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-2 pb-4 space-y-4 [scrollbar-width:thin]"
          style={{ WebkitOverflowScrolling: "touch" }}
        >
          {ADMIN_NAV_GROUPS.map((group) => {
            const visibleItems = group.items.filter(
              (item) => !item.adminOnly || isAdmin
            );
            if (visibleItems.length === 0) return null;
            return (
              <div key={group.label} className="space-y-1">
                {!isCollapsed && (
                  <div className="px-2.5 pb-1 text-xs font-medium text-muted-foreground/80">
                    {group.label}
                  </div>
                )}
                <nav className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    const active =
                      item.href === "/admin"
                        ? pathname === "/admin"
                        : pathname.startsWith(item.href);
                    const badgeCount =
                      item.badgeKey && stats ? stats[item.badgeKey] : 0;

                    if (item.items && !isCollapsed) {
                      const isOpen = openGroups[item.title] ?? active;
                      return (
                        <div key={item.title} className="space-y-0.5">
                          <button
                            type="button"
                            onClick={(e) => toggleSub(item.title, e.currentTarget.parentElement)}
                            className={cn(
                              "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors",
                              active
                                ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                                : "text-sidebar-foreground/80 hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground"
                            )}
                          >
                            <Icon className="size-4 shrink-0" />
                            <span className="flex-1 text-left truncate">
                              {item.title}
                            </span>
                            <ChevronRight
                              className={cn(
                                "size-3.5 transition-transform",
                                isOpen && "rotate-90"
                              )}
                            />
                          </button>
                          {isOpen && (
                            <div className="ml-5 border-l border-sidebar-border pl-2.5 space-y-0.5">
                              {item.items.map((sub) => (
                                <Link
                                  key={sub.href}
                                  href={sub.href}
                                  onClick={isMobile ? onCloseMobile : undefined}
                                  className={cn(
                                    "block rounded-md px-2 py-1.5 text-xs leading-snug transition-colors whitespace-normal",
                                    pathname === sub.href
                                      ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                                      : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60"
                                  )}
                                >
                                  {sub.title}
                                </Link>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    }

                    return (
                      <Link
                        key={item.href}
                        href={item.items ? item.items[0].href : item.href}
                        onClick={isMobile ? onCloseMobile : undefined}
                        title={isCollapsed ? item.title : undefined}
                        className={cn(
                          "group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors",
                          active
                            ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                            : "text-sidebar-foreground/80 hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground",
                          isCollapsed && "justify-center px-2"
                        )}
                      >
                        <Icon className="size-4 shrink-0" />
                        {!isCollapsed && (
                          <>
                            <span className="flex-1 truncate">{item.title}</span>
                            {badgeCount > 0 && (
                              <span className="bg-primary text-primary-foreground ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-medium">
                                {badgeCount}
                              </span>
                            )}
                          </>
                        )}
                      </Link>
                    );
                  })}
                </nav>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="shrink-0 border-t border-sidebar-border p-2 space-y-1.5">
          <Link
            href="/"
            target="_blank"
            title="Mở Storefront ROG"
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors",
              isCollapsed && "justify-center px-2"
            )}
          >
            <ExternalLink className="size-3.5 shrink-0" />
            {!isCollapsed && <span>Mở Storefront ROG</span>}
          </Link>

          <div className="relative">
            <button
              type="button"
              onClick={() => setUserMenuOpen((v) => !v)}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-lg p-2 hover:bg-sidebar-accent transition-colors text-left",
                isCollapsed && "justify-center p-1.5"
              )}
            >
              <Avatar className="size-8 shrink-0 rounded-lg">
                <AvatarFallback className="bg-primary text-primary-foreground text-xs rounded-lg">
                  {(user?.fullName || user?.username || "AD")
                    .slice(0, 2)
                    .toUpperCase()}
                </AvatarFallback>
              </Avatar>
              {!isCollapsed && (
                <>
                  <div className="grid flex-1 text-left text-xs leading-tight">
                    <span className="truncate font-semibold">
                      {user?.fullName || user?.username || "Admin"}
                    </span>
                    <span className="truncate text-muted-foreground">
                      @{user?.username || "admin"} · {user?.role || "Admin"}
                    </span>
                  </div>
                  <ChevronsUpDown className="size-4 text-muted-foreground shrink-0" />
                </>
              )}
            </button>

            {userMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setUserMenuOpen(false)}
                />
                <div className="bg-popover text-popover-foreground absolute bottom-full left-0 right-0 z-50 mb-2 min-w-52 rounded-lg border p-1 shadow-lg">
                  <div className="flex items-center gap-2 px-2 py-1.5 border-b mb-1">
                    <Avatar className="size-7 rounded-lg">
                      <AvatarFallback className="bg-primary/10 text-primary text-xs rounded-lg">
                        {(user?.fullName || user?.username || "AD")
                          .slice(0, 2)
                          .toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="grid text-xs leading-tight">
                      <span className="font-semibold truncate">
                        {user?.fullName || user?.username}
                      </span>
                      <span className="text-muted-foreground truncate">
                        {user?.role}
                      </span>
                    </div>
                  </div>
                  <Link
                    href="/admin/settings"
                    onClick={() => {
                      setUserMenuOpen(false);
                      if (isMobile) onCloseMobile();
                    }}
                    className="hover:bg-accent flex items-center gap-2 rounded-md px-2 py-1.5 text-xs"
                  >
                    <BadgeCheck className="size-3.5 text-muted-foreground" />
                    Account
                  </Link>
                  <Link
                    href="/admin/settings"
                    onClick={() => {
                      setUserMenuOpen(false);
                      if (isMobile) onCloseMobile();
                    }}
                    className="hover:bg-accent flex items-center gap-2 rounded-md px-2 py-1.5 text-xs"
                  >
                    <Settings className="size-3.5 text-muted-foreground" />
                    Settings
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      onLogout();
                    }}
                    className="hover:bg-destructive/10 text-destructive flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-xs mt-0.5"
                  >
                    <LogOut className="size-3.5" />
                    Log out
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      <aside
        className={cn(
          "hidden md:block shrink-0 transition-[width] duration-200 ease-in-out",
          collapsed ? "w-16" : "w-64",
          variant === "floating" && "p-2 pr-0"
        )}
      >
        <div
          className={cn(
            "sticky",
            variant === "floating"
              ? "top-2 h-[calc(100vh-1rem)] max-h-[calc(100vh-1rem)]"
              : "top-0 h-screen max-h-screen"
          )}
        >
          {sidebarContent(false)}
        </div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <aside className="relative z-50 w-64 max-w-[80vw] h-full">
            {sidebarContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
