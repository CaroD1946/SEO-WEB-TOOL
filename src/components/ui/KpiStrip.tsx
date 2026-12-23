import React from "react";
import { cn } from "@/utils/cn";

export interface KpiStripItem {
  label: string;
  value: string | number;
  sub?: string;
  trend?: string;
  trendTone?: "positive" | "negative" | "neutral" | "warning";
  onClick?: () => void;
  icon?: React.ComponentType<{ className?: string }>;
}

export function KpiStrip({
  items,
  className,
}: {
  items: KpiStripItem[];
  className?: string;
}) {
  const colsClass =
    items.length === 5
      ? "sm:grid-cols-2 lg:grid-cols-5"
      : items.length === 6
        ? "sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
        : items.length === 3
          ? "sm:grid-cols-3"
          : "sm:grid-cols-2 lg:grid-cols-4";

  return (
    <div
      className={cn(
        "grid grid-cols-1 divide-y divide-slate-200 rounded-md border border-slate-200 bg-white sm:divide-x sm:divide-y-0 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900",
        colsClass,
        className
      )}
    >
      {items.map((item) => {
        const Icon = item.icon;
        const toneClass =
          item.trendTone === "positive"
            ? "text-emerald-600 dark:text-emerald-400"
            : item.trendTone === "negative"
              ? "text-rose-600 dark:text-rose-400"
              : item.trendTone === "warning"
                ? "text-amber-600 dark:text-amber-400"
                : "text-slate-500 dark:text-slate-400";

        return (
          <div
            key={item.label}
            onClick={item.onClick}
            className={cn(
              "px-4 py-3.5 transition-colors",
              item.onClick &&
                "cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium tracking-wide text-slate-500 uppercase dark:text-slate-400">
                {item.label}
              </span>
              {Icon && (
                <Icon className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500" />
              )}
            </div>
            <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-white">
              {item.value}
            </p>
            {(item.trend || item.sub) && (
              <div className="mt-1 flex items-center justify-between gap-2 text-[11px]">
                {item.trend && (
                  <span className={cn("font-medium", toneClass)}>
                    {item.trend}
                  </span>
                )}
                {item.sub && (
                  <span className="truncate text-slate-400 dark:text-slate-500">
                    {item.sub}
                  </span>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
