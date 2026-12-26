import { useMemo, useState } from "react";
import { Download, Printer, FileDown, Calendar } from "lucide-react";
import { useDemo } from "@/context/DemoContext";
import { buildReportsForProject } from "@/mock/reports";
import { Badge } from "@/components/ui/Badge";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { KpiStrip } from "@/components/ui/KpiStrip";
import { downloadCsv } from "@/utils/csv";
import { cn } from "@/utils/cn";

export function ReportsPage() {
  const {
    activeProject,
    rankings,
    indexRecords,
    technicalIssues,
    pagespeedMap,
    addToast,
  } = useDemo();

  const [dateRange, setDateRange] = useState("30 ngày gần nhất");
  const [selectedReportId, setSelectedReportId] = useState("rep-overview");

  const reports = useMemo(
    () =>
      buildReportsForProject(
        activeProject,
        rankings,
        indexRecords,
        technicalIssues,
        pagespeedMap[activeProject.id],
        dateRange
      ),
    [activeProject, rankings, indexRecords, technicalIssues, pagespeedMap, dateRange]
  );

  const activeReport =
    reports.find((r) => r.id === selectedReportId) || reports[0];

  const handleExportCsv = (rep = activeReport) => {
    if (!rep.rows.length) {
      addToast("Không có dữ liệu bảng để xuất", "Báo cáo này chưa có dòng chi tiết.", "warning");
      return;
    }
    const headers = Object.keys(rep.rows[0]);
    const rows = rep.rows.map((row) => headers.map((h) => row[h]));
    downloadCsv(`${rep.id}-${activeProject.domain}.csv`, headers, rows);
    addToast("Đã xuất báo cáo CSV", `${rep.title} (${rows.length} dòng Mock Data).`);
  };

  const handlePrintOrPdf = (isPdf: boolean) => {
    addToast(
      isPdf ? "Đang mở hộp thoại lưu PDF" : "Đang mở hộp thoại in báo cáo",
      "Trong cửa sổ Print của trình duyệt, chọn 'Save as PDF' để lưu thành tệp PDF hoàn toàn ở Frontend.",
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
            Website: <strong>{activeProject.domain}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
        message="Trang báo cáo tổng hợp trực tiếp từ dữ liệu Mock trong phiên Demo hiện tại. Hỗ trợ xem trước, xuất CSV thực tế và In / Lưu PDF trực tiếp từ trình duyệt."
        liveMessage="Báo cáo được tổng hợp trực tiếp từ PostgreSQL (Overview, Technical SEO, Keywords, PageSpeed, Content Audit) và hỗ trợ xuất CSV / In PDF."
      />

      {/* Flat Horizontal Tabs for 5 Report Types */}
      <div className="no-print flex overflow-x-auto border-b border-slate-200 dark:border-slate-800">
        {reports.map((rep) => {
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
              {rep.type}
            </button>
          );
        })}
      </div>

      {/* Printable Flat Report Container */}
      <section className="print-container overflow-hidden rounded-md border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Badge variant="primary">{activeReport.type}</Badge>
            <Badge variant="demo">MOCK DATA</Badge>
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
    </div>
  );
}
