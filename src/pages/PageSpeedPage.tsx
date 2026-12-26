import { useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import { Smartphone, Monitor, Play, Loader2, Zap, ChevronDown, ChevronUp } from "lucide-react";
import { useDemo } from "@/context/DemoContext";
import { api } from "@/services/api";
import { emptyPageSpeedDevice, mapPageSpeedReport } from "@/services/mappers";
import { pollAuditJob } from "@/hooks/useJobPolling";
import { Badge } from "@/components/ui/Badge";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { EChartBox } from "@/components/charts/EChartBox";
import { cn } from "@/utils/cn";

export function PageSpeedPage() {
  const {
    activeProject,
    pagespeedMap,
    refreshLiveProjectData,
    isLiveMode,
    addToast,
    theme,
  } = useDemo();
  const [device, setDevice] = useState<"mobile" | "desktop">("mobile");
  const [publicUrl, setPublicUrl] = useState("https://carodlibrary.id.vn");
  const [publicResults, setPublicResults] = useState<{
    mobile?: ReturnType<typeof emptyPageSpeedDevice>;
    desktop?: ReturnType<typeof emptyPageSpeedDevice>;
  }>({});
  const [running, setRunning] = useState(false);
  const [jobProgress, setJobProgress] = useState<number>(0);
  const [expandedOpp, setExpandedOpp] = useState<string | null>(null);

  const projectData = isLiveMode
    ? pagespeedMap[activeProject.id] || {
        projectId: activeProject.id,
        sampleUrl: `https://${activeProject.domain}/`,
        mobile: emptyPageSpeedDevice(),
        desktop: emptyPageSpeedDevice(),
      }
    : {
        projectId: "0",
        sampleUrl: publicUrl,
        mobile: publicResults.mobile || emptyPageSpeedDevice(),
        desktop: publicResults.desktop || emptyPageSpeedDevice(),
      };
  const report = projectData[device];
  const isDark = theme === "dark";

  const makeGauge = (label: string, value: number): EChartsOption => {
    const color = value >= 90 ? "#16a34a" : value >= 70 ? "#d97706" : "#dc2626";
    return {
      series: [
        {
          type: "gauge",
          startAngle: 90,
          endAngle: -270,
          min: 0,
          max: 100,
          radius: "88%",
          progress: { show: true, width: 10, roundCap: true, itemStyle: { color } },
          axisLine: {
            lineStyle: { width: 10, color: [[1, isDark ? "#1e293b" : "#e2e8f0"]] },
          },
          pointer: { show: false },
          axisTick: { show: false },
          splitLine: { show: false },
          axisLabel: { show: false },
          detail: {
            valueAnimation: true,
            offsetCenter: [0, "5%"],
            fontSize: 24,
            fontWeight: 600,
            color: isDark ? "#f8fafc" : "#0f172a",
            formatter: "{value}",
          },
          title: { show: false },
          data: [{ value, name: label }],
        },
      ],
    };
  };

  const historyOption: EChartsOption = useMemo(
    () => ({
      tooltip: { trigger: "axis" },
      legend: {
        top: 0,
        left: 0,
        textStyle: { color: isDark ? "#cbd5e1" : "#475569", fontSize: 11 },
      },
      grid: { left: 36, right: 16, top: 34, bottom: 26 },
      xAxis: {
        type: "category",
        data: report.history.map((h) => h.date),
        axisLabel: { color: isDark ? "#94a3b8" : "#64748b", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        min: 40,
        max: 100,
        splitLine: { lineStyle: { color: isDark ? "#1e293b" : "#f1f5f9" } },
      },
      series: [
        {
          name: "Performance",
          type: "line",
          smooth: true,
          itemStyle: { color: "#4f46e5" },
          data: report.history.map((h) => h.performance),
        },
        {
          name: "SEO",
          type: "line",
          smooth: true,
          itemStyle: { color: "#16a34a" },
          data: report.history.map((h) => h.seo),
        },
      ],
    }),
    [report.history, isDark]
  );

  const handleRunAnalysis = async () => {
    if (!isLiveMode) {
      const target = publicUrl.trim();
      if (!target) {
        addToast("Chưa nhập URL", "Vui lòng nhập URL cần đo PageSpeed.", "warning");
        return;
      }
      const normalized = /^https?:\/\//i.test(target) ? target : `https://${target}`;
      setRunning(true);
      try {
        const res = await api.publicTools.seoCheck({
          url: normalized,
          strategy: device,
          force_refresh: true,
        });
        const mapped = mapPageSpeedReport(res.lighthouse);
        setPublicResults((prev) => ({
          ...prev,
          [device]: mapped,
        }));
        addToast(
          "Hoàn tất Google PageSpeed thật",
          `${normalized} (${device}): Performance ${mapped.scorePerformance}/100, SEO ${mapped.scoreSeo}/100.`
        );
      } catch (err) {
        addToast(
          "Lỗi Google PageSpeed API",
          err instanceof Error ? err.message : "Không thể phân tích URL.",
          "error"
        );
      } finally {
        setRunning(false);
      }
      return;
    }

    if (activeProject.id === "0") {
      addToast("Chưa có Website", "Hãy tạo Website trước khi chạy PageSpeed.", "warning");
      return;
    }

    setRunning(true);
    setJobProgress(10);
    try {
      const dispatch = await api.pagespeed.analyze(activeProject.id, {
        strategy: device,
        force_refresh: true,
      });
      await pollAuditJob(dispatch.job_id, {
        onProgress: (job) => setJobProgress(job.progress_pct),
      });
      await refreshLiveProjectData(activeProject.id);
      addToast(
        "Hoàn tất phân tích Google PageSpeed",
        `Đã cập nhật chỉ số ${device} từ Google PSI API v5 cho ${activeProject.domain}.`
      );
    } catch (err) {
      addToast(
        "Lỗi PageSpeed API",
        err instanceof Error ? err.message : "Không thể chạy phân tích PageSpeed.",
        "error"
      );
    } finally {
      setRunning(false);
      setJobProgress(0);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            PageSpeed Analyzer
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            URL:{" "}
            <span className="font-mono font-medium text-indigo-600 dark:text-indigo-400">
              {projectData.sampleUrl}
            </span>{" "}
            • Cập nhật: {report.lastAnalyzed}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isLiveMode && (
            <input
              type="text"
              value={publicUrl}
              onChange={(e) => setPublicUrl(e.target.value)}
              placeholder="https://example.com"
              className="w-56 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900"
            />
          )}
          <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setDevice("mobile")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors",
                device === "mobile"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
              )}
            >
              <Smartphone className="h-3.5 w-3.5" /> Mobile
            </button>
            <button
              type="button"
              onClick={() => setDevice("desktop")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors",
                device === "desktop"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
              )}
            >
              <Monitor className="h-3.5 w-3.5" /> Desktop
            </button>
          </div>

          <button
            type="button"
            onClick={handleRunAnalysis}
            disabled={running}
            className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {running ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />{" "}
                {isLiveMode ? `Đang đo Google PSI (${jobProgress}%)...` : "Đang đo Google PSI..."}
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" /> Run Analysis
              </>
            )}
          </button>
        </div>
      </div>

      <DemoBanner
        message="Đo tốc độ tải trang và 5 chỉ số Core Web Vitals trực tiếp qua Google PageSpeed Insights API v5 (không cần đăng nhập)."
        liveMessage="Đang kết nối Google PageSpeed Insights API v5 qua Queue và lưu kết quả Core Web Vitals vào PostgreSQL."
      />

      {/* Unified Lighthouse Scores + Core Web Vitals Panel */}
      <section className="overflow-hidden rounded-md border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Lighthouse Overview &amp; Core Web Vitals ({device === "mobile" ? "Mobile" : "Desktop"} – {isLiveMode ? "Google PSI" : "Mock"})
          </h2>
          <div className="flex items-center gap-3 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-600" /> 90–100 Tốt</span>
            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-600" /> 70–89 Trung bình</span>
            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-rose-600" /> &lt; 70 Kém</span>
          </div>
        </div>

        {/* 4 Gauges Strip */}
        <div className="border-b border-slate-200 p-5 dark:border-slate-800">
          {running ? (
            <div className="grid grid-cols-2 gap-4 py-6 sm:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="mx-auto h-28 w-28 animate-pulse rounded-full bg-slate-100 dark:bg-slate-800" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                { label: "Performance", value: report.scorePerformance },
                { label: "Accessibility", value: report.scoreAccessibility },
                { label: "Best Practices", value: report.scoreBestPractices },
                { label: "SEO", value: report.scoreSeo },
              ].map((g) => (
                <div key={g.label} className="flex flex-col items-center">
                  <EChartBox option={makeGauge(g.label, g.value)} height={145} />
                  <span className="-mt-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {g.label}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 5 Core Web Vitals Horizontal Strip */}
        <div className="grid grid-cols-1 divide-y divide-slate-200 sm:grid-cols-2 lg:grid-cols-5 lg:divide-x lg:divide-y-0 dark:divide-slate-800">
          {report.vitals.map((v) => (
            <div key={v.key} className="p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                  {v.key}
                </span>
                <Badge
                  variant={
                    v.status === "Good"
                      ? "success"
                      : v.status === "Needs Improvement"
                        ? "warning"
                        : "error"
                  }
                >
                  {v.status}
                </Badge>
              </div>
              <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums dark:text-white">
                {v.value}
              </p>
              <p className="mt-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                {v.label}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">Chuẩn: {v.target}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Unified Opportunities + Score History Split Panel */}
      <section className="grid grid-cols-1 divide-y divide-slate-200 rounded-md border border-slate-200 bg-white xl:grid-cols-12 xl:divide-x xl:divide-y-0 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
        <div className="xl:col-span-7">
          <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
            <Zap className="h-4 w-4 text-amber-500" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Opportunities (Đề xuất tối ưu mô phỏng)
            </h2>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {report.opportunities.map((opp) => {
              const isOpen = expandedOpp === opp.id;
              return (
                <div key={opp.id}>
                  <button
                    type="button"
                    onClick={() => setExpandedOpp(isOpen ? null : opp.id)}
                    className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left text-xs transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <div className="flex items-center gap-2.5">
                      <Badge
                        variant={
                          opp.impact === "High"
                            ? "error"
                            : opp.impact === "Medium"
                              ? "warning"
                              : "info"
                        }
                      >
                        {opp.impact}
                      </Badge>
                      <span className="font-medium text-slate-800 dark:text-slate-100">
                        {opp.title}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-medium text-emerald-600 tabular-nums">
                        ~{opp.savings}
                      </span>
                      {isOpen ? (
                        <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                      )}
                    </div>
                  </button>
                  {isOpen && (
                    <div className="border-t border-slate-100 bg-slate-50/80 px-5 py-2.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300">
                      {opp.description}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="p-5 xl:col-span-5">
          <h2 className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
            {isLiveMode ? "Xu hướng điểm qua các lần đo (PostgreSQL)" : "Xu hướng điểm qua các lần đo (Mock)"}
          </h2>
          <EChartBox option={historyOption} height={240} />
        </div>
      </section>
    </div>
  );
}
