"use client";

import * as React from "react";
import { RotateCcw, Sun, Moon, Monitor, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

export type ThemeMode = "system" | "light" | "dark";
export type SidebarVariant = "inset" | "sidebar" | "floating";
export type LayoutDir = "ltr" | "rtl";

interface ConfigDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  theme: ThemeMode;
  onThemeChange: (t: ThemeMode) => void;
  variant: SidebarVariant;
  onVariantChange: (v: SidebarVariant) => void;
  dir: LayoutDir;
  onDirChange: (d: LayoutDir) => void;
  onReset: () => void;
}

export function ConfigDrawer({
  open,
  onOpenChange,
  theme,
  onThemeChange,
  variant,
  onVariantChange,
  dir,
  onDirChange,
  onReset,
}: ConfigDrawerProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
        onClick={() => onOpenChange(false)}
      />
      <div className="bg-background text-foreground relative z-50 flex h-full min-h-0 w-80 max-w-[90vw] flex-col overflow-hidden border-l shadow-2xl">
        <div className="flex shrink-0 items-center justify-between border-b px-5 py-4">
          <div>
            <h2 className="text-base font-semibold">Theme Settings</h2>
            <p className="text-muted-foreground text-xs">
              Tùy chỉnh giao diện & bố cục (shadcn-admin)
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted"
            aria-label="Đóng"
          >
            <X className="size-4" />
          </button>
        </div>

        <div
          data-lenis-prevent
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 space-y-6 [scrollbar-width:thin]"
          style={{ WebkitOverflowScrolling: "touch" }}
        >
          {/* Theme Mode */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Theme
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "system", label: "System", icon: Monitor },
                  { id: "light", label: "Light", icon: Sun },
                  { id: "dark", label: "Dark", icon: Moon },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = theme === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onThemeChange(item.id)}
                    className={cn(
                      "flex flex-col items-center gap-1.5 rounded-lg border p-2.5 text-xs font-medium transition-all",
                      active
                        ? "border-primary bg-primary/5 text-primary ring-1 ring-primary"
                        : "hover:bg-muted"
                    )}
                  >
                    <Icon className="size-4" />
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <Separator />

          {/* Sidebar Variant */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Sidebar Variant
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "inset", label: "Inset" },
                  { id: "floating", label: "Floating" },
                  { id: "sidebar", label: "Sidebar" },
                ] as const
              ).map((v) => {
                const active = variant === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onVariantChange(v.id)}
                    className={cn(
                      "rounded-lg border px-2 py-2.5 text-xs font-medium transition-all",
                      active
                        ? "border-primary bg-primary/5 text-primary ring-1 ring-primary"
                        : "hover:bg-muted"
                    )}
                  >
                    {v.label}
                  </button>
                );
              })}
            </div>
          </div>

          <Separator />

          {/* Direction */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Direction
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: "ltr", label: "Left to Right (LTR)" },
                  { id: "rtl", label: "Right to Left (RTL)" },
                ] as const
              ).map((d) => {
                const active = dir === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onDirChange(d.id)}
                    className={cn(
                      "rounded-lg border px-2 py-2 text-xs font-medium transition-all",
                      active
                        ? "border-primary bg-primary/5 text-primary ring-1 ring-primary"
                        : "hover:bg-muted"
                    )}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="shrink-0 border-t p-4">
          <Button variant="destructive" className="w-full" onClick={onReset}>
            <RotateCcw className="mr-2 size-4" />
            Reset Default
          </Button>
        </div>
      </div>
    </div>
  );
}
