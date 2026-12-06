"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface BarItem {
  label: string;
  value: number;
  subLabel?: string;
}

export function VerticalBarChart({
  data,
  formatValue = (v) => String(v),
  height = 260,
  emptyText = "Chưa có dữ liệu.",
}: {
  data: BarItem[];
  formatValue?: (v: number) => string;
  height?: number;
  emptyText?: string;
}) {
  const [hoverIdx, setHoverIdx] = React.useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div
        className="text-muted-foreground flex items-center justify-center text-sm"
        style={{ height }}
      >
        {emptyText}
      </div>
    );
  }

  const max = Math.max(...data.map((d) => d.value), 1);
  const ticks = [1, 0.75, 0.5, 0.25, 0];

  return (
    <div className="w-full select-none" style={{ height }}>
      <div className="flex h-full gap-3">
        {/* Y-axis labels */}
        <div className="flex flex-col justify-between pb-6 text-right text-[11px] text-muted-foreground shrink-0 w-16">
          {ticks.map((t) => (
            <span key={t}>{formatValue(Math.round(max * t))}</span>
          ))}
        </div>

        {/* Bars + Grid */}
        <div className="relative flex-1 flex items-end gap-1.5 pb-6 border-b border-l border-border/60 pl-2">
          {/* Horizontal grid lines */}
          {ticks.slice(0, 4).map((t) => (
            <div
              key={t}
              className="pointer-events-none absolute right-0 left-2 border-t border-dashed border-border/50"
              style={{ bottom: `calc(24px + ${t * 100}% * 0.88)` }}
            />
          ))}

          {data.map((item, idx) => {
            const pct = Math.max((item.value / max) * 100, item.value > 0 ? 4 : 1);
            const isHovered = hoverIdx === idx;
            return (
              <div
                key={`${item.label}-${idx}`}
                onMouseEnter={() => setHoverIdx(idx)}
                onMouseLeave={() => setHoverIdx(null)}
                className="relative flex flex-1 flex-col items-center justify-end h-full"
              >
                {isHovered && (
                  <div className="bg-popover text-popover-foreground pointer-events-none absolute -top-2 z-20 whitespace-nowrap rounded-md border px-2.5 py-1.5 text-xs shadow-lg">
                    <div className="font-semibold">{item.label}</div>
                    <div>{formatValue(item.value)}</div>
                    {item.subLabel && (
                      <div className="text-muted-foreground">{item.subLabel}</div>
                    )}
                  </div>
                )}
                <div
                  className={cn(
                    "w-full max-w-10 rounded-t-md transition-all duration-150",
                    isHovered ? "bg-primary" : "bg-primary/80"
                  )}
                  style={{ height: `${Math.min(pct * 0.88, 92)}%` }}
                />
                <span className="text-muted-foreground absolute -bottom-5 text-[10px] truncate max-w-full">
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export interface GroupedBarItem {
  label: string;
  primary: number;
  secondary: number;
}

export function GroupedBarChart({
  data,
  primaryLabel,
  secondaryLabel,
  height = 240,
}: {
  data: GroupedBarItem[];
  primaryLabel: string;
  secondaryLabel: string;
  height?: number;
}) {
  if (data.length === 0) {
    return (
      <div
        className="text-muted-foreground flex items-center justify-center text-sm"
        style={{ height }}
      >
        Chưa có dữ liệu.
      </div>
    );
  }

  const max = Math.max(...data.flatMap((d) => [d.primary, d.secondary]), 1);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4 text-xs">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-xs bg-primary inline-block" />
          {primaryLabel}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-xs bg-emerald-500 inline-block" />
          {secondaryLabel}
        </span>
      </div>
      <div
        className="flex items-end gap-2 border-b border-border/60 pb-6 pt-4 relative"
        style={{ height }}
      >
        {data.map((d) => {
          const p1 = Math.max((d.primary / max) * 100, d.primary > 0 ? 6 : 2);
          const p2 = Math.max((d.secondary / max) * 100, d.secondary > 0 ? 6 : 2);
          return (
            <div
              key={d.label}
              className="group relative flex flex-1 items-end justify-center gap-1 h-full"
            >
              <div className="bg-popover text-popover-foreground pointer-events-none absolute -top-2 z-20 hidden whitespace-nowrap rounded-md border px-2 py-1 text-xs shadow-md group-hover:block">
                <div className="font-medium">{d.label}</div>
                <div>
                  {primaryLabel}: {d.primary}
                </div>
                <div>
                  {secondaryLabel}: {d.secondary}
                </div>
              </div>
              <div
                className="w-3 sm:w-4 rounded-t-sm bg-primary/85 transition-all"
                style={{ height: `${Math.min(p1 * 0.9, 95)}%` }}
              />
              <div
                className="w-3 sm:w-4 rounded-t-sm bg-emerald-500/85 transition-all"
                style={{ height: `${Math.min(p2 * 0.9, 95)}%` }}
              />
              <span className="text-muted-foreground absolute -bottom-5 text-[10px] truncate max-w-full">
                {d.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

export function DonutChart({
  data,
  centerLabel = "Tổng",
  size = 168,
}: {
  data: DonutSlice[];
  centerLabel?: string;
  size?: number;
}) {
  const [activeIdx, setActiveIdx] = React.useState<number | null>(null);
  const total = data.reduce((acc, s) => acc + s.value, 0);
  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulative = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div
        className="relative shrink-0 flex items-center justify-center"
        style={{ width: size, height: size }}
      >
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            className="text-muted/40"
          />
          {total > 0 &&
            data.map((slice, idx) => {
              if (slice.value <= 0) return null;
              const fraction = slice.value / total;
              const dash = fraction * circumference;
              const offset = -cumulative * circumference;
              cumulative += fraction;
              const isHovered = activeIdx === idx;

              return (
                <circle
                  key={slice.label}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="transparent"
                  stroke={slice.color}
                  strokeWidth={isHovered ? strokeWidth + 4 : strokeWidth}
                  strokeDasharray={`${dash} ${circumference}`}
                  strokeDashoffset={offset}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onMouseLeave={() => setActiveIdx(null)}
                  className="transition-all duration-150 cursor-pointer"
                />
              );
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
          <span className="text-xl font-bold leading-none">
            {activeIdx !== null && data[activeIdx]
              ? data[activeIdx].value
              : total}
          </span>
          <span className="text-muted-foreground text-[11px] mt-1 max-w-[84px] truncate">
            {activeIdx !== null && data[activeIdx]
              ? data[activeIdx].label
              : centerLabel}
          </span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2">
        {data.map((slice, idx) => {
          const pct = total > 0 ? Math.round((slice.value / total) * 100) : 0;
          return (
            <div
              key={slice.label}
              onMouseEnter={() => setActiveIdx(idx)}
              onMouseLeave={() => setActiveIdx(null)}
              className={cn(
                "flex items-center justify-between rounded-md px-2 py-1 text-xs transition-colors cursor-pointer",
                activeIdx === idx && "bg-muted"
              )}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className="size-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: slice.color }}
                />
                <span className="truncate font-medium">{slice.label}</span>
              </span>
              <span className="text-muted-foreground font-mono shrink-0 ml-2">
                {slice.value} ({pct}%)
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function HorizontalBarList({
  data,
  formatValue = (v) => String(v),
}: {
  data: { label: string; value: number; hint?: string }[];
  formatValue?: (v: number) => string;
}) {
  if (data.length === 0) {
    return (
      <p className="text-muted-foreground text-sm py-6 text-center">
        Chưa có dữ liệu.
      </p>
    );
  }
  const max = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className="space-y-3">
      {data.map((d) => {
        const pct = Math.max((d.value / max) * 100, d.value > 0 ? 4 : 0);
        return (
          <div key={d.label} className="space-y-1">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="truncate font-medium">{d.label}</span>
              <span className="font-mono text-muted-foreground shrink-0">
                {formatValue(d.value)}
                {d.hint ? ` · ${d.hint}` : ""}
              </span>
            </div>
            <div className="bg-muted h-2 w-full overflow-hidden rounded-full">
              <div
                className="bg-primary h-full rounded-full transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
