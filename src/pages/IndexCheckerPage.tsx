import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { EChartsOption } from "echarts";
import {
  Search,
  Download,
  ListPlus,
  Play,
  Loader2,
  Eye,
  Trash2,
  Link2,
  CheckCircle2,
} from "lucide-react";
import { useDemo } from "@/context/DemoContext";
import { api, type PublicIndexCheckResponse } from "@/services/api";
import { mapIndexCheck } from "@/services/mappers";
import type { IndexedUrlRecord, IndexStatus } from "@/types/seo";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { KpiStrip } from "@/components/ui/KpiStrip";
import { EChartBox } from "@/components/charts/EChartBox";
import { downloadCsv } from "@/utils/csv";

const ALL_STATUSES: IndexStatus[] = [
  "Indexed",
  "Not Indexed",
  "Crawled – Currently Not Indexed",
  "Discovered – Currently Not Indexed",
  "Blocked by Robots.txt",
  "Noindex",
  "Error",
  "Unknown",
];

function getStatusBadgeVariant(status: IndexStatus) {
  if (status === "Indexed") return "success" as const;
  if (status === "Error") return "error" as const;
  if (status === "Blocked by Robots.txt" || status === "Noindex") return "warning" as const;
  if (status === "Unknown") return "default" as const;
  return "info" as const;
}

