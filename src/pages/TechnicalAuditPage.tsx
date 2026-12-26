import { useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import { Play, Loader2, Search, Eye, ShieldAlert } from "lucide-react";
import { useDemo } from "@/context/DemoContext";
import { api } from "@/services/api";
import { pollAuditJob } from "@/hooks/useJobPolling";
import type { TechnicalCheckGroup, TechnicalIssueItem } from "@/types/seo";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { KpiStrip } from "@/components/ui/KpiStrip";
import { EChartBox } from "@/components/charts/EChartBox";

const CHECK_GROUPS: TechnicalCheckGroup[] = [
  "HTTP Status",
  "Broken Links",
  "Redirects",
  "Robots.txt",
  "Sitemap.xml",
  "Canonical",
  "Duplicate Titles",
  "Missing Meta Description",
  "Missing Alt",
  "Internal Linking",
];

export function TechnicalAuditPage() {
  const {
    activeProject,
    technicalIssues,
    addTechnicalIssues,
    refreshLiveProjectData,
    isLiveMode,
    addToast,
    theme,
  } = useDemo();

  const [groupFilter, setGroupFilter] = useState<string>("ALL");
  const [severityFilter, setSeverityFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [auditing, setAuditing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [selectedIssue, setSelectedIssue] = useState<TechnicalIssueItem | null>(null);

  const projectIssues = useMemo(
    () => technicalIssues.filter((i) => i.projectId === activeProject.id),
    [technicalIssues, activeProject.id]
  );

  const summary = useMemo(() => {
    const critical = projectIssues.filter((i) => i.severity === "critical").length;
    const warnings = projectIssues.filter((i) => i.severity === "warning").length;
    return {
      totalUrls: activeProject.crawledUrls,
      issuesFound: projectIssues.length,
      critical,
      warnings,
    };
  }, [projectIssues, activeProject.crawledUrls]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projectIssues.filter((i) => {
      if (groupFilter !== "ALL" && i.checkGroup !== groupFilter) return false;
      if (severityFilter !== "ALL" && i.severity !== severityFilter) return false;
      if (
        q &&
        !i.url.toLowerCase().includes(q) &&
        !i.title.toLowerCase().includes(q) &&
        !i.checkGroup.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [projectIssues, groupFilter, severityFilter, search]);

  const isDark = theme === "dark";

  const barOption: EChartsOption = useMemo(() => {
    const counts = CHECK_GROUPS.map(
      (g) => projectIssues.filter((i) => i.checkGroup === g).length
    );
    return {
      tooltip: { trigger: "axis" },
      grid: { left: 150, right: 20, top: 10, bottom: 24 },
      xAxis: {
        type: "value",
        minInterval: 1,
        splitLine: { lineStyle: { color: isDark ? "#1e293b" : "#f1f5f9" } },
      },
      yAxis: {
        type: "category",
        data: CHECK_GROUPS,
        axisLabel: { color: isDark ? "#cbd5e1" : "#334155", fontSize: 11 },
      },
      series: [
        {
          type: "bar",
          barWidth: 13,
          itemStyle: { color: "#4f46e5", borderRadius: [0, 4, 4, 0] },
          data: counts,
        },
      ],
    };
  }, [projectIssues, isDark]);

  const handleStartAudit = async () => {
    if (auditing) return;

    if (!isLiveMode) {
      setAuditing(true);
      setProgress(15);

      const step1 = setTimeout(() => setProgress(52), 400);
      const step2 = setTimeout(() => setProgress(86), 850);
      const step3 = setTimeout(() => {
        clearTimeout(step1);
        clearTimeout(step2);
        const newIssue: TechnicalIssueItem = {
          id: `tech-${Date.now()}`,
          projectId: activeProject.id,
          url: `https://${activeProject.domain}/blog/bai-viet-moi-kiem-tra`,
          checkGroup: "Missing Meta Description",
          httpStatus: 200,
          severity: "warning",
          title: "Phát hiện mới (Mock): Thiếu thẻ Meta Description sau lần quét mô phỏng",
          detail: "Kết quả mô phỏng từ nút Start Audit trên giao diện Frontend.",
          howToFix: "Bổ sung Meta Description từ 130–155 ký tự cho trang đích.",
        };
        addTechnicalIssues([newIssue]);
        setProgress(100);
        setAuditing(false);
        addToast(
          "Hoàn tất Technical Audit (Mock)",
          `Đã quét mô phỏng ${activeProject.crawledUrls} URLs trên ${activeProject.domain}.`
        );
      }, 1300);
      void step3;
      return;
    }

    if (activeProject.id === "0") {
      addToast("Chưa có Website", "Hãy tạo Website trước khi quét Technical Audit.", "warning");
      return;
    }

    setAuditing(true);
    setProgress(15);
    try {
      const dispatch = await api.technicalAudit.start(activeProject.id, { max_pages: 25 });
      await pollAuditJob(dispatch.job_id, {
        onProgress: (job) => setProgress(Math.max(15, job.progress_pct)),
      });
      await refreshLiveProjectData(activeProject.id);
      setProgress(100);
      addToast(
        "Hoàn tất Python Crawler Audit",
        `Đã thu thập và lưu kết quả Technical SEO cho ${activeProject.domain}.`
      );
    } catch (err) {
      addToast(
        "Lỗi Technical Audit",
        err instanceof Error ? err.message : "Không thể chạy Crawler Python.",
        "error"
      );
    } finally {
      setAuditing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Technical SEO Audit
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Dự án: <strong>{activeProject.domain}</strong> • 10 nhóm kiểm tra kỹ thuật chuẩn SEO
          </p>
        </div>

        <button
          type="button"
          onClick={handleStartAudit}
          disabled={auditing}
          className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {auditing ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Đang quét mô phỏng ({progress}%)...
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5" /> Start Audit
            </>
          )}
        </button>
      </div>

      <DemoBanner message="Mô phỏng quá trình thu thập dữ liệu (Website Crawler) và kiểm tra 10 nhóm lỗi Technical SEO bằng Mock Data." />

      {auditing && (
        <div className="rounded-md border border-indigo-200 bg-indigo-50/70 p-3 dark:border-indigo-900 dark:bg-indigo-950/40">
          <div className="mb-1.5 flex justify-between text-xs font-medium text-indigo-800 dark:text-indigo-200">
            <span>Đang mô phỏng tiến trình Crawler HTTP Status, Robots.txt, Canonical...</span>
            <span>{progress}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-indigo-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      <KpiStrip
        items={[
          { label: "Total URLs", value: summary.totalUrls, trend: "Giới hạn Mock Crawl", trendTone: "neutral" },
          { label: "Issues Found", value: summary.issuesFound, trend: "Tổng vấn đề phát hiện", trendTone: "neutral" },
          { label: "Critical Issues", value: summary.critical, trend: "Ưu tiên xử lý ngay", trendTone: "negative" },
          { label: "Warnings", value: summary.warnings, trend: "Cần tối ưu thêm", trendTone: "warning" },
        ]}
      />

      {/* Unified Chart + Filterable Table Section */}
      <section className="overflow-hidden rounded-md border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 p-5 dark:border-slate-800">
          <h2 className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
            Phân bổ lỗi theo 10 nhóm kiểm tra Technical SEO
          </h2>
          <EChartBox option={barOption} height={250} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm URL hoặc tiêu đề lỗi..."
                className="w-56 rounded-md border border-slate-200 bg-slate-50/70 py-1.5 pr-3 pl-8 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="ALL">Tất cả 10 nhóm kiểm tra</option>
              {CHECK_GROUPS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>

            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="ALL">Mọi mức độ</option>
              <option value="critical">Critical</option>
              <option value="warning">Warning</option>
              <option value="notice">Notice</option>
            </select>
          </div>
          <span className="text-xs text-slate-500">{filtered.length} kết quả</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 border-b border-slate-200 bg-slate-50/90 text-[11px] font-semibold text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/60">
              <tr>
                <th className="px-5 py-2.5">Nhóm kiểm tra</th>
                <th className="px-3 py-2.5">Mức độ</th>
                <th className="px-3 py-2.5 text-center">HTTP</th>
                <th className="px-3 py-2.5">URL ảnh hưởng</th>
                <th className="px-3 py-2.5">Vấn đề</th>
                <th className="px-5 py-2.5 text-right">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-slate-500">
                    <ShieldAlert className="mx-auto mb-2 h-7 w-7 text-slate-300" />
                    Không có lỗi kỹ thuật nào khớp bộ lọc.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-2.5">
                      <Badge variant="primary">{item.checkGroup}</Badge>
                    </td>
                    <td className="px-3 py-2.5">
                      <Badge
                        variant={
                          item.severity === "critical"
                            ? "error"
                            : item.severity === "warning"
                              ? "warning"
                              : "info"
                        }
                      >
                        {item.severity.toUpperCase()}
                      </Badge>
                    </td>
                    <td className="px-3 py-2.5 text-center font-mono text-xs font-semibold tabular-nums">
                      <span className={item.httpStatus >= 400 ? "text-rose-600" : "text-slate-700 dark:text-slate-300"}>
                        {item.httpStatus}
                      </span>
                    </td>
                    <td className="max-w-[230px] truncate px-3 py-2.5 font-mono text-xs text-slate-600 dark:text-slate-300">
                      {item.url}
                    </td>
                    <td className="max-w-[260px] truncate px-3 py-2.5 text-xs font-medium text-slate-900 dark:text-white">
                      {item.title}
                    </td>
                    <td className="px-5 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedIssue(item)}
                        className="inline-flex items-center gap-1 rounded border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
                      >
                        <Eye className="h-3.5 w-3.5" /> Chi tiết
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        open={!!selectedIssue}
        onClose={() => setSelectedIssue(null)}
        title={selectedIssue?.title || ""}
        subtitle={selectedIssue ? `${selectedIssue.checkGroup} • HTTP ${selectedIssue.httpStatus}` : undefined}
      >
        {selectedIssue && (
          <div className="space-y-3 text-xs">
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3 font-mono text-slate-700 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-200">
              {selectedIssue.url}
            </div>
            <p className="text-slate-700 dark:text-slate-300">
              <strong>Chi tiết:</strong> {selectedIssue.detail}
            </p>
            <div className="rounded-md border border-indigo-200 bg-indigo-50 p-3 text-indigo-950 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-100">
              <strong>Cách khắc phục:</strong> {selectedIssue.howToFix}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
