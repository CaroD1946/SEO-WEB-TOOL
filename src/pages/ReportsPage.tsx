import { useMemo, useState } from "react";
import { Download, Printer, Eye, FileDown, Calendar } from "lucide-react";
import { useDemo } from "@/context/DemoContext";
import { buildReportsForProject } from "@/mock/reports";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { downloadCsv } from "@/utils/csv";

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
    <div className="space-y-5">
      <DemoBanner message="Trang báo cáo tổng hợp trực tiếp từ dữ liệu Mock trong phiên Demo hiện tại. Hỗ trợ xem trước, xuất CSV thực tế và In / Lưu PDF trực tiếp từ trình duyệt." />

      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            SEO Reports – Báo cáo Tổng hợp
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Website: <strong>{activeProject.domain}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900">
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
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
          >
            <Download className="h-4 w-4 text-emerald-600" /> Export CSV
          </button>

          <button
            type="button"
            onClick={() => handlePrintOrPdf(false)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
          >
            <Printer className="h-4 w-4 text-slate-600 dark:text-slate-300" /> Print Report
          </button>

          <button
            type="button"
            onClick={() => handlePrintOrPdf(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <FileDown className="h-4 w-4" /> Download PDF
          </button>
        </div>
      </div>

      {/* 5 Report Selector Cards */}
      <div className="no-print grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {reports.map((rep) => {
          const isSel = rep.id === activeReport.id;
          return (
            <button
              key={rep.id}
              type="button"
              onClick={() => setSelectedReportId(rep.id)}
              className={`rounded-xl border p-3.5 text-left transition-all ${
                isSel
                  ? "border-indigo-500 bg-indigo-50/70 shadow-xs dark:border-indigo-500 dark:bg-indigo-950/50"
                  : "border-slate-200 bg-white hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  {rep.type}
                </span>
                <Eye className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
              </div>
              <p className="mt-1 line-clamp-2 text-[11px] text-slate-500 dark:text-slate-400">
                {rep.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* Printable Report Preview */}
      <Card className="print-container">
        <CardHeader>
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="primary">{activeReport.type}</Badge>
              <Badge variant="demo">MOCK DATA</Badge>
            </div>
            <CardTitle className="mt-2 text-lg">{activeReport.title}</CardTitle>
            <p className="mt-0.5 text-xs text-slate-500">
              Kỳ báo cáo: {dateRange} • {activeReport.generatedAt}
            </p>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {activeReport.highlights.map((h) => (
              <div
                key={h.label}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/50"
              >
                <p className="text-[11px] font-medium text-slate-500">{h.label}</p>
                <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                  {h.value}
                </p>
              </div>
            ))}
          </div>

          {activeReport.rows.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500">
              Dự án hiện tại chưa có dữ liệu chi tiết cho loại báo cáo này.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600 uppercase dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300">
                  <tr>
                    {Object.keys(activeReport.rows[0]).map((col) => (
                      <th key={col} className="px-4 py-3">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {activeReport.rows.map((row, idx) => (
                    <tr key={idx}>
                      {Object.values(row).map((val, cIdx) => (
                        <td key={cIdx} className="px-4 py-2.5 text-slate-700 dark:text-slate-200">
                          {String(val)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