export function IndexCheckerPage() {
  const {
    activeProject,
    indexRecords,
    addIndexRecords,
    deleteIndexRecord,
    refreshLiveProjectData,
    isLiveMode,
    gscConnected,
    liveQuotaRemaining,
    addToast,
    theme,
  } = useDemo();

  const [searchParams, setSearchParams] = useSearchParams();
  const [singleUrl, setSingleUrl] = useState("");
  const [bulkText, setBulkText] = useState("");
  const [bulkOpen, setBulkOpen] = useState(false);
  const [checking, setChecking] = useState(false);
  const [connectingGsc, setConnectingGsc] = useState(false);
  const [publicResults, setPublicResults] = useState<IndexedUrlRecord[]>([]);
  const [publicDetailsMap, setPublicDetailsMap] = useState<Record<string, PublicIndexCheckResponse>>({});

  useEffect(() => {
    if (searchParams.get("gsc") === "connected") {
      addToast("Đã liên kết Google Search Console", "Bạn có thể kiểm tra Index URL thật ngay bây giờ.");
      searchParams.delete("gsc");
      setSearchParams(searchParams, { replace: true });
      if (isLiveMode) {
        void refreshLiveProjectData(activeProject.id);
      }
    }
  }, [searchParams, setSearchParams, addToast, isLiveMode, refreshLiveProjectData, activeProject.id]);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [inspectItem, setInspectItem] = useState<IndexedUrlRecord | null>(null);

  const projectRecords = useMemo(
    () =>
      isLiveMode
        ? indexRecords.filter((r) => r.projectId === activeProject.id)
        : publicResults,
    [isLiveMode, indexRecords, activeProject.id, publicResults]
  );

  const summary = useMemo(() => {
    const total = projectRecords.length;
    const indexed = projectRecords.filter((r) => r.indexStatus === "Indexed").length;
    const errors = projectRecords.filter((r) => r.indexStatus === "Error").length;
    const unknown = projectRecords.filter((r) => r.indexStatus === "Unknown").length;
    const notIndexed = total - indexed - errors - unknown;
    return { total, indexed, notIndexed, errors, unknown };
  }, [projectRecords]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projectRecords.filter((r) => {
      if (statusFilter !== "ALL" && r.indexStatus !== statusFilter) return false;
      if (
        q &&
        !r.url.toLowerCase().includes(q) &&
        !r.coverageState.toLowerCase().includes(q) &&
        !r.issue.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [projectRecords, statusFilter, search]);

  const isDark = theme === "dark";

  const donutOption: EChartsOption = useMemo(
    () => ({
      tooltip: { trigger: "item" },
      series: [
        {
          type: "pie",
          radius: ["56%", "84%"],
          label: { show: false },
          data: [
            { value: summary.indexed, name: "Indexed", itemStyle: { color: "#16a34a" } },
            { value: summary.notIndexed, name: "Not Indexed / Excluded", itemStyle: { color: "#2563eb" } },
            { value: summary.errors, name: "Errors", itemStyle: { color: "#dc2626" } },
            { value: summary.unknown, name: "Unknown", itemStyle: { color: isDark ? "#475569" : "#94a3b8" } },
          ],
        },
      ],
    }),
    [summary, isDark]
  );

  const handleConnectGsc = async () => {
    setConnectingGsc(true);
    try {
      const res = await api.gsc.redirect();
      window.location.href = res.auth_url;
    } catch (err) {
      addToast(
        "Lỗi kết nối Google Search Console",
        err instanceof Error ? err.message : "Không thể tạo liên kết OAuth.",
        "error"
      );
      setConnectingGsc(false);
    }
  };

  const mapPublicToRecord = (res: PublicIndexCheckResponse): IndexedUrlRecord => {
    const http = res.signals.http_status ?? null;
    let indexStatus: IndexStatus = "Unknown";
    if (res.google_serp.serp_checked) {
      indexStatus = res.google_serp.indexed_on_google ? "Indexed" : "Not Indexed";
    } else if (res.blocked_reason?.includes("robots.txt")) {
      indexStatus = "Blocked by Robots.txt";
    } else if (res.blocked_reason?.includes("Noindex")) {
      indexStatus = "Noindex";
    } else if (http && http >= 400) {
      indexStatus = "Error";
    } else if (res.is_indexable) {
      indexStatus = "Unknown";
    }
    return {
      id: `pub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      projectId: "0",
      url: res.url,
      indexStatus,
      httpStatus: http || 0,
      lastCrawl: new Date().toLocaleString("vi-VN"),
      coverageState: res.google_serp.serp_checked
        ? res.google_serp.indexed_on_google
          ? `Có trên Google Search (${res.google_serp.results_count ?? 1}+ kết quả)`
          : "Chưa thấy kết quả site: trên Google"
        : res.is_indexable
          ? "Indexable (HTTP 200 & không chặn noindex/robots)"
          : res.blocked_reason || "Bị chặn lập chỉ mục",
      issue: res.blocked_reason || (res.google_serp.serp_checked ? "—" : "Cần GSC hoặc Serper API để xác nhận đã lên Google"),
    };
  };

  const handleSingleCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = singleUrl.trim();
    if (!raw) {
      addToast("Chưa nhập URL", "Vui lòng nhập đường dẫn cần kiểm tra.", "warning");
      return;
    }
    const normalized = raw.startsWith("http")
      ? raw
      : isLiveMode
        ? `https://${activeProject.domain}${raw.startsWith("/") ? raw : `/${raw}`}`
        : `https://${raw}`;

    if (!isLiveMode) {
      setChecking(true);
      try {
        const res = await api.publicTools.indexCheck({ url: normalized });
        const rec = mapPublicToRecord(res);
        setPublicResults((prev) => [rec, ...prev]);
        setPublicDetailsMap((prev) => ({ ...prev, [rec.id]: res }));
        setSingleUrl("");
        addToast("Đã kiểm tra Indexability thật", `${res.url} → ${rec.coverageState}`);
      } catch (err) {
        addToast("Lỗi kiểm tra URL", err instanceof Error ? err.message : "Không thể kiểm tra URL.", "error");
      } finally {
        setChecking(false);
      }
      return;
    }

    if (!gscConnected) {
      addToast("Chưa liên kết Google Search Console", "Nhấn 'Kết nối Google Search Console' trước khi kiểm tra qua GSC.", "warning");
      return;
    }

    setChecking(true);
    try {
      const res = await api.indexChecks.inspect(activeProject.id, { urls: [normalized] });
      const mapped = res.results.map(mapIndexCheck);
      addIndexRecords(mapped);
      await refreshLiveProjectData(activeProject.id);
      setSingleUrl("");
      addToast(
        "Đã kiểm tra GSC URL Inspection",
        `${normalized} → ${mapped[0]?.indexStatus || "OK"} (Còn ${res.daily_quota_remaining}/2000 lượt hôm nay)`
      );
    } catch (err) {
      addToast(
        "Lỗi Google URL Inspection",
        err instanceof Error ? err.message : "Không thể kiểm tra URL.",
        "error"
      );
    } finally {
      setChecking(false);
    }
  };

  const handleBulkCheck = async () => {
    const lines = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 20);
    if (lines.length === 0) {
      addToast("Danh sách trống", "Hãy nhập mỗi dòng 1 URL để kiểm tra hàng loạt.", "warning");
      return;
    }
    const normalizedList = lines.map((line) =>
      line.startsWith("http")
        ? line
        : isLiveMode
          ? `https://${activeProject.domain}${line.startsWith("/") ? line : `/${line}`}`
          : `https://${line}`
    );

    if (!isLiveMode) {
      setChecking(true);
      try {
        const settled = await Promise.all(
          normalizedList.slice(0, 10).map((url) => api.publicTools.indexCheck({ url }))
        );
        const mapped = settled.map((res) => {
          const rec = mapPublicToRecord(res);
          setPublicDetailsMap((prev) => ({ ...prev, [rec.id]: res }));
          return rec;
        });
        setPublicResults((prev) => [...mapped, ...prev]);
        setBulkOpen(false);
        setBulkText("");
        addToast("Hoàn tất Bulk Check thật", `Đã kiểm tra ${mapped.length} URLs.`);
      } catch (err) {
        addToast("Lỗi Bulk Check", err instanceof Error ? err.message : "Không thể kiểm tra danh sách URL.", "error");
      } finally {
        setChecking(false);
      }
      return;
    }

    if (!gscConnected) {
      addToast("Chưa liên kết Google Search Console", "Nhấn 'Kết nối Google Search Console' trước.", "warning");
      return;
    }

    setChecking(true);
    try {
      const res = await api.indexChecks.inspect(activeProject.id, { urls: normalizedList });
      const mapped = res.results.map(mapIndexCheck);
      addIndexRecords(mapped);
      await refreshLiveProjectData(activeProject.id);
      setBulkOpen(false);
      setBulkText("");
      addToast(
        "Hoàn tất Bulk Check GSC",
        `Đã kiểm tra ${mapped.length} URLs (Còn ${res.daily_quota_remaining}/2000 lượt hôm nay).`
      );
    } catch (err) {
      addToast(
        "Lỗi Bulk Inspection",
        err instanceof Error ? err.message : "Không thể kiểm tra danh sách URL.",
        "error"
      );
    } finally {
      setChecking(false);
    }
  };

  const handleExportCsv = () => {
    downloadCsv(
      `index-checker-demo-${activeProject.domain}.csv`,
      ["URL", "Index Status", "HTTP Status", "Last Crawl", "Coverage State", "Issue"],
      filtered.map((r) => [
        r.url,
        r.indexStatus,
        r.httpStatus,
        r.lastCrawl,
        r.coverageState,
        r.issue,
      ])
    );
    addToast("Đã xuất tệp CSV", `Đã tải xuống ${filtered.length} dòng dữ liệu mô phỏng.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Index Checker
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {isLiveMode
              ? `Dự án: ${activeProject.domain} • Kiểm tra bằng Google Search Console URL Inspection API`
              : "Kiểm tra Indexability (HTTP Status, robots.txt, Meta Noindex, Canonical & Google site:) cho URL bất kỳ"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isLiveMode && (
            gscConnected ? (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                GSC Connected ({liveQuotaRemaining ?? 2000}/2000)
              </span>
            ) : (
              <button
                type="button"
                disabled={connectingGsc}
                onClick={() => void handleConnectGsc()}
                className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {connectingGsc ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Link2 className="h-3.5 w-3.5" />}
                Kết nối Google Search Console
              </button>
            )
          )}
          <button
            type="button"
            onClick={() => setBulkOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <ListPlus className="h-3.5 w-3.5 text-indigo-600" />
            Bulk URL Input
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5 text-emerald-600" />
            Export CSV
          </button>
        </div>
      </div>

      <DemoBanner
        message="Kiểm tra Indexability kỹ thuật & truy vấn site: trên Google cho bất kỳ URL nào. Đăng nhập tài khoản để dùng Google Search Console URL Inspection API."
        liveMessage="Kết nối Google Search Console URL Inspection API thật (OAuth 2.0, giới hạn Quota Guard 2.000 lượt/ngày/website)."
      />

      {/* Unified Summary Strip + Donut */}
      <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-md border border-slate-200 bg-white lg:grid-cols-12 lg:divide-x lg:divide-y-0 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
        <div className="lg:col-span-9">
          <KpiStrip
            className="rounded-none border-0"
            items={[
              { label: "Total URLs", value: summary.total },
              { label: "Indexed", value: summary.indexed, trendTone: "positive", trend: "Đã lập chỉ mục" },
              { label: "Not Indexed", value: summary.notIndexed, trendTone: "neutral", trend: "Loại trừ / Chờ" },
              { label: "Errors", value: summary.errors, trendTone: "negative", trend: "Lỗi 4xx/5xx" },
              { label: "Unknown", value: summary.unknown, trendTone: "neutral", trend: "Chưa có dữ liệu" },
            ]}
          />
        </div>
        <div className="flex items-center justify-center p-2 lg:col-span-3">
          <EChartBox option={donutOption} height={96} />
        </div>
      </div>

      {/* Unified URL Inspection Section */}
      <section className="overflow-hidden rounded-md border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {/* Single URL Check Form */}
        <form
          onSubmit={handleSingleCheck}
          className="flex flex-col gap-2.5 border-b border-slate-200 px-5 py-3.5 sm:flex-row dark:border-slate-800"
        >
          <input
            type="text"
            value={singleUrl}
            onChange={(e) => setSingleUrl(e.target.value)}
            placeholder={
              isLiveMode
                ? `Nhập URL thuộc ${activeProject.domain} cần kiểm tra GSC`
                : "Nhập URL bất kỳ cần kiểm tra Index (vd: https://carodlibrary.id.vn)"
            }
            className="flex-1 rounded-md border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-sm outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800"
          />
          <button
            type="submit"
            disabled={checking}
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-indigo-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {checking ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> {isLiveMode ? "Đang gọi GSC API..." : "Đang mô phỏng..."}
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" /> {isLiveMode ? "Kiểm tra URL (GSC)" : "Kiểm tra URL (Mock)"}
              </>
            )}
          </button>
        </form>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm URL hoặc vấn đề..."
                className="w-56 rounded-md border border-slate-200 bg-slate-50/70 py-1.5 pr-3 pl-8 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="ALL">Tất cả trạng thái ({ALL_STATUSES.length})</option>
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <span className="text-xs text-slate-500">{filtered.length} URLs phù hợp</span>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 border-b border-slate-200 bg-slate-50/90 text-[11px] font-semibold text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/60">
              <tr>
                <th className="px-5 py-2.5">URL</th>
                <th className="px-3 py-2.5">Index Status</th>
                <th className="px-3 py-2.5 text-center">HTTP</th>
                <th className="px-3 py-2.5">Last Crawl</th>
                <th className="px-3 py-2.5">Coverage State</th>
                <th className="px-3 py-2.5">Issue</th>
                <th className="px-5 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-slate-500">
                    Không có URL nào khớp bộ lọc hiện tại.
                  </td>
                </tr>
              ) : (
                filtered.map((rec) => (
                  <tr key={rec.id} className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="max-w-[260px] truncate px-5 py-2.5 font-mono text-xs font-medium text-slate-800 dark:text-slate-200" title={rec.url}>
                      {rec.url}
                    </td>
                    <td className="px-3 py-2.5">
                      <Badge variant={getStatusBadgeVariant(rec.indexStatus)}>
                        {rec.indexStatus}
                      </Badge>
                    </td>
                    <td className="px-3 py-2.5 text-center font-mono text-xs font-semibold tabular-nums">
                      <span
                        className={
                          rec.httpStatus >= 400
                            ? "text-rose-600"
                            : rec.httpStatus >= 300
                              ? "text-amber-600"
                              : "text-emerald-600"
                        }
                      >
                        {rec.httpStatus}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-500">{rec.lastCrawl}</td>
                    <td className="px-3 py-2.5 text-xs text-slate-700 dark:text-slate-300">
                      {rec.coverageState}
                    </td>
                    <td className="max-w-[220px] truncate px-3 py-2.5 text-xs text-slate-500" title={rec.issue}>
                      {rec.issue}
                    </td>
                    <td className="px-5 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setInspectItem(rec)}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
                          title="Xem chi tiết"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (isLiveMode) {
                              deleteIndexRecord(rec.id);
                            } else {
                              setPublicResults((prev) => prev.filter((item) => item.id !== rec.id));
                            }
                            addToast("Đã xóa dòng kiểm tra", rec.url, "info");
                          }}
                          className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          title="Xóa"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bulk Modal */}
      <Modal
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        title="Bulk URL Input"
        subtitle={
          isLiveMode
            ? "Nhập tối đa 20 URL (mỗi dòng 1 URL) để kiểm tra qua Google Search Console."
            : "Nhập tối đa 10 URL (mỗi dòng 1 URL) để kiểm tra Indexability thật."
        }
      >
        <div className="space-y-4">
          <textarea
            rows={7}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder={`https://carodlibrary.id.vn/\nhttps://carodlibrary.id.vn/seo-checker`}
            className="w-full rounded-md border border-slate-200 p-3 font-mono text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setBulkOpen(false)}
              className="rounded-md border border-slate-200 px-3.5 py-1.5 text-xs font-medium dark:border-slate-700"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={handleBulkCheck}
              disabled={checking}
              className="rounded-md bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {checking ? "Đang kiểm tra..." : "Chạy Bulk Check"}
            </button>
          </div>
        </div>
      </Modal>

      {/* Detail Modal */}
      <Modal
        open={!!inspectItem}
        onClose={() => setInspectItem(null)}
        title="Chi tiết kiểm tra URL"
        subtitle={inspectItem?.url}
      >
        {inspectItem && (
          <div className="space-y-3 text-xs">
            <div className="flex items-center gap-2">
              <Badge variant={getStatusBadgeVariant(inspectItem.indexStatus)}>
                {inspectItem.indexStatus}
              </Badge>
              <Badge variant="info">
                {isLiveMode ? "Google Search Console" : "Live Indexability Check"}
              </Badge>
            </div>
            {publicDetailsMap[inspectItem.id] && (
              <div className="space-y-1.5 rounded border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/60">
                <p>
                  HTTPS:{" "}
                  <strong>{publicDetailsMap[inspectItem.id].signals.https ? "Có" : "Không"}</strong>{" "}
                  • Meta Robots:{" "}
                  <strong>{publicDetailsMap[inspectItem.id].signals.meta_robots || "index, follow"}</strong>
                </p>
                {publicDetailsMap[inspectItem.id].signals.canonical && (
                  <p className="truncate">
                    Canonical: <code className="text-[11px]">{publicDetailsMap[inspectItem.id].signals.canonical}</code>
                  </p>
                )}
                {publicDetailsMap[inspectItem.id].google_serp.serp_checked && (
                  <p>
                    Google Search <code>{publicDetailsMap[inspectItem.id].google_serp.query}</code>:{" "}
                    <strong>
                      {publicDetailsMap[inspectItem.id].google_serp.indexed_on_google
                        ? "Đã xuất hiện trên Google"
                        : "Chưa thấy trên kết quả tìm kiếm"}
                    </strong>
                  </p>
                )}
              </div>
            )}
            <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800">
              <p><strong>HTTP Status:</strong> {inspectItem.httpStatus}</p>
              <p><strong>Coverage State:</strong> {inspectItem.coverageState}</p>
              <p><strong>Last Crawl:</strong> {inspectItem.lastCrawl}</p>
              <p><strong>Canonical URL:</strong> {inspectItem.canonicalUrl || "Chưa xác định"}</p>
              <p><strong>Ghi chú / Vấn đề:</strong> {inspectItem.issue}</p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
