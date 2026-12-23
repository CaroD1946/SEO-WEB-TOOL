import { FlaskConical } from "lucide-react";

export function DemoBanner({ message }: { message: string }) {
  return (
    <div className="no-print flex flex-wrap items-center gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50/80 px-4 py-2.5 text-xs text-indigo-900 dark:border-indigo-900/70 dark:bg-indigo-950/40 dark:text-indigo-200">
      <span className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-2 py-0.5 text-[11px] font-bold tracking-wide text-white">
        <FlaskConical className="h-3.5 w-3.5" />
        DEMO MODE – MOCK DATA
      </span>
      <span className="leading-relaxed">{message}</span>
    </div>
  );
}
