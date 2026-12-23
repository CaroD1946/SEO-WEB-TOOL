import { useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import { Smartphone, Monitor, Play, Loader2, Zap, ChevronDown, ChevronUp } from "lucide-react";
import { useDemo } from "@/context/DemoContext";
import { INITIAL_PAGESPEED_DATA } from "@/mock/pagespeed";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { EChartBox } from "@/components/charts/EChartBox";
import { cn } from "@/utils/cn";

export function PageSpeedPage() {
  const { activeProject, pagespeedMap, updatePageSpeedDevice, addToast, theme } = useDemo();
  const [device, setDevice] = useState<"mobile" | "desktop">("mobile");
  const [running, setRunning] = useState(false);
  const [expandedOpp, setExpandedOpp] = useState<string | null>(null);

  const projectData =
    pagespeedMap[activeProject.id] || INITIAL_PAGESPEED_DATA["proj-zkar"];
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
            fontWeight: 700,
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

  const handleRunAnalysis = () => {
    setRunning(true);
    setTimeout(() => {
      updatePageSpeedDevice(activeProject.id, device, (prev) => {
        const delta = prev.scorePerformance < 96 ? 2 : -1;
        const nextPerf = Math.max(55, Math.min(99, prev.scorePerformance + delta));
        const nextSeo = Math.max(70, Math.min(100, prev.scoreSeo + (delta > 0 ? 1 : 0)));
        return {
          ...prev,
          scorePerformance: nextPerf,
          scoreSeo: nextSeo,
          lastAnalyzed: "Vừa phân tích lại (Mock)",
          history: [
            ...prev.history.slice(-4),
            { date: "Hôm nay", performance: nextPerf, seo: nextSeo },
          ],
        };
      });
      setRunning(false);
      addToast(
        "Hoàn tất mô phỏng PageSpeed",
        `Đã cập nhật kết quả ${device === "mobile" ? "Mobile" : "Desktop"} cho ${activeProject.domain} (Mock Data).`
      );
    }, 1100);
  };

  return (
    <div className="space-y-5">
      <DemoBanner message="Giao diện lấy cảm hứng từ Google PageSpeed Insights & Lighthouse. Toàn bộ điểm số và Core Web Vitals là Mock Data — KHÔNG gọi Google PageSpeed Insights API." />

      {/* Top Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            PageSpeed Analyzer – Phân tích Tốc độ
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            URL mẫu: <span className="font-mono font-semibold text-indigo-600">{projectData.sampleUrl}</span> • Cập nhật: {report.lastAnalyzed}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Device Selector */}
          <div className="flex items-center rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setDevice("mobile")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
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
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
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
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {running ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Đang phân tích (Mock)...
              </>
            ) : (
              <>
                <Play className="h-4 w-4" /> Run Analysis
              </>
            )}
          </button>
        </div>
      </div>

      {/* 4 Lighthouse Score Gauges */}
      <Card>
        <CardHeader>
          <CardTitle>
            Tổng quan Lighthouse Score ({device === "mobile" ? "Mobile" : "Desktop"} – Mock)
          </CardTitle>
          <div className="flex items-center gap-3 text-[11px]">
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> 90–100 Tốt</span>
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-amber-600" /> 70–89 Trung bình</span>
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-rose-600" /> &lt; 70 Kém</span>
          </div>
        </CardHeader>
        <CardContent>
          {running ? (
            <div className="grid grid-cols-2 gap-4 py-8 sm:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="mx-auto h-32 w-32 animate-pulse rounded-full bg-slate-100 dark:bg-slate-800" />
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
                  <EChartBox option={makeGauge(g.label, g.value)} height={150} />
                  <span className="-mt-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {g.label}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Core Web Vitals */}
      <div>
        <h2 className="mb-3 text-sm font-bold text-slate-800 dark:text-slate-100">
          Core Web Vitals &amp; Chỉ số Tải trang (Mock Data)
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {report.vitals.map((v) => (
            <Card key={v.key}>
              <CardContent className="space-y-2 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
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
                <p className="text-2xl font-bold text-slate-900 dark:text-white">{v.value}</p>
                <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  {v.label}
                </p>
                <p className="text-[11px] text-slate-400">Ngưỡng chuẩn: {v.target}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Bottom: Opportunities + History Chart */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <Card className="xl:col-span-7">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-amber-500" />
              Opportunities (Đề xuất tối ưu mô phỏng)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {report.opportunities.map((opp) => {
              const isOpen = expandedOpp === opp.id;
              return (
                <div
                  key={opp.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedOpp(isOpen ? null : opp.id)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs"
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
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {opp.title}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-semibold text-emerald-600">
                        Tiết kiệm ~{opp.savings}
                      </span>
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-slate-400" />
                      )}
                    </div>
                  </button>
                  {isOpen && (
                    <div className="border-t border-slate-100 bg-slate-50 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
                      {opp.description}
                    </div>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card className="xl:col-span-5">
          <CardHeader>
            <CardTitle>Xu hướng điểm qua các lần đo (Mock)</CardTitle>
          </CardHeader>
          <CardContent>
            <EChartBox option={historyOption} height={265} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
