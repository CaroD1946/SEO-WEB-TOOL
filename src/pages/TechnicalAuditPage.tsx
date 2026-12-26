import { useCallback, useEffect, useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import {
  Play,
  Loader2,
  Search,
  Eye,
  ShieldAlert,
  Database,
  RefreshCw,
} from "lucide-react";
import { useDemo } from "@/context/DemoContext";
import { useJobPolling } from "@/hooks/useJobPolling";
import {
  ApiError,
  getActiveApiWebsiteId,
  getAuthToken,
  technicalAuditApi,
  websitesApi,
} from "@/services/api";
import type { ApiTechnicalAuditResponse, ApiWebsite } from "@/types/api";
import type { TechnicalCheckGroup, TechnicalIssueItem } from "@/types/seo";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { KpiStrip } from "@/components/ui/KpiStrip";
import { EChartBox } from "@/components/charts/EChartBox";
import { cn } from "@/utils/cn";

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

function normalizeCheckGroup(raw?: string | null): TechnicalCheckGroup {
  if (!raw) return "Broken Links";
  const matched = CHECK_GROUPS.find(
    (g) => g.toLowerCase() === raw.toLowerCase()
  );
  return matched || "Broken Links";
}

function mapTechnicalApiToIssues(
  res: ApiTechnicalAuditResponse
): TechnicalIssueItem[] {
  const items: TechnicalIssueItem[] = [];

  for (const link of res.broken_links || []) {
    items.push({
      id: `bl-${link.id}`,
      projectId: String(link.website_id),
      url: link.target_url,
      checkGroup: normalizeCheckGroup(link.check_group || "Broken Links"),
      httpStatus: link.http_status ?? 404,
      severity: link.severity || "critical",
      title: `Broken Link (${link.http_status ?? "ERR"}) từ ${link.source_url}`,
      detail:
        link.error_message ||
        `Liên kết nguồn: ${link.source_url}${link.link_text ? ` (anchor: "${link.link_text}")` : ""}`,
      howToFix:
        "Cập nhật lại đường dẫn đích đúng (HTTP 200) hoặc gỡ bỏ liên kết hỏng trên trang nguồn.",
    });
  }

  for (const page of res.crawled_pages || []) {
    if (page.http_status >= 400) {
      items.push({
        id: `cp-http-${page.id}`,
        projectId: String(page.website_id),
        url: page.url,
        checkGroup: "HTTP Status",
        httpStatus: page.http_status,
        severity: "critical",
        title: `Trang trả về mã lỗi HTTP ${page.http_status}`,
        detail: `Crawler ghi nhận trạng thái HTTP ${page.http_status} tại ${page.url}.`,
        howToFix: "Kiểm tra lại route/server hoặc cấu hình redirect 301 hợp lệ.",
      });
    } else if (page.http_status >= 300) {
      items.push({
        id: `cp-redir-${page.id}`,
        projectId: String(page.website_id),
        url: page.url,
        checkGroup: "Redirects",
        httpStatus: page.http_status,
        severity: "notice",
        title: `Chuỗi chuyển hướng HTTP ${page.http_status}`,
        detail: `URL ${page.url} trả về redirect ${page.http_status}.`,
        howToFix: "Trỏ liên kết nội bộ trực tiếp tới URL đích cuối cùng.",
      });
    }

    if (!page.meta_description) {
      items.push({
        id: `cp-meta-${page.id}`,
        projectId: String(page.website_id),
        url: page.url,
        checkGroup: "Missing Meta Description",
        httpStatus: page.http_status,
        severity: "warning",
        title: "Thiếu thẻ Meta Description",
        detail: `Trang ${page.url} chưa có thẻ meta description.`,
        howToFix: "Bổ sung Meta Description mô tả ngắn gọn 130–155 ký tự.",
      });
    }

    if (!page.canonical_url) {
      items.push({
        id: `cp-canon-${page.id}`,
        projectId: String(page.website_id),
        url: page.url,
        checkGroup: "Canonical",
        httpStatus: page.http_status,
        severity: "notice",
        title: "Chưa khai báo thẻ Canonical",
        detail: `Trang ${page.url} chưa có rel="canonical".`,
        howToFix: "Thêm thẻ <link rel=\"canonical\"> trỏ về URL chuẩn của trang.",
      });
    }
  }

  return items;
}

export function TechnicalAuditPage() {
  const { activeProject, technicalIssues, addTechnicalIssues, addToast, theme } =
    useDemo();

  const hasToken = !!getAuthToken();
  const activeWebsiteId = getActiveApiWebsiteId();
  const isApiMode = hasToken && activeWebsiteId !== null;

  const [apiWebsite, setApiWebsite] = useState<ApiWebsite | null>(null);
  const [apiAudit, setApiAudit] = useState<ApiTechnicalAuditResponse | null>(
    null
  );
  const [loadingApi, setLoadingApi] = useState<boolean>(isApiMode);
  const [apiError, setApiError] = useState<string | null>(null);

  const [groupFilter, setGroupFilter] = useState<string>("ALL");
  const [severityFilter, setSeverityFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [mockAuditing, setMockAuditing] = useState(false);
  const [mockProgress, setMockProgress] = useState(0);
  const [selectedIssue, setSelectedIssue] = useState<TechnicalIssueItem | null>(
    null
  );

  const fetchTechnicalAudit = useCallback(async () => {
    if (!isApiMode || activeWebsiteId === null) {
      setLoadingApi(false);
      return;
    }
    setLoadingApi(true);
    setApiError(null);
    try {
      const [site, res] = await Promise.all([
        websitesApi.get(activeWebsiteId),
        technicalAuditApi.get(activeWebsiteId),
      ]);
      setApiWebsite(site);
      setApiAudit(res);
    } catch (err) {
      setApiError(
        err instanceof ApiError
          ? err.message
          : "Không thể tải dữ liệu Technical Audit từ Laravel API."
      );
    } finally {
      setLoadingApi(false);
    }
  }, [activeWebsiteId, isApiMode]);

  useEffect(() => {
    fetchTechnicalAudit();
  }, [fetchTechnicalAudit]);

  const {
    job,
    isPolling,
    error: pollingError,
    startPolling,
  } = useJobPolling({
    intervalMs: 2000,
    onComplete: () => {
      addToast(
        "Hoàn tất Technical SEO Audit",
        "Python Crawler đã quét xong và cập nhật danh sách lỗi."
      );
      void fetchTechnicalAudit();
    },
    onError: (msg) => {
      setApiError(msg);
      addToast("Technical Audit thất bại", msg, "error");
    },
  });

  const auditing = isApiMode ? isPolling : mockAuditing;
  const progress = isApiMode ? (job?.progress_pct ?? 0) : mockProgress;

  const projectIssues = useMemo(() => {
    if (isApiMode) {
      return apiAudit ? mapTechnicalApiToIssues(apiAudit) : [];
    }
    return technicalIssues.filter((i) => i.projectId === activeProject.id);
  }, [activeProject.id, apiAudit, isApiMode, technicalIssues]);

  const summary = useMemo(() => {
    if (isApiMode && apiAudit) {
      return {
        totalUrls: apiAudit.summary.total_urls,
        issuesFound: projectIssues.length,
        critical: apiAudit.summary.critical_issues,
        warnings: apiAudit.summary.warnings,
      };
    }
    const critical = projectIssues.filter(
      (i) => i.severity === "critical"
    ).length;
    const warnings = projectIssues.filter(
      (i) => i.severity === "warning"
    ).length;
    return {
      totalUrls: activeProject.crawledUrls,
      issuesFound: projectIssues.length,
      critical,
      warnings,
    };
  }, [activeProject.crawledUrls, apiAudit, isApiMode, projectIssues]);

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

    if (isApiMode && activeWebsiteId !== null) {
      setApiError(null);
      try {
        const res = await technicalAuditApi.start(activeWebsiteId, {
          max_pages: 50,
          use_js_render: false,
        });
        addToast(
          "Đã khởi chạy Python Crawler",
          `Job ${res.job_id.slice(0, 8)}... đang thu thập liên kết nội bộ.`,
          "info"
        );
        startPolling(res.job_id);
      } catch (err) {
        const msg =
          err instanceof ApiError
            ? err.message
            : "Không thể khởi chạy Technical Audit.";
        setApiError(msg);
        addToast("Lỗi khởi chạy Crawler", msg, "error");
      }
      return;
    }

    setMockAuditing(true);
    setMockProgress(15);

    const step1 = setTimeout(() => setMockProgress(52), 400);
    const step2 = setTimeout(() => setMockProgress(86), 850);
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
      setMockProgress(100);
      setMockAuditing(false);
      addToast(
        "Hoàn tất Technical Audit (Mock)",
        `Đã quét mô phỏng ${activeProject.crawledUrls} URLs trên ${activeProject.domain}.`
      );
    }, 1300);
    void step3;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Technical SEO Audit
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Dự án:{" "}
            <strong>
              {isApiMode ? apiWebsite?.domain || `#${activeWebsiteId}` : activeProject.domain}
            </strong>{" "}
            • 10 nhóm kiểm tra kỹ thuật chuẩn SEO
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isApiMode && (
            <button
              type="button"
              onClick={fetchTechnicalAudit}
              disabled={loadingApi || auditing}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              title="Tải lại kết quả Crawl"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", loadingApi && "animate-spin")} />
            </button>
          )}
          <button
            type="button"
            onClick={handleStartAudit}
            disabled={auditing}
            className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {auditing ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Đang quét ({progress}%)...
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" /> Start Audit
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
              Đang kết nối <strong>Python Website Crawler (BFS)</strong> qua Laravel Queue. Dữ liệu Broken Links &amp; Crawled Pages lưu trực tiếp vào PostgreSQL.
            </span>
          </div>
          {isPolling && job && (
            <span className="font-mono text-[11px]">
              Job: {job.status} ({job.progress_pct}%)
            </span>
          )}
        </div>
      ) : (
        <DemoBanner message="Mô phỏng quá trình thu thập dữ liệu (Website Crawler) và kiểm tra 10 nhóm lỗi Technical SEO bằng Mock Data." />
      )}

      {(apiError || pollingError) && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {apiError || pollingError}
        </div>
      )}

      {auditing && (
        <div className="rounded-md border border-indigo-200 bg-indigo-50/70 p-3 dark:border-indigo-900 dark:bg-indigo-950/40">
          <div className="mb-1.5 flex justify-between text-xs font-medium text-indigo-800 dark:text-indigo-200">
            <span>
              {isApiMode
                ? "Python Crawler đang duyệt liên kết nội bộ, kiểm tra HTTP Status, Robots.txt, Sitemap, Canonical..."
                : "Đang mô phỏng tiến trình Crawler HTTP Status, Robots.txt, Canonical..."}
            </span>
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
          { label: "Total URLs", value: summary.totalUrls, trend: isApiMode ? "Đã crawl" : "Giới hạn Mock Crawl", trendTone: "neutral" },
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
              {loadingApi ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-slate-500">
                    Đang tải kết quả Technical Audit từ PostgreSQL...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-slate-500">
                    <ShieldAlert className="mx-auto mb-2 h-7 w-7 text-slate-300" />
                    {isApiMode && projectIssues.length === 0
                      ? "Chưa có dữ liệu Crawl hoặc không phát hiện lỗi. Nhấn Start Audit để quét website."
                      : "Không có lỗi kỹ thuật nào khớp bộ lọc."}
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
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
                      <span
                        className={
                          item.httpStatus >= 400
                            ? "text-rose-600"
                            : "text-slate-700 dark:text-slate-300"
                        }
                      >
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
        subtitle={
          selectedIssue
            ? `${selectedIssue.checkGroup} • HTTP ${selectedIssue.httpStatus}`
            : undefined
        }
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
