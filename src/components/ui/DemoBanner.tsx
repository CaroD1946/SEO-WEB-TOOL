import { FlaskConical, Radio } from "lucide-react";
import { useDemo } from "@/context/DemoContext";

export function DemoBanner({
  message,
  liveMessage,
}: {
  message: string;
  liveMessage?: string;
}) {
  const { isLiveMode, setAuthModalOpen } = useDemo();

  if (isLiveMode) {
    return (
      <div className="no-print flex flex-wrap items-center gap-2.5 rounded-md border border-emerald-200/80 bg-emerald-50/60 px-3.5 py-2 text-xs text-emerald-950 dark:border-emerald-900/70 dark:bg-emerald-950/30 dark:text-emerald-200">
        <span className="inline-flex items-center gap-1.5 rounded border border-emerald-300 bg-white px-2 py-0.5 text-[11px] font-semibold tracking-wide text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
          <Radio className="h-3 w-3" />
          LIVE API MODE
        </span>
        <span className="leading-relaxed text-slate-600 dark:text-slate-300">
          {liveMessage ||
            "Đang kết nối dữ liệu thật từ Laravel Backend, PostgreSQL, Redis Queue và các dịch vụ tích hợp."}
        </span>
      </div>
    );
  }

  return (
    <div className="no-print flex flex-wrap items-center justify-between gap-2.5 rounded-md border border-indigo-200/80 bg-indigo-50/60 px-3.5 py-2 text-xs text-indigo-950 dark:border-indigo-900/70 dark:bg-indigo-950/30 dark:text-indigo-200">
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="inline-flex items-center gap-1.5 rounded border border-indigo-300 bg-white px-2 py-0.5 text-[11px] font-semibold tracking-wide text-indigo-700 dark:border-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
          <FlaskConical className="h-3 w-3" />
          DEMO MODE – MOCK DATA
        </span>
        <span className="leading-relaxed text-slate-600 dark:text-slate-300">
          {message}
        </span>
      </div>
      <button
        type="button"
        onClick={() => setAuthModalOpen(true)}
        className="text-[11px] font-semibold text-indigo-700 hover:underline dark:text-indigo-300"
      >
        Kết nối Live API →
      </button>
    </div>
  );
}
