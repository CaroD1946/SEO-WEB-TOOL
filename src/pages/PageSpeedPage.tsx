import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { EChartsOption } from "echarts";
import {
  Smartphone,
  Monitor,
  Play,
  Loader2,
  Zap,
  ChevronDown,
  ChevronUp,
  Database,
  RefreshCw,
} from "lucide-react";
import { useDemo } from "@/context/DemoContext";
import { INITIAL_PAGESPEED_DATA } from "@/mock/pagespeed";
import { useJobPolling } from "@/hooks/useJobPolling";
import {
  ApiError,
  getActiveApiWebsiteId,
  getAuthToken,
  pagespeedApi,
  websitesApi,
} from "@/services/api";
import type { ApiPageSpeedReport, ApiWebsite } from "@/types/api";
import type {
  CoreWebVitalMetric,
  CwvStatus,
  PageSpeedDeviceReport,
  PageSpeedOpportunity,
} from "@/types/seo";
import { Badge } from "@/components/ui/Badge";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { EChartBox } from "@/components/charts/EChartBox";
import { cn } from "@/utils/cn";

function classifyVital(
  value: number | null,
  goodMax: number,
  needsMax: number
): CwvStatus {
  if (value === null || Number.isNaN(value)) return "Needs Improvement";
  if (value <= goodMax) return "Good";
  if (value <= needsMax) return "Needs Improvement";
  return "Poor";
}

