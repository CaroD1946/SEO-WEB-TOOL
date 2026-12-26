import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, Printer, FileDown, Calendar, Database, RefreshCw } from "lucide-react";
import { useDemo } from "@/context/DemoContext";
import { buildReportsForProject } from "@/mock/reports";
import {
  ApiError,
  getActiveApiWebsiteId,
  getAuthToken,
  reportsApi,
} from "@/services/api";
import type { ApiReportResponse, ApiReportType } from "@/types/api";
import { Badge } from "@/components/ui/Badge";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { KpiStrip } from "@/components/ui/KpiStrip";
import { downloadCsv } from "@/utils/csv";
import { cn } from "@/utils/cn";

const REPORT_TABS: Array<{ id: string; apiType: ApiReportType; label: string }> = [
  { id: "rep-overview", apiType: "overview", label: "Tổng quan SEO" },
  { id: "rep-technical", apiType: "technical", label: "Technical Audit" },
  { id: "rep-keywords", apiType: "keywords", label: "Keyword Ranking" },
  { id: "rep-pagespeed", apiType: "pagespeed", label: "PageSpeed & CWV" },
  { id: "rep-content", apiType: "content", label: "Content Audit" },
];

function mapApiReportToView(res: ApiReportResponse) {
  const data = res.data || {};
  const domain = res.website.domain;
  const generatedAt = new Date(res.generated_at).toLocaleString("vi-VN");

  if (res.report_type === "technical") {
    const pages = (data.crawled_pages as Array<Record<string, unknown>>) || [];
    const broken = (data.broken_links as Array<Record<string, unknown>>) || [];
    return {
      id: "rep-technical",
      type: "Technical Audit",
      title: `Báo cáo Technical SEO – ${domain}`,
      generatedAt,
      highlights: [
        { label: "Trang đã crawl", value: pages.length },
        { label: "Broken Links", value: broken.length },
      ],
      rows: broken.map((b) => ({
        "URL nguồn": String(b.source_url ?? ""),
        "URL đích": String(b.target_url ?? ""),
        "HTTP Status": String(b.http_status ?? "—"),
        "Mức độ": String(b.severity ?? "critical"),
      })),
    };
  }

  if (res.report_type === "keywords") {
    const kws = (data.keywords as Array<Record<string, unknown>>) || [];
    return {
      id: "rep-keywords",
      type: "Keyword Ranking",
      title: `Báo cáo Từ khóa – ${domain}`,
      generatedAt,
      highlights: [{ label: "Tổng từ khóa", value: kws.length }],
      rows: kws.map((k) => ({
        "Từ khóa": String(k.keyword ?? ""),
        "Vị trí": k.current_position ? `#${k.current_position}` : "—",
        "Search Volume": Number(k.search_volume ?? 0),
        "Thiết bị": String(k.device ?? "desktop"),
      })),
    };
  }

  if (res.report_type === "pagespeed") {
    const reports = (data.reports as Array<Record<string, unknown>>) || [];
    return {
      id: "rep-pagespeed",
      type: "PageSpeed & CWV",
      title: `Báo cáo Tốc độ & CWV – ${domain}`,
      generatedAt,
      highlights: [{ label: "Số lần đo", value: reports.length }],
      rows: reports.map((r) => ({
        URL: String(r.target_url ?? ""),
        "Thiết bị": String(r.strategy ?? ""),
        Performance: String(r.performance_score ?? 0),
        SEO: String(r.seo_score ?? 0),
        "LCP (ms)": String(r.lcp_ms ?? "—"),
      })),
    };
  }

  if (res.report_type === "content") {
    const pages = (data.pages as Array<Record<string, unknown>>) || [];
    return {
      id: "rep-content",
      type: "Content Audit",
      title: `Báo cáo On-Page Content – ${domain}`,
      generatedAt,
      highlights: [{ label: "Trang đã phân tích", value: pages.length }],
      rows: pages.map((p) => ({
        URL: String(p.url ?? ""),
        "SEO Score": String(p.seo_score ?? "—"),
        "Word Count": String(p.word_count ?? 0),
        Title: String(p.title ?? "—"),
      })),
    };
  }

  return {
    id: "rep-overview",
    type: "Tổng quan SEO",
    title: `Báo cáo Tổng quan SEO – ${domain}`,
    generatedAt,
    highlights: [
      { label: "Từ khóa theo dõi", value: Number(data.keywords_count ?? 0) },
      { label: "Trang đã crawl", value: Number(data.crawled_pages_count ?? 0) },
      { label: "Broken Links", value: Number(data.broken_links_count ?? 0) },
      { label: "Index Checks", value: Number(data.index_checks_count ?? 0) },
    ],
    rows: [
      {
        "Hạng mục": "Tổng số từ khóa theo dõi",
        "Giá trị": Number(data.keywords_count ?? 0),
      },
      {
        "Hạng mục": "Tổng số trang đã crawl",
        "Giá trị": Number(data.crawled_pages_count ?? 0),
      },
      {
        "Hạng mục": "Liên kết hỏng (Broken Links)",
        "Giá trị": Number(data.broken_links_count ?? 0),
      },
      {
        "Hạng mục": "Lượt kiểm tra Index (GSC)",
        "Giá trị": Number(data.index_checks_count ?? 0),
      },
    ],
  };
}

