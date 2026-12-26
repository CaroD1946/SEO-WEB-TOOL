import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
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
  RefreshCw,
} from "lucide-react";
import { useDemo } from "@/context/DemoContext";
import { mockInspectUrl } from "@/mock/indexing";
import {
  ApiError,
  authApi,
  getActiveApiWebsiteId,
  getAuthToken,
  gscApi,
  indexCheckApi,
  websitesApi,
} from "@/services/api";
import type { ApiIndexCheck, ApiIndexCheckResponse, ApiWebsite } from "@/types/api";
import type { IndexedUrlRecord, IndexStatus } from "@/types/seo";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { KpiStrip } from "@/components/ui/KpiStrip";
import { EChartBox } from "@/components/charts/EChartBox";
import { downloadCsv } from "@/utils/csv";
import { cn } from "@/utils/cn";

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
  if (status === "Blocked by Robots.txt" || status === "Noindex")
    return "warning" as const;
  if (status === "Unknown") return "default" as const;
  return "info" as const;
}

function normalizeVerdict(verdict?: string | null): IndexStatus {
  if (!verdict) return "Unknown";
  const matched = ALL_STATUSES.find(
    (s) => s.toLowerCase() === verdict.toLowerCase()
  );
  if (matched) return matched;
  if (verdict.toUpperCase() === "PASS") return "Indexed";
  if (verdict.toUpperCase() === "FAIL") return "Not Indexed";
  return "Unknown";
}

function mapApiIndexToRecord(item: ApiIndexCheck): IndexedUrlRecord {
  return {
    id: String(item.id),
    projectId: String(item.website_id),
    url: item.checked_url,
    indexStatus: normalizeVerdict(item.verdict),
    httpStatus: item.http_status ?? 200,
    lastCrawl: item.last_crawl_time
      ? new Date(item.last_crawl_time).toLocaleString("vi-VN")
      : "Chưa crawl",
    coverageState: item.coverage_state || "—",
    issue: item.issue_detail || "Không có vấn đề",
  };
}