function formatMsOrSeconds(ms: number | null): string {
  if (ms === null || Number.isNaN(ms)) return "—";
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)}s`;
  return `${Math.round(ms)}ms`;
}

function mapApiReportToView(
  latest: ApiPageSpeedReport,
  history: ApiPageSpeedReport[]
): PageSpeedDeviceReport {
  const vitals: CoreWebVitalMetric[] = [
    {
      key: "LCP",
      label: "Largest Contentful Paint",
      value: formatMsOrSeconds(latest.lcp_ms),
      target: "≤ 2.5s",
      status: classifyVital(latest.lcp_ms, 2500, 4000),
      description: "Thời gian hiển thị phần tử nội dung lớn nhất.",
    },
    {
      key: "INP",
      label: "Interaction to Next Paint",
      value: formatMsOrSeconds(latest.inp_ms),
      target: "≤ 200ms",
      status: classifyVital(latest.inp_ms, 200, 500),
      description: "Độ phản hồi khi người dùng tương tác với trang.",
    },
    {
      key: "CLS",
      label: "Cumulative Layout Shift",
      value: latest.cls !== null ? latest.cls.toFixed(3) : "—",
      target: "≤ 0.1",
      status: classifyVital(latest.cls, 0.1, 0.25),
      description: "Mức độ dịch chuyển bố cục ngoài ý muốn.",
    },
    {
      key: "FCP",
      label: "First Contentful Paint",
      value: formatMsOrSeconds(latest.fcp_ms),
      target: "≤ 1.8s",
      status: classifyVital(latest.fcp_ms, 1800, 3000),
      description: "Thời điểm nội dung đầu tiên được vẽ lên màn hình.",
    },
    {
      key: "TTFB",
      label: "Time to First Byte",
      value: formatMsOrSeconds(latest.ttfb_ms),
      target: "≤ 800ms",
      status: classifyVital(latest.ttfb_ms, 800, 1800),
      description: "Thời gian máy chủ phản hồi byte đầu tiên.",
    },
  ];

  const opportunities: PageSpeedOpportunity[] = (latest.opportunities || []).map(
    (opp, idx) => {
      const savingsMs = opp.savings_ms ?? 0;
      const impact: PageSpeedOpportunity["impact"] =
        opp.impact ||
        (savingsMs >= 800 ? "High" : savingsMs >= 300 ? "Medium" : "Low");
      return {
        id: opp.id || `opp-${idx}`,
        title: opp.title,
        impact,
        savings:
          opp.savings || (savingsMs > 0 ? formatMsOrSeconds(savingsMs) : "—"),
        description:
          opp.description ||
          "Đề xuất tối ưu từ Google PageSpeed Insights / Lighthouse.",
      };
    }
  );

  const chartHistory = [...history]
    .reverse()
    .map((item) => ({
      date: item.measured_at
        ? new Date(item.measured_at).toLocaleDateString("vi-VN", {
            day: "2-digit",
            month: "2-digit",
          })
        : "—",
      performance: item.performance_score,
      seo: item.seo_score,
    }));

  return {
    scorePerformance: latest.performance_score,
    scoreAccessibility: latest.accessibility_score,
    scoreBestPractices: latest.best_practices_score,
    scoreSeo: latest.seo_score,
    lastAnalyzed: latest.measured_at
      ? new Date(latest.measured_at).toLocaleString("vi-VN")
      : "Vừa cập nhật",
    vitals,
    opportunities,
    history: chartHistory,
  };
}

export function PageSpeedPage() {
  const { activeProject, pagespeedMap, updatePageSpeedDevice, addToast, theme } =
    useDemo();
  const navigate = useNavigate();

  const [device, setDevice] = useState<"mobile" | "desktop">("mobile");
  const [mockRunning, setMockRunning] = useState(false);
  const [expandedOpp, setExpandedOpp] = useState<string | null>(null);

  const hasToken = !!getAuthToken();
  const activeWebsiteId = getActiveApiWebsiteId();
  const isApiMode = hasToken && activeWebsiteId !== null;

  const [apiWebsite, setApiWebsite] = useState<ApiWebsite | null>(null);
  const [customUrl, setCustomUrl] = useState("");
  const [apiLatest, setApiLatest] = useState<ApiPageSpeedReport | null>(null);
  const [apiHistory, setApiHistory] = useState<ApiPageSpeedReport[]>([]);
  const [loadingReport, setLoadingReport] = useState<boolean>(isApiMode);
  const [apiError, setApiError] = useState<string | null>(null);

  const fetchApiReport = useCallback(async () => {
    if (!isApiMode || activeWebsiteId === null) {
      setLoadingReport(false);
      return;
    }
    setLoadingReport(true);
    setApiError(null);
    try {
      const [site, res] = await Promise.all([
        websitesApi.get(activeWebsiteId),
        pagespeedApi.get(activeWebsiteId, device),
      ]);
      setApiWebsite(site);
      setCustomUrl((prev) => prev || site.base_url);
      setApiLatest(res.latest);
      setApiHistory(res.history || []);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Không thể tải dữ liệu PageSpeed từ Laravel API.";
      setApiError(msg);
    } finally {
      setLoadingReport(false);
    }
  }, [activeWebsiteId, device, isApiMode]);

  useEffect(() => {
    fetchApiReport();
  }, [fetchApiReport]);

  const {
    job,
    isPolling,
    error: pollingError,
    startPolling,
  } = useJobPolling({
    intervalMs: 2000,
    onComplete: () => {
      addToast(
        "Hoàn tất PageSpeed Insights",
        `Đã cập nhật dữ liệu ${device === "mobile" ? "Mobile" : "Desktop"} từ Google PSI API.`
      );
      void fetchApiReport();
    },
    onError: (msg) => {
      setApiError(msg);
      addToast("Phân tích PageSpeed thất bại", msg, "error");
    },
  });

  const running = isApiMode ? isPolling : mockRunning;

  const demoProjectData =
    pagespeedMap[activeProject.id] || INITIAL_PAGESPEED_DATA["proj-zkar"];

  const report: PageSpeedDeviceReport | null = isApiMode
    ? apiLatest
      ? mapApiReportToView(apiLatest, apiHistory)
      : null
    : demoProjectData[device];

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
          progress: {
            show: true,
            width: 10,
            roundCap: true,
            itemStyle: { color },
          },
          axisLine: {
            lineStyle: {
              width: 10,
              color: [[1, isDark ? "#1e293b" : "#e2e8f0"]],
            },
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
        data: (report?.history || []).map((h) => h.date),
        axisLabel: { color: isDark ? "#94a3b8" : "#64748b", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        min: 0,
        max: 100,
        splitLine: { lineStyle: { color: isDark ? "#1e293b" : "#f1f5f9" } },
      },
      series: [
        {
          name: "Performance",
          type: "line",
          smooth: true,
          itemStyle: { color: "#4f46e5" },
          data: (report?.history || []).map((h) => h.performance),
        },
        {
          name: "SEO",
          type: "line",
          smooth: true,
          itemStyle: { color: "#16a34a" },
          data: (report?.history || []).map((h) => h.seo),
        },
      ],
    }),
    [report?.history, isDark]
  );

  const handleRunAnalysis = async () => {
    if (!isApiMode || activeWebsiteId === null) {
      setMockRunning(true);
      setTimeout(() => {
        updatePageSpeedDevice(activeProject.id, device, (prev) => {
          const delta = prev.scorePerformance < 96 ? 2 : -1;
          const nextPerf = Math.max(
            55,
            Math.min(99, prev.scorePerformance + delta)
          );
          const nextSeo = Math.max(
            70,
            Math.min(100, prev.scoreSeo + (delta > 0 ? 1 : 0))
          );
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
        setMockRunning(false);
        addToast(
          "Hoàn tất mô phỏng PageSpeed",
          `Đã cập nhật kết quả ${device === "mobile" ? "Mobile" : "Desktop"} cho ${activeProject.domain} (Mock Data).`
        );
      }, 1000);
      return;
    }

    setApiError(null);
    try {
      const targetUrl = customUrl.trim() || apiWebsite?.base_url;
      const res = await pagespeedApi.analyze(activeWebsiteId, {
        url: targetUrl,
        strategy: device,
        force_refresh: true,
      });
      addToast(
        "Đã đẩy Job PageSpeed vào hàng đợi",
        `Job ${res.job_id.slice(0, 8)}... (${device}) đang chạy.`,
        "info"
      );
      startPolling(res.job_id);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Không thể khởi chạy phân tích PageSpeed.";
      setApiError(msg);
      addToast("Lỗi khởi chạy PageSpeed", msg, "error");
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
              {isApiMode
                ? apiLatest?.target_url || apiWebsite?.base_url || "—"
                : demoProjectData.sampleUrl}
            </span>{" "}
            • Cập nhật: {report?.lastAnalyzed || "Chưa có dữ liệu"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isApiMode && (
            <input
              type="url"
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
              placeholder="https://example.vn/"
              className="w-60 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900"
            />
          )}

          <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setDevice("mobile")}
              disabled={running}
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
              disabled={running}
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

          {isApiMode && (
            <button
              type="button"
              onClick={fetchApiReport}
              disabled={loadingReport || running}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              title="Tải lại báo cáo mới nhất"
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", loadingReport && "animate-spin")}
              />
            </button>
          )}

          <button
            type="button"
            onClick={handleRunAnalysis}
            disabled={running}
            className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {running ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {isApiMode
                  ? `Đang xử lý (${job?.status || "queued"} ${job?.progress_pct ?? 0}%)`
                  : "Đang phân tích (Mock)..."}
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" /> Run Analysis
              </>
            )}
          </button>
        </div>
      </div>

      {isApiMode ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 shrink-0" />
            <span>
              Đang kết nối <strong>Google PageSpeed Insights API v5</strong> qua
              Redis Queue cho dự án{" "}
              <strong>{apiWebsite?.domain || `#${activeWebsiteId}`}</strong>.
            </span>
          </div>
          {isPolling && job && (
            <span className="font-mono text-[11px]">
              Job: {job.status} ({job.progress_pct}%)
            </span>
          )}
        </div>
      ) : (
        <DemoBanner
          message={
            hasToken
              ? "Chưa có Website nào được chọn từ API. Vào My Projects để chọn hoặc tạo Website."
              : "Đang hiển thị Mock Data. Đăng nhập tại trang My Projects để chạy Google PageSpeed Insights API v5 thật."
          }
        />
      )}

      {(apiError || pollingError) && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {apiError || pollingError}
        </div>
      )}

      {!isApiMode && hasToken && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => navigate("/projects")}
            className="text-xs font-medium text-indigo-600 hover:underline"
          >
            Đi tới My Projects →
          </button>
        </div>
      )}

      {loadingReport ? (
        <div className="rounded-md border border-slate-200 bg-white py-12 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          Đang tải dữ liệu PageSpeed từ PostgreSQL...
        </div>
      ) : !report ? (
        <div className="rounded-md border border-slate-200 bg-white py-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <Zap className="mx-auto h-9 w-9 text-slate-300 dark:text-slate-600" />
          <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-200">
            Chưa có kết quả đo PageSpeed ({device === "mobile" ? "Mobile" : "Desktop"}) cho website này
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Nhấn <strong>Run Analysis</strong> ở góc trên để gọi Google PageSpeed Insights API v5.
          </p>
        </div>
      ) : (
        <>
          {/* Unified Lighthouse Scores + Core Web Vitals Panel */}
          <section className="overflow-hidden rounded-md border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Lighthouse Overview &amp; Core Web Vitals (
                {device === "mobile" ? "Mobile" : "Desktop"}
                {isApiMode ? "" : " – Mock"})
              </h2>
              <div className="flex items-center gap-3 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-emerald-600" /> 90–100 Tốt
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-amber-600" /> 70–89 Trung bình
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-rose-600" /> &lt; 70 Kém
                </span>
              </div>
            </div>

            {/* 4 Gauges Strip */}
            <div className="border-b border-slate-200 p-5 dark:border-slate-800">
              {running ? (
                <div className="grid grid-cols-2 gap-4 py-6 sm:grid-cols-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div
                      key={i}
                      className="mx-auto h-28 w-28 animate-pulse rounded-full bg-slate-100 dark:bg-slate-800"
                    />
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
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Chuẩn: {v.target}
                  </p>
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
                  Opportunities ({isApiMode ? "Đề xuất từ Google PSI" : "Đề xuất tối ưu mô phỏng"})
                </h2>
              </div>

              {report.opportunities.length === 0 ? (
                <div className="px-5 py-8 text-center text-xs text-slate-500">
                  Không có đề xuất tối ưu lớn nào được ghi nhận.
                </div>
              ) : (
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
              )}
            </div>

            <div className="p-5 xl:col-span-5">
              <h2 className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
                Xu hướng điểm qua các lần đo {isApiMode ? "" : "(Mock)"}
              </h2>
              <EChartBox option={historyOption} height={240} />
            </div>
          </section>
        </>
      )}
    </div>
  );
}