export function ReportsPage() {
  const {
    activeProject,
    rankings,
    indexRecords,
    technicalIssues,
    pagespeedMap,
    addToast,
  } = useDemo();

  const hasToken = !!getAuthToken();
  const activeWebsiteId = getActiveApiWebsiteId();
  const isApiMode = hasToken && activeWebsiteId !== null;

  const [dateRange, setDateRange] = useState("30 ngày gần nhất");
  const [selectedReportId, setSelectedReportId] = useState("rep-overview");
  const [apiReportRes, setApiReportRes] = useState<ApiReportResponse | null>(
    null
  );
  const [loadingApi, setLoadingApi] = useState<boolean>(isApiMode);
  const [apiError, setApiError] = useState<string | null>(null);

  const activeTab =
    REPORT_TABS.find((t) => t.id === selectedReportId) || REPORT_TABS[0];

  const fetchReport = useCallback(async () => {
    if (!isApiMode || activeWebsiteId === null) {
      setLoadingApi(false);
      return;
    }
    setLoadingApi(true);
    setApiError(null);
    try {
      const res = await reportsApi.get(activeWebsiteId, activeTab.apiType);
      setApiReportRes(res);
    } catch (err) {
      setApiError(
        err instanceof ApiError
          ? err.message
          : "Không thể tải báo cáo từ Laravel API."
      );
    } finally {
      setLoadingApi(false);
    }
  }, [activeTab.apiType, activeWebsiteId, isApiMode]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const mockReports = useMemo(
    () =>
      buildReportsForProject(
        activeProject,
        rankings,
        indexRecords,
        technicalIssues,
        pagespeedMap[activeProject.id],
        dateRange
      ),
    [
      activeProject,
      rankings,
      indexRecords,
      technicalIssues,
      pagespeedMap,
      dateRange,
    ]
  );

  const activeReport = useMemo(() => {
    if (isApiMode && apiReportRes) {
      return mapApiReportToView(apiReportRes);
    }
    return mockReports.find((r) => r.id === selectedReportId) || mockReports[0];
  }, [apiReportRes, isApiMode, mockReports, selectedReportId]);

  const domainName = isApiMode
    ? apiReportRes?.website.domain || `website-${activeWebsiteId}`
    : activeProject.domain;

  const handleExportCsv = (rep = activeReport) => {
    if (!rep.rows.length) {
      addToast(
        "Không có dữ liệu bảng để xuất",
        "Báo cáo này chưa có dòng chi tiết.",
        "warning"
      );
      return;
    }
    const headers = Object.keys(rep.rows[0]);
    const rows = rep.rows.map((row) =>
      headers.map((h) => (row as Record<string, string | number>)[h])
    );
    downloadCsv(`${rep.id}-${domainName}.csv`, headers, rows);
    addToast(
      "Đã xuất báo cáo CSV",
      `${rep.title} (${rows.length} dòng dữ liệu).`
    );
  };

  const handlePrintOrPdf = (isPdf: boolean) => {
    addToast(
      isPdf ? "Đang mở hộp thoại lưu PDF" : "Đang mở hộp thoại in báo cáo",
      "Trong cửa sổ Print của trình duyệt, chọn 'Save as PDF' để lưu thành tệp PDF.",
      "info"
    );
    setTimeout(() => window.print(), 250);
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            SEO Reports
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Website: <strong>{domainName}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isApiMode && (
            <button
              type="button"
              onClick={fetchReport}
              disabled={loadingApi}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              title="Tải lại"
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", loadingApi && "animate-spin")}
              />
            </button>
          )}
          <div className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900">
            <Calendar className="h-3.5 w-3.5 text-indigo-500" />
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="bg-transparent outline-none"
            >
              <option value="7 ngày gần nhất">7 ngày gần nhất</option>
              <option value="30 ngày gần nhất">30 ngày gần nhất</option>
              <option value="90 ngày gần nhất">90 ngày gần nhất</option>
              <option value="Quý 4 / 2026">Quý 4 / 2026</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => handleExportCsv(activeReport)}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
          >
            <Download className="h-3.5 w-3.5 text-emerald-600" /> Export CSV
          </button>

          <button
            type="button"
            onClick={() => handlePrintOrPdf(false)}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
          >
            <Printer className="h-3.5 w-3.5 text-slate-600 dark:text-slate-300" />{" "}
            Print Report
          </button>

          <button
            type="button"
            onClick={() => handlePrintOrPdf(true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
          >
            <FileDown className="h-3.5 w-3.5" /> Download PDF
          </button>
        </div>
      </div>

      {isApiMode ? (
        <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-md border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 shrink-0" />
            <span>
              Đang tổng hợp báo cáo trực tiếp từ{" "}
              <strong>Laravel Reports API (PostgreSQL)</strong>. Hỗ trợ xuất CSV
              và In / Lưu PDF.
            </span>
          </div>
          <Badge variant="success">Live DB</Badge>
        </div>
      ) : (
        <DemoBanner message="Trang báo cáo tổng hợp trực tiếp từ dữ liệu Mock trong phiên Demo hiện tại. Hỗ trợ xem trước, xuất CSV thực tế và In / Lưu PDF trực tiếp từ trình duyệt." />
      )}

      {apiError && (
        <div className="no-print rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {apiError}
        </div>
      )}

      {/* Flat Horizontal Tabs for 5 Report Types */}
      <div className="no-print flex overflow-x-auto border-b border-slate-200 dark:border-slate-800">
        {REPORT_TABS.map((rep) => {
          const isSel = rep.id === activeReport.id;
          return (
            <button
              key={rep.id}
              type="button"
              onClick={() => setSelectedReportId(rep.id)}
              className={cn(
                "shrink-0 border-b-2 px-4 py-2.5 text-xs font-medium whitespace-nowrap transition-colors",
                isSel
                  ? "border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400"
                  : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              )}
            >
              {rep.label}
            </button>
          );
        })}
      </div>

      {/* Printable Flat Report Container */}
      <section className="print-container overflow-hidden rounded-md border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Badge variant="primary">{activeReport.type}</Badge>
            <Badge variant={isApiMode ? "success" : "demo"}>
              {isApiMode ? "POSTGRESQL LIVE" : "MOCK DATA"}
            </Badge>
          </div>
          <h2 className="mt-2 text-lg font-semibold text-slate-900 dark:text-white">
            {activeReport.title}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Kỳ báo cáo: {dateRange} • {activeReport.generatedAt}
          </p>
        </div>

        <KpiStrip
          className="rounded-none border-x-0 border-t-0"
          items={activeReport.highlights.map((h) => ({
            label: h.label,
            value: h.value,
          }))}
        />

        {loadingApi ? (
          <p className="py-10 text-center text-xs text-slate-500">
            Đang tải dữ liệu báo cáo từ PostgreSQL...
          </p>
        ) : activeReport.rows.length === 0 ? (
          <p className="py-10 text-center text-xs text-slate-500">
            Dự án hiện tại chưa có dữ liệu chi tiết cho loại báo cáo này.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-600 uppercase dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                <tr>
                  {Object.keys(activeReport.rows[0]).map((col) => (
                    <th key={col} className="px-5 py-2.5">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {activeReport.rows.map((row, idx) => (
                  <tr
                    key={idx}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    {Object.values(row).map((val, cIdx) => (
                      <td
                        key={cIdx}
                        className="px-5 py-2.5 text-slate-700 dark:text-slate-200"
                      >
                        {String(val)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
