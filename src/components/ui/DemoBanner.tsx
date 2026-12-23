import { FlaskConical } from "lucide-react";

export function DemoBanner({ message }: { message: string }) {
  return (
    <div className="no-print flex flex-wrap items-center gap-2.5 rounded-md border border-indigo-200/80 bg-indigo-50/60 px-3.5 py-2 text-xs text-indigo-950 dark:border-indigo-900/70 dark:bg-indigo-950/30 dark:text-indigo-200">
      <span className="inline-flex items-center gap-1.5 rounded border border-indigo-300 bg-white px-2 py-0.5 text-[11px] font-semibold tracking-wide text-indigo-700 dark:border-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
        <FlaskConical className="h-3 w-3" />
        DEMO MODE – MOCK DATA
      </span>
      <span className="leading-relaxed text-slate-600 dark:text-slate-300">
        {message}
      </span>
    </div>
  );
}
