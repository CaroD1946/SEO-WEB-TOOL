import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, Printer, FileDown, Calendar, RefreshCw, FileBarChart2 } from "lucide-react";
import { useDemo } from "@/context/DemoContext";
import { api } from "@/services/api";
import type { SeoReportTemplate } from "@/types/seo";
import { Badge } from "@/components/ui/Badge";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { KpiStrip } from "@/components/ui/KpiStrip";
import { downloadCsv } from "@/utils/csv";
import { cn } from "@/utils/cn";

const TAB_TO_API_TYPE: Record<string, "overview" | "technical" | "keywords" | "pagespeed" | "content"> = {
  "rep-overview": "overview",
  "rep-technical": "technical",
  "rep-keyword": "keywords",
  "rep-pagespeed": "pagespeed",
  "rep-content": "content",
};

function mapLiveReportResponse(
  tabId: string,
  res: {
    report_type: string;
    generated_at: string;
    website: { id: number; name: string; domain: string };
    data: Record<string, unknown>;
  },
  dateRange: string
): SeoReportTemplate {
  const data = res.data || {};
  const domain = res.website.domain;
  const generatedAt = `PostgreSQL Live • ${new Date(res.generated_at).toLocaleString("vi-VN")}`;

  if (res.report_type === "technical") {
    const pages = (data.crawled_pages as Array<Record<string, unknown>>) || [];
    const broken = (data.broken_links as Array<Record<string, unknown>>) || [];
    return {
      id: tabId,
      type: "Technical SEO Report",
      title: `Báo cáo Technical SEO Audit – ${domain}`,
      description: `Dữ liệu thu thập thật từ Python Crawler và PostgreSQL (${dateRange}).`,
      generatedAt,
      highlights: [
        { label: "Trang đã crawl", value: String(pages.length) },
        { label: "Broken Links", value: String(broken.length) },
        {
          label: "HTTP >= 400",
          value: String(pages.filter((p) => Number(p.http_status ?? 200) >= 400).length),
        },
        {
          label: "Thiếu Meta Desc",
          value: String(pages.filter((p) => !p.meta_description).length),
        },
      ],
      rows:
        broken.length > 0
          ? broken.map((b) => ({
              "URL nguồn": String(b.source_url ?? ""),
              "URL đích": String(b.target_url ?? ""),
              HTTP: String(b.http_status ?? "—"),
              "Loại lỗi": String(b.issue_type ?? "broken_link"),
              "Mức độ": String(b.severity ?? "critical").toUpperCase(),
            }))
          : pages.map((p) => ({
              URL: String(p.url ?? ""),
              HTTP: String(p.http_status ?? "—"),
              Title: String(p.title ?? "(Thiếu Title)"),
              "Meta Description": p.meta_description ? "Có" : "Thiếu",
              Canonical: p.canonical_url ? "Có" : "Thiếu",
            })),
    };
  }

  if (res.report_type === "keywords") {
    const kws = (data.keywords as Array<Record<string, unknown>>) || [];
    return {
      id: tabId,
      type: "Keyword Report",
      title: `Báo cáo Thứ hạng Từ khóa – ${domain}`,
      description: "Danh sách từ khóa đang theo dõi trong PostgreSQL.",
      generatedAt,
      highlights: [
        { label: "Tổng từ khóa", value: String(kws.length) },
        {
          label: "Top 10",
          value: String(kws.filter((k) => Number(k.current_position ?? 999) <= 10).length),
        },
        {
          label: "Mobile",
          value: String(kws.filter((k) => k.device === "mobile").length),
        },
        {
          label: "Desktop",
          value: String(kws.filter((k) => k.device !== "mobile").length),
        },
      ],
      rows: kws.map((k) => ({
        "Từ khóa": String(k.keyword ?? ""),
        Intent: String(k.search_intent ?? "informational"),
        "Vị trí": k.current_position ? `#${k.current_position}` : "—",
        "Search Volume": Number(k.search_volume ?? 0),
        KD: Number(k.keyword_difficulty ?? 0),
        "Thiết bị": String(k.device ?? "desktop"),
      })),
    };
  }

  if (res.report_type === "pagespeed") {
    const reports = (data.reports as Array<Record<string, unknown>>) || [];
    const mob = reports.find((r) => r.strategy === "mobile");
    const desk = reports.find((r) => r.strategy === "desktop");
    return {
      id: tabId,
      type: "PageSpeed Report",
      title: `Báo cáo Hiệu suất PageSpeed – ${domain}`,
      description: "Lịch sử đo Lighthouse & Core Web Vitals từ Google PageSpeed Insights v5.",
      generatedAt,
      highlights: [
        { label: "Performance (Mobile)", value: mob ? `${mob.performance_score}/100` : "—" },
        { label: "Performance (Desktop)", value: desk ? `${desk.performance_score}/100` : "—" },
        { label: "Mobile LCP (ms)", value: mob?.lcp_ms != null ? String(mob.lcp_ms) : "—" },
        { label: "Số lần đo", value: String(reports.length) },
      ],
      rows: reports.map((r) => ({
        URL: String(r.target_url ?? ""),
        "Thiết bị": String(r.strategy ?? "mobile"),
        Performance: `${r.performance_score ?? 0}/100`,
        SEO: `${r.seo_score ?? 0}/100`,
        "LCP (ms)": r.lcp_ms != null ? String(r.lcp_ms) : "—",
        CLS: r.cls != null ? String(r.cls) : "—",
        "Thời điểm": r.measured_at ? new Date(String(r.measured_at)).toLocaleString("vi-VN") : "—",
      })),
    };
  }

  if (res.report_type === "content") {
    const pages = (data.pages as Array<Record<string, unknown>>) || [];
    const avgScore =
      pages.length > 0
        ? Math.round(pages.reduce((acc, p) => acc + Number(p.seo_score ?? 0), 0) / pages.length)
        : 0;
    return {
      id: tabId,
      type: "Content Audit Report",
      title: `Báo cáo Content SEO Audit – ${domain}`,
      description: "Kết quả phân tích On-page SEO từ Python Engine lưu trong PostgreSQL.",
      generatedAt,
      highlights: [
        { label: "Trang đã phân tích", value: String(pages.length) },
        { label: "SEO Score TB", value: pages.length > 0 ? `${avgScore}/100` : "—" },
        { label: "Chuẩn Title", value: "30–65 ký tự" },
        { label: "Chuẩn Heading", value: "1 thẻ H1 duy nhất" },
      ],
      rows: pages.map((p) => ({
        URL: String(p.url ?? ""),
        Title: String(p.title ?? "(Không có)"),
        "Word Count": Number(p.word_count ?? 0),
        "SEO Score": p.seo_score != null ? `${p.seo_score}/100` : "—",
        "Số vấn đề": Number(p.issues_count ?? 0),
      })),
    };
  }

  const website = (data.website as Record<string, unknown>) || {};
  const latestPsi = (data.latest_pagespeed as Record<string, unknown>) || null;
  const kwCount = Number(data.keywords_count ?? 0);
  const crawledCount = Number(data.crawled_pages_count ?? 0);
  const brokenCount = Number(data.broken_links_count ?? 0);
  const indexCount = Number(data.index_checks_count ?? 0);

  return {
    id: tabId,
    type: "SEO Overview Report",
    title: `Báo cáo Tổng quan SEO – ${domain}`,
    description: `Tổng hợp số liệu thực tế từ PostgreSQL (${dateRange}).`,
    generatedAt,
    highlights: [
      { label: "SEO Health Score", value: `${website.seo_score ?? 0}/100` },
      { label: "PageSpeed Perf", value: latestPsi ? `${latestPsi.performance_score}/100` : "—" },
      { label: "Từ khóa theo dõi", value: String(kwCount) },
      { label: "URLs đã kiểm tra Index", value: String(indexCount) },
    ],
    rows: [
      { "Hạng mục": "SEO Health Score", "Giá trị": `${website.seo_score ?? 0}/100`, "Trạng thái": String(website.status ?? "active"), "Nguồn": "PostgreSQL" },
      { "Hạng mục": "Số trang đã crawl", "Giá trị": crawledCount, "Trạng thái": "Python Crawler", "Nguồn": "PostgreSQL" },
      { "Hạng mục": "Broken Links phát hiện", "Giá trị": brokenCount, "Trạng thái": brokenCount === 0 ? "Ổn định" : "Cần xử lý", "Nguồn": "PostgreSQL" },
      { "Hạng mục": "Lượt kiểm tra Index (GSC)", "Giá trị": indexCount, "Trạng thái": "Search Console API", "Nguồn": "PostgreSQL" },
      { "Hạng mục": "Từ khóa đang theo dõi", "Giá trị": kwCount, "Trạng thái": "Rank Tracker", "Nguồn": "PostgreSQL" },
    ],
  };
}

