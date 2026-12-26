import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { EChartsOption } from "echarts";
import {
  MousePointerClick,
  Eye,
  Target,
  Hash,
  DatabaseZap,
  Globe2,
  AlertOctagon,
  AlertTriangle,
  Info,
  CheckCircle2,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  ChevronRight,
} from "lucide-react";
import { useDemo } from "@/context/DemoContext";
import { PublicSeoCheckerPage } from "@/pages/PublicSeoCheckerPage";
import type { OverviewIssue, TimeRange } from "@/types/seo";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { KpiStrip } from "@/components/ui/KpiStrip";
import { EChartBox } from "@/components/charts/EChartBox";
import { cn } from "@/utils/cn";

const TIME_RANGES: { key: TimeRange; label: string }[] = [
  { key: "7d", label: "7 ngày" },
  { key: "30d", label: "30 ngày" },
  { key: "90d", label: "90 ngày" },
  { key: "12m", label: "12 tháng" },
];

export function OverviewPage() {
  const { activeProject, rankings, overviewIssues, activities, isLiveMode, gscConnected, gscAnalytics, theme } = useDemo();
  const [range, setRange] = useState<TimeRange>("30d");
  const [selectedIssue, setSelectedIssue] = useState<OverviewIssue | null>(null);
  const navigate = useNavigate();

  const perfPoints = useMemo(() => {
    const rows = gscAnalytics?.timeseries || [];
    const limit = range === "7d" ? 7 : range === "90d" ? 90 : range === "12m" ? 365 : 30;
    return rows.slice(-limit);
  }, [gscAnalytics, range]);

  const projectKeywords = useMemo(() => {
    return rankings.filter((k) => k.projectId === activeProject.id).slice(0, 6);
  }, [rankings, activeProject.id]);

  const projectIssues = useMemo(
    () => overviewIssues.filter((i) => i.projectId === activeProject.id),
    [overviewIssues, activeProject.id]
  );

  const projectActivities = useMemo(
    () => activities.filter((a) => a.projectId === activeProject.id).slice(0, 5),
    [activities, activeProject.id]
  );

  const issueCounts = useMemo(() => {
    const critical = projectIssues.filter((i) => i.severity === "critical").length;
    const warnings = projectIssues.filter((i) => i.severity === "warning").length;
    const notices = projectIssues.filter((i) => i.severity === "notice").length;
    const passed = Math.max(18, 28 - critical * 2 - warnings);
    return { critical, warnings, notices, passed };
  }, [projectIssues]);

  const isDark = theme === "dark";

  const gaugeOption: EChartsOption = useMemo(
    () => ({
      series: [
        {
          type: "gauge",
          startAngle: 205,
          endAngle: -25,
          min: 0,
          max: 100,
          radius: "92%",
          progress: {
            show: true,
            width: 12,
            roundCap: true,
            itemStyle: {
              color:
                activeProject.seoScore >= 85
                  ? "#16a34a"
                  : activeProject.seoScore >= 70
                    ? "#4f46e5"
                    : "#d97706",
            },
          },
          axisLine: {
            roundCap: true,
            lineStyle: {
              width: 12,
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
            fontSize: 28,
            fontWeight: 600,
            color: isDark ? "#f8fafc" : "#0f172a",
            formatter: "{value}",
          },
          title: {
            offsetCenter: [0, "42%"],
            fontSize: 11,
            color: isDark ? "#94a3b8" : "#64748b",
          },
          data: [{ value: activeProject.seoScore, name: "SEO Health / 100" }],
        },
      ],
    }),
    [activeProject.seoScore, isDark]
  );

  const performanceOption: EChartsOption = useMemo(
    () => ({
      tooltip: {
        trigger: "axis",
        backgroundColor: isDark ? "#0f172a" : "#ffffff",
        borderColor: isDark ? "#334155" : "#e2e8f0",
        textStyle: { color: isDark ? "#f1f5f9" : "#0f172a", fontSize: 12 },
      },
      legend: {
        top: 0,
        left: 0,
        type: "scroll",
        textStyle: { color: isDark ? "#cbd5e1" : "#475569", fontSize: 12 },
      },
      grid: { left: 48, right: 54, top: 52, bottom: 30 },
      xAxis: {
        type: "category",
        boundaryGap: false,
        data: perfPoints.map((p) => p.date),
        axisLine: { lineStyle: { color: isDark ? "#334155" : "#cbd5e1" } },
        axisLabel: { color: isDark ? "#94a3b8" : "#64748b", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "Clicks / Impr",
          nameGap: 14,
          nameTextStyle: { color: isDark ? "#94a3b8" : "#64748b", fontSize: 11 },
          splitLine: { lineStyle: { color: isDark ? "#1e293b" : "#f1f5f9" } },
          axisLabel: { color: isDark ? "#94a3b8" : "#64748b", fontSize: 11 },
        },
        {
          type: "value",
          name: "Avg Pos",
          nameLocation: "start",
          nameGap: 14,
          inverse: true,
          min: 1,
          max: 25,
          nameTextStyle: { color: isDark ? "#94a3b8" : "#64748b", fontSize: 11 },
          splitLine: { show: false },
          axisLabel: {
            color: isDark ? "#94a3b8" : "#64748b",
            fontSize: 11,
            formatter: "#{value}",
          },
        },
      ],
      series: [
        {
          name: "Organic Clicks",
          type: "line",
          smooth: true,
          symbol: "circle",
          symbolSize: 5,
          itemStyle: { color: "#4f46e5" },
          areaStyle: { color: "rgba(79, 70, 229, 0.09)" },
          data: perfPoints.map((p) => p.clicks),
        },
        {
          name: "Impressions (x10)",
          type: "line",
          smooth: true,
          symbol: "none",
          itemStyle: { color: "#0ea5e9" },
          lineStyle: { width: 2 },
          data: perfPoints.map((p) => Math.round(p.impressions / 10)),
        },
        {
          name: "Average Position",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          symbol: "diamond",
          symbolSize: 5,
          itemStyle: { color: "#16a34a" },
          lineStyle: { type: "dashed", width: 2 },
          data: perfPoints.map((p) => p.position),
        },
      ],
    }),
    [perfPoints, isDark]
  );

  const issuesDonutOption: EChartsOption = useMemo(
    () => ({
      tooltip: {
        trigger: "item",
        backgroundColor: isDark ? "#0f172a" : "#ffffff",
        borderColor: isDark ? "#334155" : "#e2e8f0",
        textStyle: { color: isDark ? "#f1f5f9" : "#0f172a", fontSize: 12 },
      },
      series: [
        {
          type: "pie",
          radius: ["58%", "82%"],
          avoidLabelOverlap: true,
          label: { show: false },
          data: [
            { value: issueCounts.critical, name: "Critical Issues", itemStyle: { color: "#dc2626" } },
            { value: issueCounts.warnings, name: "Warnings", itemStyle: { color: "#d97706" } },
            { value: issueCounts.notices, name: "Notices", itemStyle: { color: "#2563eb" } },
            { value: issueCounts.passed, name: "Passed Checks", itemStyle: { color: "#16a34a" } },
          ],
        },
      ],
    }),
    [issueCounts, isDark]
  );

  if (!isLiveMode) {
    return <PublicSeoCheckerPage />;
  }

  const indexPct = Math.round(
    (activeProject.indexedPages / Math.max(activeProject.totalPages, 1)) * 100
  );

  return (
    <div className="space-y-7">
      {/* Page Title Row */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
              {activeProject.domain}
            </h1>
            <Badge
              variant={
                activeProject.status === "Healthy"
                  ? "success"
                  : activeProject.status === "Needs Attention"
                    ? "warning"
                    : "error"
              }
            >
              {activeProject.status}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {activeProject.name} • Kiểm tra gần nhất: {activeProject.lastAudit}{" "}
            {isLiveMode ? "(Dữ liệu PostgreSQL)" : "(Dữ liệu mô phỏng)"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate("/projects")}
            className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            Quản lý Projects
          </button>
          <button
            type="button"
            onClick={() => navigate("/reports")}
            className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-indigo-700"
          >
            Xem báo cáo SEO
          </button>
        </div>
      </div>

      <DemoBanner
        message="Trang tổng quan hiển thị Mock Data cục bộ cho mục đích trình bày giao diện với người hướng dẫn — không kết nối Google Search Console hay PageSpeed API."
        liveMessage="Trang tổng quan đang đọc KPI thật (SEO Score, Keywords, Indexed Pages, Crawled URLs, Jobs) từ Laravel API & PostgreSQL."
      />

      {/* Unified Horizontal KPI Strip (Divided by hairlines, zero separate cards) */}
      <KpiStrip
        items={[
          {
            label: "Organic Clicks",
            value: gscAnalytics?.has_data ? activeProject.organicClicks.toLocaleString("vi-VN") : "—",
            trend: gscAnalytics?.has_data ? "Dữ liệu GSC thật" : gscConnected ? "Chờ dữ liệu GSC" : "Chưa nối GSC",
            trendTone: gscAnalytics?.has_data ? "positive" : "neutral",
            icon: MousePointerClick,
          },
          {
            label: "Impressions",
            value: gscAnalytics?.has_data ? activeProject.organicImpressions.toLocaleString("vi-VN") : "—",
            trend: gscAnalytics?.has_data ? "Dữ liệu GSC thật" : gscConnected ? "Chờ dữ liệu GSC" : "Chưa nối GSC",
            trendTone: gscAnalytics?.has_data ? "positive" : "neutral",
            icon: Eye,
          },
          {
            label: "Avg Position",
            value: `#${activeProject.avgPosition}`,
            trend: "+1.3 bậc",
            trendTone: "positive",
            icon: Target,
          },
          {
            label: "Total Keywords",
            value: activeProject.totalKeywords,
            trend: "Rank Tracker",
            trendTone: "neutral",
            icon: Hash,
            onClick: () => navigate("/rank-tracker"),
          },
          {
            label: "Indexed Pages",
            value: `${activeProject.indexedPages}/${activeProject.totalPages}`,
            trend: `${indexPct}% lập chỉ mục`,
            trendTone: indexPct >= 80 ? "positive" : "warning",
            icon: DatabaseZap,
            onClick: () => navigate("/index-checker"),
          },
          {
            label: "Crawled URLs",
            value: activeProject.crawledUrls.toLocaleString("vi-VN"),
            trend: `${issueCounts.critical} critical`,
            trendTone: issueCounts.critical === 0 ? "positive" : "negative",
            icon: Globe2,
            onClick: () => navigate("/technical-audit"),
          },
        ]}
      />

      {/* Unified Performance & Health Workspace (Single flat container divided vertically) */}
      <section className="grid grid-cols-1 divide-y divide-slate-200 rounded-md border border-slate-200 bg-white lg:grid-cols-12 lg:divide-x lg:divide-y-0 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
        <div className="p-5 lg:col-span-9">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Google Search Console Performance Trend
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Biến động Organic Clicks, Impressions và Average Position thật từ Google Search Console
              </p>
            </div>

            <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
              {TIME_RANGES.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setRange(t.key)}
                  className={cn(
                    "rounded px-2.5 py-1 text-xs font-medium transition-colors",
                    range === t.key
                      ? "bg-white text-indigo-600 shadow-2xs dark:bg-slate-900 dark:text-indigo-400"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {perfPoints.length > 0 ? (
            <EChartBox option={performanceOption} height={285} />
          ) : (
            <div className="flex h-[285px] flex-col items-center justify-center rounded border border-dashed border-slate-200 px-6 text-center dark:border-slate-800">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                {gscConnected
                  ? gscAnalytics?.error || "Property này chưa có dữ liệu Search Analytics trong khoảng thời gian đã chọn."
                  : "Chưa kết nối Google Search Console"}
              </p>
              <p className="mt-1 max-w-md text-xs text-slate-500">
                Kết nối Google Search Console ở trang Index Checker để kéo số liệu Clicks, Impressions và Position thật từ Google (không dùng dữ liệu ảo).
              </p>
              <button
                type="button"
                onClick={() => navigate("/index-checker")}
                className="mt-3 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
              >
                Đi tới Index Checker &amp; GSC →
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-col justify-between p-5 lg:col-span-3">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                SEO Health Score
              </h2>
              <Badge variant={isLiveMode ? "success" : "demo"}>{isLiveMode ? "LIVE" : "MOCK"}</Badge>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Tổng hợp kỹ thuật &amp; nội dung
            </p>
          </div>

          <div className="my-2">
            <EChartBox option={gaugeOption} height={185} />
          </div>

          <div className="divide-y divide-slate-100 border-t border-slate-200 pt-2 text-xs dark:divide-slate-800 dark:border-slate-800">
            <div className="flex items-center justify-between py-1.5">
              <span className="text-slate-500">Tổng URLs crawl</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {activeProject.crawledUrls}
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5">
              <span className="text-slate-500">Tỷ lệ lập chỉ mục</span>
              <span className="font-semibold text-emerald-600">{indexPct}%</span>
            </div>
          </div>
        </div>
      </section>

      {/* Unified SEO Issues & Recent Activities (Flat split panel with classified list rows) */}
      <section className="grid grid-cols-1 divide-y divide-slate-200 rounded-md border border-slate-200 bg-white xl:grid-cols-12 xl:divide-x xl:divide-y-0 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
        {/* SEO Issues Classified List */}
        <div className="xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                SEO Issues Classification
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Phân loại vấn đề kỹ thuật &amp; nội dung theo mức độ ưu tiên
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate("/technical-audit")}
              className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Mở Technical Audit →
            </button>
          </div>

          {/* Summary Bar + Donut */}
          <div className="flex flex-wrap items-center gap-6 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
            <div className="w-24 shrink-0">
              <EChartBox option={issuesDonutOption} height={92} />
            </div>
            <div className="grid flex-1 grid-cols-2 gap-x-6 gap-y-2 text-xs sm:grid-cols-4">
              <div className="flex items-center gap-2">
                <AlertOctagon className="h-4 w-4 text-rose-600" />
                <div>
                  <p className="text-[11px] text-slate-500">Critical</p>
                  <p className="text-base font-semibold text-slate-900 dark:text-white">
                    {issueCounts.critical}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <div>
                  <p className="text-[11px] text-slate-500">Warnings</p>
                  <p className="text-base font-semibold text-slate-900 dark:text-white">
                    {issueCounts.warnings}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Info className="h-4 w-4 text-sky-600" />
                <div>
                  <p className="text-[11px] text-slate-500">Notices</p>
                  <p className="text-base font-semibold text-slate-900 dark:text-white">
                    {issueCounts.notices}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <div>
                  <p className="text-[11px] text-slate-500">Passed</p>
                  <p className="text-base font-semibold text-slate-900 dark:text-white">
                    {issueCounts.passed}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Flat Classified Issue Rows */}
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {projectIssues.length === 0 ? (
              <p className="px-5 py-8 text-center text-xs text-slate-500">
                Chưa có lỗi mẫu cho dự án mới tạo này.
              </p>
            ) : (
              projectIssues.map((iss) => {
                const SevIcon =
                  iss.severity === "critical"
                    ? AlertOctagon
                    : iss.severity === "warning"
                      ? AlertTriangle
                      : Info;
                const sevColor =
                  iss.severity === "critical"
                    ? "text-rose-600"
                    : iss.severity === "warning"
                      ? "text-amber-600"
                      : "text-sky-600";

                return (
                  <div
                    key={iss.id}
                    className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <SevIcon className={cn("h-4 w-4 shrink-0", sevColor)} />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-slate-900 dark:text-slate-100">
                          {iss.title}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {iss.category} • {iss.affectedUrls} URLs ảnh hưởng
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedIssue(iss)}
                      className="inline-flex shrink-0 items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-indigo-600 transition-colors hover:bg-indigo-50 dark:border-slate-700 dark:text-indigo-400 dark:hover:bg-indigo-950/40"
                    >
                      View Details <ChevronRight className="h-3 w-3" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Recent Activities Flat Feed */}
        <div className="xl:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Recent Activities
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {isLiveMode ? "Nhật ký Jobs gần đây từ Laravel" : "Nhật ký hoạt động gần đây (Mock Log)"}
              </p>
            </div>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {projectActivities.map((act) => (
              <div key={act.id} className="flex items-start gap-3 px-5 py-3.5">
                <span
                  className={cn(
                    "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                    act.status === "success"
                      ? "bg-emerald-500"
                      : act.status === "warning"
                        ? "bg-amber-500"
                        : "bg-indigo-500"
                  )}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {act.type}
                    </p>
                    <span className="shrink-0 text-[11px] text-slate-400">
                      {act.timestamp}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    {act.message}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Wide Flat Keyword Overview Table */}
      <section className="overflow-hidden rounded-md border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {isLiveMode ? "Keyword Overview (Tracked Keywords)" : "Keyword Overview (Sample Tracked Keywords)"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {isLiveMode ? "Danh sách từ khóa đang theo dõi trong PostgreSQL" : "Danh sách từ khóa đang theo dõi (Mock Data)"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/rank-tracker")}
            className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-indigo-600 transition-colors hover:bg-indigo-50 dark:border-slate-700 dark:text-indigo-400 dark:hover:bg-indigo-950/40"
          >
            Xem tất cả từ khóa →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
              <tr>
                <th className="px-5 py-2.5">Keyword</th>
                <th className="px-4 py-2.5 text-right">Position</th>
                <th className="px-4 py-2.5 text-right">Previous</th>
                <th className="px-4 py-2.5 text-right">Change</th>
                <th className="px-4 py-2.5 text-right">Search Volume</th>
                <th className="px-5 py-2.5">URL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {projectKeywords.map((kw) => {
                const change = kw.previousPosition - kw.position;
                return (
                  <tr
                    key={kw.id}
                    className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-5 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                      {kw.keyword}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-indigo-600 tabular-nums dark:text-indigo-400">
                      {kw.position}
                    </td>
                    <td className="px-4 py-2.5 text-right text-slate-500 tabular-nums dark:text-slate-400">
                      {kw.previousPosition}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {change > 0 ? (
                        <span className="inline-flex items-center gap-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                          <ArrowUpRight className="h-3.5 w-3.5" />+{change}
                        </span>
                      ) : change < 0 ? (
                        <span className="inline-flex items-center gap-0.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                          <ArrowDownRight className="h-3.5 w-3.5" />
                          {change}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-0.5 text-xs text-slate-400">
                          <Minus className="h-3.5 w-3.5" />0
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right text-slate-700 tabular-nums dark:text-slate-300">
                      {kw.searchVolume.toLocaleString("vi-VN")}
                    </td>
                    <td className="px-5 py-2.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                      {kw.rankingUrl}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Issue Details Modal */}
      <Modal
        open={!!selectedIssue}
        onClose={() => setSelectedIssue(null)}
        title={selectedIssue?.title || "Chi tiết lỗi SEO"}
        subtitle={
          selectedIssue
            ? `Nhóm: ${selectedIssue.category} • Ảnh hưởng: ${selectedIssue.affectedUrls} URLs (Mock Data)`
            : undefined
        }
      >
        {selectedIssue && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center gap-2">
              <Badge
                variant={
                  selectedIssue.severity === "critical"
                    ? "error"
                    : selectedIssue.severity === "warning"
                      ? "warning"
                      : "info"
                }
              >
                Mức độ: {selectedIssue.severity.toUpperCase()}
              </Badge>
              <Badge variant="demo">Dữ liệu mô phỏng</Badge>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase">Mô tả vấn đề</p>
              <p className="mt-1 text-slate-700 dark:text-slate-300">
                {selectedIssue.description}
              </p>
            </div>
            <div className="rounded-md border border-indigo-200 bg-indigo-50/70 p-3 dark:border-indigo-900 dark:bg-indigo-950/40">
              <p className="text-xs font-semibold text-indigo-800 uppercase dark:text-indigo-300">
                Đề xuất khắc phục
              </p>
              <p className="mt-1 text-xs leading-relaxed text-indigo-950 dark:text-indigo-100">
                {selectedIssue.recommendation}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase">
                URL mẫu bị ảnh hưởng
              </p>
              <ul className="mt-1.5 divide-y divide-slate-200 rounded-md border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
                {selectedIssue.sampleUrls.map((u) => (
                  <li
                    key={u}
                    className="px-3 py-1.5 font-mono text-xs text-slate-700 dark:text-slate-300"
                  >
                    {u}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
