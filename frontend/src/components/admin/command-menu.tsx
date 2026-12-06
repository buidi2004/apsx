"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Search, Moon, Sun, ArrowRight } from "lucide-react";
import { ADMIN_NAV_GROUPS } from "./admin-nav";
import { cn } from "@/lib/utils";

interface CommandMenuProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isAdmin: boolean;
  onToggleTheme: () => void;
  isDark: boolean;
}

export function CommandMenu({
  open,
  onOpenChange,
  isAdmin,
  onToggleTheme,
  isDark,
}: CommandMenuProps) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
      if (e.key === "Escape" && open) {
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  React.useEffect(() => {
    if (open) {
      setQuery("");
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  if (!open) return null;

  const q = query.trim().toLowerCase();

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh]">
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
        onClick={() => onOpenChange(false)}
      />
      <div className="bg-popover text-popover-foreground relative z-50 w-full max-w-lg overflow-hidden rounded-xl border shadow-2xl mx-4">
        <div className="flex items-center border-b px-3">
          <Search className="mr-2 size-4 shrink-0 opacity-50" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm trang hoặc thao tác nhanh..."
            className="placeholder:text-muted-foreground flex h-11 w-full bg-transparent py-3 text-sm outline-none"
          />
          <kbd className="bg-muted text-muted-foreground pointer-events-none hidden h-5 items-center gap-1 rounded border px-1.5 font-mono text-[10px] font-medium sm:inline-flex">
            ESC
          </kbd>
        </div>
        <div className="max-h-80 overflow-y-auto p-2 space-y-3">
          {ADMIN_NAV_GROUPS.map((group) => {
            const items = group.items.filter(
              (item) =>
                (!item.adminOnly || isAdmin) &&
                (item.title.toLowerCase().includes(q) ||
                  item.href.toLowerCase().includes(q))
            );
            if (items.length === 0) return null;
            return (
              <div key={group.label}>
                <div className="text-muted-foreground px-2 py-1 text-xs font-medium">
                  {group.label}
                </div>
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.href}
                        type="button"
                        onClick={() => {
                          router.push(item.href);
                          onOpenChange(false);
                        }}
                        className={cn(
                          "hover:bg-accent hover:text-accent-foreground flex w-full items-center justify-between rounded-md px-2 py-2 text-sm transition-colors"
                        )}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="size-4 text-muted-foreground" />
                          <span>{item.title}</span>
                        </span>
                        <ArrowRight className="size-3.5 text-muted-foreground opacity-60" />
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
          <div>
            <div className="text-muted-foreground px-2 py-1 text-xs font-medium">
              Giao diện
            </div>
            <button
              type="button"
              onClick={() => {
                onToggleTheme();
                onOpenChange(false);
              }}
              className="hover:bg-accent hover:text-accent-foreground flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-sm transition-colors"
            >
              {isDark ? (
                <Sun className="size-4 text-muted-foreground" />
              ) : (
                <Moon className="size-4 text-muted-foreground" />
              )}
              <span>{isDark ? "Chuyển sang Light Mode" : "Chuyển sang Dark Mode"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
