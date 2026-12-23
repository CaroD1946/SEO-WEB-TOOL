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
  ExternalLink,
  Activity,
} from "lucide-react";
import { useDemo } from "@/context/DemoContext";
import { getPerformanceSeries } from "@/mock/projects";
import type { OverviewIssue, TimeRange } from "@/types/seo";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { EChartBox } from "@/components/charts/EChartBox";
import { cn } from "@/utils/cn";

const TIME_RANGES: { key: TimeRange; label: string }[] = [
  { key: "7d", label: "7 ngày" },
  { key: "30d", label: "30 ngày" },
  { key: "90d", label: "90 ngày" },
  { key: "12m", label: "12 tháng" },
];

export function OverviewPage() {
  const { activeProject, rankings, overviewIssues, activities, theme } = useDemo();
  const [range, setRange] = useState<TimeRange>("30d");
  const [selectedIssue, setSelectedIssue] = useState<OverviewIssue | null>(null);
  const navigate = useNavigate();

  const perfPoints = useMemo(
    () => getPerformanceSeries(activeProject, range),
    [activeProject, range]
  );

  const projectKeywords = useMemo(() => {
    const list = rankings.filter((k) => k.projectId === activeProject.id);
    if (list.length > 0) return list.slice(0, 6);
    return rankings.slice(0, 3);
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
            width: 14,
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
              width: 14,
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
            fontWeight: 700,
            color: isDark ? "#f8fafc" : "#0f172a",
            formatter: "{value}",
          },
          title: {
            offsetCenter: [0, "40%"],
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
        textStyle: { color: isDark ? "#cbd5e1" : "#475569", fontSize: 12 },
      },
      grid: { left: 48, right: 54, top: 48, bottom: 32 },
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
          symbolSize: 6,
          itemStyle: { color: "#4f46e5" },
          areaStyle: { color: "rgba(79, 70, 229, 0.12)" },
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
          symbolSize: 6,
          itemStyle: { color: "#16a34a" },
          lineStyle: { type: "dashed", width: 2 },
          data: perfPoints.map((p) => p.avgPosition),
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
          radius: ["56%", "80%"],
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

  return (
    <div className="space-y-6">
      <DemoBanner message="Trang tổng quan sử dụng dữ liệu mô phỏng (Mock Data) cục bộ cho mục đích trình bày giao diện với người hướng dẫn — không kết nối Google Search Console hay PageSpeed API." />

      {/* Top Row: Website Overview Header + Gauge + 6 KPI Metrics */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <Card className="xl:col-span-4">
          <CardContent className="flex h-full flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Badge variant="primary">Website đang chọn</Badge>
                  <Badge variant="demo">DEMO</Badge>
                </div>
                <h1 className="mt-2.5 text-xl font-bold text-slate-900 dark:text-slate-100">
                  {activeProject.domain}
                </h1>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {activeProject.name} • Audit gần nhất: {activeProject.lastAudit}
                </p>
              </div>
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

            <div className="mx-auto w-full max-w-[240px]">
              <EChartBox option={gaugeOption} height={175} />
            </div>

            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3.5 py-2 text-xs dark:bg-slate-800/60">
              <span className="text-slate-500 dark:text-slate-400">
                Tổng URL đã thu thập (Mock)
              </span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {activeProject.crawledUrls.toLocaleString("vi-VN")} URLs
              </span>
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:col-span-8">
          <KpiCard
            title="Organic Clicks"
            value={activeProject.organicClicks.toLocaleString("vi-VN")}
            delta="+12.4% (Mock)"
            positive
            icon={MousePointerClick}
            sub="Lưu lượng tìm kiếm mô phỏng"
          />
          <KpiCard
            title="Organic Impressions"
            value={activeProject.organicImpressions.toLocaleString("vi-VN")}
            delta="+8.7% (Mock)"
            positive
            icon={Eye}
            sub="Lượt hiển thị trên SERP mẫu"
          />
          <KpiCard
            title="Average Position"
            value={`#${activeProject.avgPosition}`}
            delta="Cải thiện 1.3 bậc"
            positive
            icon={Target}
            sub="Vị trí trung bình các từ khóa"
          />
          <KpiCard
            title="Total Keywords"
            value={String(activeProject.totalKeywords)}
            delta="Đang theo dõi (Mock)"
            positive
            icon={Hash}
            sub="Từ khóa mục tiêu của dự án"
            onClick={() => navigate("/rank-tracker")}
          />
          <KpiCard
            title="Indexed Pages"
            value={`${activeProject.indexedPages} / ${activeProject.totalPages}`}
            delta={`${Math.round((activeProject.indexedPages / Math.max(activeProject.totalPages, 1)) * 100)}% lập chỉ mục`}
            positive={activeProject.indexedPages / Math.max(activeProject.totalPages, 1) >= 0.8}
            icon={DatabaseZap}
            sub="Tình trạng Index giả lập"
            onClick={() => navigate("/index-checker")}
          />
          <KpiCard
            title="Total Crawled URLs"
            value={activeProject.crawledUrls.toLocaleString("vi-VN")}
            delta={`${issueCounts.critical} lỗi nghiêm trọng`}
            positive={issueCounts.critical === 0}
            icon={Globe2}
            sub="Thu thập kỹ thuật (Mock Crawl)"
            onClick={() => navigate("/technical-audit")}
          />
        </div>
      </div>

      {/* Middle Row: Performance Chart + SEO Issues Summary */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <Card className="xl:col-span-8">
          <CardHeader>
            <div>
              <CardTitle>SEO Performance Trend (Mock Data)</CardTitle>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Biểu đồ mô phỏng Organic Clicks, Impressions và Average Position theo mốc thời gian
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              {TIME_RANGES.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setRange(t.key)}
                  className={cn(
                    "rounded-lg px-3 py-1 text-xs font-semibold transition-all",
                    range === t.key
                      ? "bg-white text-indigo-600 shadow-xs dark:bg-slate-900 dark:text-indigo-400"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent>
            <EChartBox option={performanceOption} height={295} />
          </CardContent>
        </Card>

        <Card className="xl:col-span-4">
          <CardHeader>
            <div>
              <CardTitle>SEO Issues Overview</CardTitle>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Phân bổ lỗi theo mức độ ưu tiên
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate("/technical-audit")}
              className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Mở Technical Audit →
            </button>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="w-32 shrink-0">
                <EChartBox option={issuesDonutOption} height={124} />
              </div>
              <div className="grid flex-1 grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-2 dark:border-rose-900/60 dark:bg-rose-950/30">
                  <div className="flex items-center gap-1 font-semibold text-rose-700 dark:text-rose-300">
                    <AlertOctagon className="h-3.5 w-3.5" /> Critical
                  </div>
                  <p className="mt-0.5 text-lg font-bold text-slate-900 dark:text-white">
                    {issueCounts.critical}
                  </p>
                </div>
                <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-2 dark:border-amber-900/60 dark:bg-amber-950/30">
                  <div className="flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5" /> Warnings
                  </div>
                  <p className="mt-0.5 text-lg font-bold text-slate-900 dark:text-white">
                    {issueCounts.warnings}
                  </p>
                </div>
                <div className="rounded-lg border border-sky-200 bg-sky-50/70 p-2 dark:border-sky-900/60 dark:bg-sky-950/30">
                  <div className="flex items-center gap-1 font-semibold text-sky-700 dark:text-sky-300">
                    <Info className="h-3.5 w-3.5" /> Notices
                  </div>
                  <p className="mt-0.5 text-lg font-bold text-slate-900 dark:text-white">
                    {issueCounts.notices}
                  </p>
                </div>
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-2 dark:border-emerald-900/60 dark:bg-emerald-950/30">
                  <div className="flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Passed
                  </div>
                  <p className="mt-0.5 text-lg font-bold text-slate-900 dark:text-white">
                    {issueCounts.passed}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              {projectIssues.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 py-5 text-center text-xs text-slate-500 dark:border-slate-700">
                  Chưa có lỗi mẫu cho dự án mới tạo này.
                </p>
              ) : (
                projectIssues.slice(0, 4).map((iss) => (
                  <div
                    key={iss.id}
                    className="flex items-start justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <Badge
                          variant={
                            iss.severity === "critical"
                              ? "error"
                              : iss.severity === "warning"
                                ? "warning"
                                : "info"
                          }
                        >
                          {iss.severity.toUpperCase()}
                        </Badge>
                        <span className="text-[11px] font-medium text-slate-500">
                          {iss.affectedUrls} URLs
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-1 text-xs font-semibold text-slate-800 dark:text-slate-100">
                        {iss.title}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedIssue(iss)}
                      className="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-indigo-600 transition-colors hover:bg-indigo-50 dark:border-slate-700 dark:bg-slate-900 dark:text-indigo-400"
                    >
                      View Details
                    </button>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row: Keyword Overview Table + Recent Activities */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <Card className="xl:col-span-8">
          <CardHeader>
            <div>
              <CardTitle>Keyword Overview (Sample Tracked Keywords)</CardTitle>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Bảng từ khóa theo dõi minh họa (bao gồm bộ dữ liệu chuẩn Demo)
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate("/rank-tracker")}
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
            >
              Xem tất cả từ khóa <ExternalLink className="h-3.5 w-3.5" />
            </button>
          </CardHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3">Keyword</th>
                  <th className="px-4 py-3 text-right">Position</th>
                  <th className="px-4 py-3 text-right">Previous</th>
                  <th className="px-4 py-3 text-right">Change</th>
                  <th className="px-4 py-3 text-right">Search Volume</th>
                  <th className="px-5 py-3">URL</th>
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
                      <td className="px-5 py-3 font-semibold text-slate-900 dark:text-slate-100">
                        {kw.keyword}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-indigo-600 dark:text-indigo-400">
                        {kw.position}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-500 dark:text-slate-400">
                        {kw.previousPosition}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {change > 0 ? (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                            <ArrowUpRight className="h-3.5 w-3.5" />+{change}
                          </span>
                        ) : change < 0 ? (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                            <ArrowDownRight className="h-3.5 w-3.5" />
                            {change}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                            <Minus className="h-3.5 w-3.5" />0
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-slate-700 dark:text-slate-300">
                        {kw.searchVolume.toLocaleString("vi-VN")}
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-slate-500 dark:text-slate-400">
                        {kw.rankingUrl}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="xl:col-span-4">
          <CardHeader>
            <div>
              <CardTitle>Recent Activities</CardTitle>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Nhật ký hoạt động minh họa (Mock Log)
              </p>
            </div>
            <Activity className="h-4 w-4 text-indigo-500" />
          </CardHeader>
          <CardContent>
            <div className="space-y-3.5">
              {projectActivities.map((act) => (
                <div key={act.id} className="flex items-start gap-3">
                  <span
                    className={cn(
                      "mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full",
                      act.status === "success"
                        ? "bg-emerald-500"
                        : act.status === "warning"
                          ? "bg-amber-500"
                          : "bg-indigo-500"
                    )}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {act.type}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                      {act.message}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">{act.timestamp}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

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
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 dark:border-indigo-900 dark:bg-indigo-950/40">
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
              <ul className="mt-1.5 space-y-1">
                {selectedIssue.sampleUrls.map((u) => (
                  <li
                    key={u}
                    className="rounded-lg bg-slate-100 px-3 py-1.5 font-mono text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300"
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

function KpiCard({
  title,
  value,
  delta,
  positive,
  sub,
  icon: Icon,
  onClick,
}: {
  title: string;
  value: string;
  delta: string;
  positive: boolean;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
  onClick?: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className={cn(
        "rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs transition-all dark:border-slate-800 dark:bg-slate-900",
        onClick && "cursor-pointer hover:border-indigo-300 hover:shadow-sm dark:hover:border-indigo-700"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          {title}
        </span>
        <div className="rounded-lg bg-indigo-50 p-2 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
        {value}
      </p>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span
          className={cn(
            "text-xs font-semibold",
            positive
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-amber-600 dark:text-amber-400"
          )}
        >
          {delta}
        </span>
        <span className="truncate text-[11px] text-slate-400">{sub}</span>
      </div>
    </div>
  );
}