export function IndexCheckerPage() {
  const {
    activeProject,
    indexRecords,
    addIndexRecords,
    deleteIndexRecord,
    addToast,
    theme,
  } = useDemo();

  const location = useLocation();
  const hasToken = !!getAuthToken();
  const activeWebsiteId = getActiveApiWebsiteId();
  const isApiMode = hasToken && activeWebsiteId !== null;

  const [apiWebsite, setApiWebsite] = useState<ApiWebsite | null>(null);
  const [gscConnected, setGscConnected] = useState(false);
  const [apiData, setApiData] = useState<ApiIndexCheckResponse | null>(null);
  const [loadingApi, setLoadingApi] = useState<boolean>(isApiMode);
  const [apiError, setApiError] = useState<string | null>(null);
  const [connectingGsc, setConnectingGsc] = useState(false);

  const [singleUrl, setSingleUrl] = useState("");
  const [bulkText, setBulkText] = useState("");
  const [bulkOpen, setBulkOpen] = useState(false);
  const [checking, setChecking] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [inspectItem, setInspectItem] = useState<IndexedUrlRecord | null>(null);

  const fetchIndexChecks = useCallback(async () => {
    if (!isApiMode || activeWebsiteId === null) {
      setLoadingApi(false);
      return;
    }
    setLoadingApi(true);
    setApiError(null);
    try {
      const [meRes, site, checksRes] = await Promise.all([
        authApi.me(),
        websitesApi.get(activeWebsiteId),
        indexCheckApi.list(activeWebsiteId),
      ]);
      setGscConnected(meRes.gsc_connected);
      setApiWebsite(site);
      setApiData(checksRes);
    } catch (err) {
      setApiError(
        err instanceof ApiError
          ? err.message
          : "Không thể tải dữ liệu Index Checker từ Laravel API."
      );
    } finally {
      setLoadingApi(false);
    }
  }, [activeWebsiteId, isApiMode]);

  useEffect(() => {
    fetchIndexChecks();
  }, [fetchIndexChecks]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get("gsc") === "connected") {
      addToast(
        "Đã kết nối Google Search Console",
        "Bạn có thể bắt đầu kiểm tra trạng thái Index URL thật."
      );
    }
  }, [addToast, location.search]);

  const projectRecords = useMemo(() => {
    if (isApiMode) {
      return (apiData?.data || []).map(mapApiIndexToRecord);
    }
    return indexRecords.filter((r) => r.projectId === activeProject.id);
  }, [activeProject.id, apiData, indexRecords, isApiMode]);

  const summary = useMemo(() => {
    if (isApiMode && apiData) {
      return {
        total: apiData.summary.total_urls,
        indexed: apiData.summary.indexed,
        notIndexed: apiData.summary.not_indexed,
        errors: apiData.summary.errors,
        unknown: apiData.summary.unknown,
      };
    }
    const total = projectRecords.length;
    const indexed = projectRecords.filter(
      (r) => r.indexStatus === "Indexed"
    ).length;
    const errors = projectRecords.filter((r) => r.indexStatus === "Error").length;
    const unknown = projectRecords.filter(
      (r) => r.indexStatus === "Unknown"
    ).length;
    const notIndexed = total - indexed - errors - unknown;
    return { total, indexed, notIndexed, errors, unknown };
  }, [apiData, isApiMode, projectRecords]);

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
    setApiError(null);
    try {
      const { auth_url } = await gscApi.getRedirectUrl();
      window.location.href = auth_url;
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Không thể lấy đường dẫn xác thực Google Search Console.";
      setApiError(msg);
      addToast("Lỗi kết nối GSC", msg, "error");
      setConnectingGsc(false);
    }
  };

  const normalizeInputUrl = (raw: string): string => {
    const domain = isApiMode
      ? apiWebsite?.domain || ""
      : activeProject.domain;
    const base = isApiMode && apiWebsite?.base_url ? apiWebsite.base_url : `https://${domain}`;
    if (/^https?:\/\//i.test(raw)) return raw;
    return `${base.replace(/\/+$/, "")}${raw.startsWith("/") ? raw : `/${raw}`}`;
  };

  const handleSingleCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = singleUrl.trim();
    if (!raw) {
      addToast("Chưa nhập URL", "Vui lòng nhập đường dẫn cần kiểm tra.", "warning");
      return;
    }
    const normalized = normalizeInputUrl(raw);

    if (isApiMode && activeWebsiteId !== null) {
      setChecking(true);
      setApiError(null);
      try {
        await indexCheckApi.inspect(activeWebsiteId, { urls: [normalized] });
        setSingleUrl("");
        addToast("Đã kiểm tra Index URL", normalized);
        await fetchIndexChecks();
      } catch (err) {
        const msg =
          err instanceof ApiError
            ? err.message
            : "Kiểm tra URL thất bại.";
        setApiError(msg);
        addToast("Lỗi kiểm tra GSC", msg, "error");
      } finally {
        setChecking(false);
      }
      return;
    }

    setChecking(true);
    setTimeout(() => {
      const record = mockInspectUrl(activeProject.id, normalized);
      addIndexRecords([record]);
      setChecking(false);
      setSingleUrl("");
      addToast("Đã kiểm tra URL (Mô phỏng)", `${record.url} → ${record.indexStatus}`);
    }, 550);
  };

  const handleBulkCheck = async () => {
    const lines = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 50);
    if (lines.length === 0) {
      addToast("Danh sách trống", "Hãy nhập mỗi dòng 1 URL để kiểm tra hàng loạt.", "warning");
      return;
    }

    const urls = lines.map(normalizeInputUrl);

    if (isApiMode && activeWebsiteId !== null) {
      setChecking(true);
      setApiError(null);
      try {
        await indexCheckApi.inspect(activeWebsiteId, { urls });
        setBulkOpen(false);
        setBulkText("");
        addToast("Hoàn tất Bulk Check GSC", `Đã kiểm tra ${urls.length} URLs.`);
        await fetchIndexChecks();
      } catch (err) {
        const msg =
          err instanceof ApiError
            ? err.message
            : "Kiểm tra hàng loạt thất bại.";
        setApiError(msg);
        addToast("Lỗi Bulk Check GSC", msg, "error");
      } finally {
        setChecking(false);
      }
      return;
    }

    setChecking(true);
    setTimeout(() => {
      const newRecords = urls.slice(0, 20).map((u) => mockInspectUrl(activeProject.id, u));
      addIndexRecords(newRecords);
      setChecking(false);
      setBulkOpen(false);
      setBulkText("");
      addToast("Hoàn tất Bulk Check (Mock)", `Đã mô phỏng kiểm tra ${newRecords.length} URLs.`);
    }, 700);
  };

  const handleExportCsv = () => {
    const domain = isApiMode
      ? apiWebsite?.domain || "website"
      : activeProject.domain;
    downloadCsv(
      `index-checker-${domain}.csv`,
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
    addToast("Đã xuất tệp CSV", `Đã tải xuống ${filtered.length} dòng dữ liệu.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Index Checker
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Dự án:{" "}
            <strong>
              {isApiMode ? apiWebsite?.domain || `#${activeWebsiteId}` : activeProject.domain}
            </strong>
            {isApiMode && apiData && (
              <>
                {" "}
                • Quota còn lại hôm nay:{" "}
                <strong>
                  {apiData.summary.daily_quota_remaining}/{apiData.summary.daily_limit}
                </strong>
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isApiMode && (
            <>
              <button
                type="button"
                onClick={handleConnectGsc}
                disabled={connectingGsc}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors",
                  gscConnected
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                    : "border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300"
                )}
              >
                {gscConnected ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" /> Đã kết nối GSC (Kết nối lại)
                  </>
                ) : (
                  <>
                    <Link2 className="h-3.5 w-3.5" /> Kết nối Google Search Console
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={fetchIndexChecks}
                disabled={loadingApi}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                title="Tải lại"
              >
                <RefreshCw className={cn("h-3.5 w-3.5", loadingApi && "animate-spin")} />
              </button>
            </>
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

      {isApiMode ? (
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-2 rounded-md border px-4 py-2.5 text-xs",
            gscConnected
              ? "border-emerald-200 bg-emerald-50/70 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300"
              : "border-amber-200 bg-amber-50/70 text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300"
          )}
        >
          <span>
            {gscConnected
              ? "Tài khoản đã liên kết Google Search Console OAuth 2.0. Kết quả kiểm tra sử dụng GSC URL Inspection API thật."
              : "Tài khoản chưa liên kết Google Search Console. Nhấn 'Kết nối Google Search Console' ở góc trên để cấp quyền trước khi kiểm tra URL thật."}
          </span>
        </div>
      ) : (
        <DemoBanner message="Mô phỏng kiểm tra tình trạng lập chỉ mục URL theo logic quy tắc mẫu. Đăng nhập tại My Projects để kết nối Google Search Console OAuth 2.0." />
      )}

      {apiError && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {apiError}
        </div>
      )}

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
              isApiMode
                ? `Nhập URL thuộc Property đã xác minh (vd: ${apiWebsite?.base_url || "https://example.vn"}/)`
                : `Nhập URL cần kiểm tra mô phỏng (vd: https://${activeProject.domain}/draft-bai-viet)`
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
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Đang kiểm tra...
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" /> {isApiMode ? "Kiểm tra URL (GSC)" : "Kiểm tra URL (Mock)"}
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
              {loadingApi ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-slate-500">
                    Đang tải lịch sử Index Checks từ PostgreSQL...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-slate-500">
                    Không có URL nào khớp bộ lọc hiện tại.
                  </td>
                </tr>
              ) : (
                filtered.map((rec) => (
                  <tr
                    key={rec.id}
                    className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <td
                      className="max-w-[260px] truncate px-5 py-2.5 font-mono text-xs font-medium text-slate-800 dark:text-slate-200"
                      title={rec.url}
                    >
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
                    <td
                      className="max-w-[220px] truncate px-3 py-2.5 text-xs text-slate-500"
                      title={rec.issue}
                    >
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
                        {!isApiMode && (
                          <button
                            type="button"
                            onClick={() => {
                              deleteIndexRecord(rec.id);
                              addToast("Đã xóa dòng kiểm tra", rec.url, "info");
                            }}
                            className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                            title="Xóa"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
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
        title={isApiMode ? "Bulk URL Input (GSC API)" : "Bulk URL Input (Mô phỏng)"}
        subtitle={
          isApiMode
            ? "Nhập tối đa 50 URL (mỗi dòng 1 URL) thuộc Property đã xác minh trên Google Search Console."
            : "Nhập tối đa 20 URL (mỗi dòng 1 URL). Không gọi Google Search Console API."
        }
      >
        <div className="space-y-4">
          <textarea
            rows={7}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder={`https://${isApiMode ? apiWebsite?.domain || "example.vn" : activeProject.domain}/trang-moi\nhttps://${isApiMode ? apiWebsite?.domain || "example.vn" : activeProject.domain}/san-pham`}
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
              {checking ? "Đang kiểm tra..." : isApiMode ? "Chạy Bulk Check (GSC)" : "Chạy Bulk Check (Mock)"}
            </button>
          </div>
        </div>
      </Modal>

      {/* Detail Modal */}
      <Modal
        open={!!inspectItem}
        onClose={() => setInspectItem(null)}
        title={isApiMode ? "Chi tiết kiểm tra URL (GSC)" : "Chi tiết kiểm tra URL (Mô phỏng)"}
        subtitle={inspectItem?.url}
      >
        {inspectItem && (
          <div className="space-y-3 text-xs">
            <div className="flex items-center gap-2">
              <Badge variant={getStatusBadgeVariant(inspectItem.indexStatus)}>
                {inspectItem.indexStatus}
              </Badge>
              {!isApiMode && <Badge variant="demo">Mock Inspection Result</Badge>}
            </div>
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
