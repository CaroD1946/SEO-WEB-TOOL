import { CheckCircle2, Info, AlertTriangle, XCircle, X } from "lucide-react";
import { useDemo } from "@/context/DemoContext";
import { cn } from "@/utils/cn";

export function ToastContainer() {
  const { toasts, dismissToast } = useDemo();
  if (toasts.length === 0) return null;

  return (
    <div className="no-print fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2">
      {toasts.map((toast) => {
        const Icon =
          toast.variant === "success"
            ? CheckCircle2
            : toast.variant === "warning"
              ? AlertTriangle
              : toast.variant === "error"
                ? XCircle
                : Info;
        const accent =
          toast.variant === "success"
            ? "border-emerald-300 bg-white dark:border-emerald-800 dark:bg-slate-900 text-emerald-600"
            : toast.variant === "warning"
              ? "border-amber-300 bg-white dark:border-amber-800 dark:bg-slate-900 text-amber-600"
              : toast.variant === "error"
                ? "border-rose-300 bg-white dark:border-rose-800 dark:bg-slate-900 text-rose-600"
                : "border-indigo-300 bg-white dark:border-indigo-800 dark:bg-slate-900 text-indigo-600";

        return (
          <div
            key={toast.id}
            className={cn(
              "flex items-start gap-3 rounded-md border p-3 shadow-md",
              accent
            )}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {toast.title}
              </p>
              {toast.description && (
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
              aria-label="Đóng thông báo"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