export function ReportsPage() {
  const {
    activeProject,
    isLiveMode,
    setAuthModalOpen,
    addToast,
  } = useDemo();

  const [dateRange, setDateRange] = useState("30 ngày gần nhất");
  const [selectedReportId, setSelectedReportId] = useState("rep-overview");
  const [liveReport, setLiveReport] = useState<SeoReportTemplate | null>(null);
  const [loadingLive, setLoadingLive] = useState(false);

  const reportTabs = useMemo(
    () => [
      { id: "rep-overview", type: "SEO Overview Report" },
      { id: "rep-technical", type: "Technical SEO Report" },
      { id: "rep-keyword", type: "Keyword Report" },
      { id: "rep-pagespeed", type: "PageSpeed Report" },
      { id: "rep-content", type: "Content Audit Report" },
    ],
    []
  );

  const fetchLiveReport = useCallback(async () => {
    if (!isLiveMode || activeProject.id === "0") {
      setLiveReport(null);
      return;
    }
    const apiType = TAB_TO_API_TYPE[selectedReportId] || "overview";
    setLoadingLive(true);
    try {
      const res = await api.reports.get(activeProject.id, apiType);
      setLiveReport(mapLiveReportResponse(selectedReportId, res, dateRange));
    } catch (err) {
      addToast(
        "Lỗi tải báo cáo Live",
        err instanceof Error ? err.message : "Không thể tải báo cáo từ Laravel.",
        "error"
      );
    } finally {
      setLoadingLive(false);
    }
  }, [isLiveMode, activeProject.id, selectedReportId, dateRange, addToast]);

  useEffect(() => {
    void fetchLiveReport();
  }, [fetchLiveReport]);

  const activeReport: SeoReportTemplate | null = isLiveMode ? liveReport : null;

  const handleExportCsv = (rep = activeReport) => {
    if (!rep || !rep.rows.length) {
      addToast("Không có dữ liệu bảng để xuất", "Báo cáo này chưa có dòng chi tiết.", "warning");
      return;
    }
    const headers = Object.keys(rep.rows[0]);
    const rows = rep.rows.map((row) => headers.map((h) => row[h]));
    downloadCsv(`${rep.id}-${activeProject.domain}.csv`, headers, rows);
    addToast(
      "Đã xuất báo cáo CSV",
      `${rep.title} (${rows.length} dòng từ PostgreSQL).`
    );
  };

  const handlePrintOrPdf = (isPdf: boolean) => {
    if (!activeReport) return;
    const prevTitle = document.title;
    document.title = `${activeReport.id}-${activeProject.domain}`;
    addToast(
      isPdf ? "Đang mở hộp thoại lưu PDF" : "Đang mở hộp thoại in báo cáo",
      "Trong cửa sổ Print của trình duyệt, chọn 'Save as PDF' để lưu thành tệp PDF.",
      "info"
    );
    setTimeout(() => {
      window.print();
      document.title = prevTitle;
    }, 250);
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            SEO Reports
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Website: <strong>{activeProject.domain}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isLiveMode && (
            <button
              type="button"
              disabled={loadingLive}
              onClick={() => void fetchLiveReport()}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", loadingLive && "animate-spin")} />
              Làm mới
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
            <Printer className="h-3.5 w-3.5 text-slate-600 dark:text-slate-300" /> Print Report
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

      <DemoBanner
        message="Báo cáo tổng hợp cần đăng nhập tài khoản để truy xuất dữ liệu đã lưu từ PostgreSQL (không dùng mẫu báo cáo giả)."
        liveMessage="Báo cáo được truy vấn trực tiếp từ endpoint `/api/websites/{id}/reports` trên PostgreSQL và hỗ trợ Export CSV / In PDF."
      />

      {/* Flat Horizontal Tabs for 5 Report Types */}
      <div className="no-print flex overflow-x-auto border-b border-slate-200 dark:border-slate-800">
        {reportTabs.map((rep) => {
          const isSel = rep.id === selectedReportId;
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
              {rep.type}
            </button>
          );
        })}
      </div>

      {/* Printable Flat Report Container */}
      {!activeReport ? (
        <div className="rounded-md border border-dashed border-slate-300 bg-white py-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <FileBarChart2 className="mx-auto h-9 w-9 text-indigo-500" />
          <p className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-100">
            {isLiveMode
              ? activeProject.id === "0"
                ? "Hãy thêm ít nhất 1 website trong My Projects để tạo báo cáo"
                : "Đang tải báo cáo từ PostgreSQL..."
              : "Đăng nhập để xem và xuất báo cáo SEO từ PostgreSQL"}
          </p>
          {!isLiveMode && (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="mt-3 rounded-md bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
            >
              Đăng nhập tài khoản →
            </button>
          )}
        </div>
      ) : (
      <section className="print-container overflow-hidden rounded-md border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Badge variant="primary">{activeReport.type}</Badge>
            <Badge variant="success">LIVE POSTGRESQL</Badge>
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

        {activeReport.rows.length === 0 ? (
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
                  <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    {Object.values(row).map((val, cIdx) => (
                      <td key={cIdx} className="px-5 py-2.5 text-slate-700 dark:text-slate-200">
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
      )}
    </div>
  );
}
