import { useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Plus,
  Search,
  Trash2,
  Eye,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  ArrowUpDown,
  RefreshCw,
  Loader2,
  ExternalLink,
  Globe,
} from "lucide-react";
import { useDemo } from "@/context/DemoContext";
import { api, type PublicSerpCheckResponse } from "@/services/api";
import { mapKeyword } from "@/services/mappers";
import type { SearchIntent, TrackedKeyword } from "@/types/seo";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { KpiStrip } from "@/components/ui/KpiStrip";
import { EChartBox } from "@/components/charts/EChartBox";

const addKwSchema = z.object({
  keyword: z.string().min(2, "Từ khóa tối thiểu 2 ký tự").max(80),
  country: z.string().min(2),
  device: z.enum(["Desktop", "Mobile"]),
});

type AddKwValues = z.infer<typeof addKwSchema>;

export function RankTrackerPage() {
  const {
    activeProject,
    rankings,
    addKeywordAsync,
    deleteKeywordAsync,
    refreshLiveProjectData,
    isLiveMode,
    setAuthModalOpen,
    addToast,
    theme,
  } = useDemo();
  const [search, setSearch] = useState("");
  const [intentFilter, setIntentFilter] = useState<string>("ALL");
  const [trendFilter, setTrendFilter] = useState<string>("ALL");
  const [sortBy, setSortBy] = useState<"position" | "volume" | "change" | "difficulty">("position");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const pageSize = 6;

  const [selectedKw, setSelectedKw] = useState<TrackedKeyword | null>(null);
  const [detailModalKw, setDetailModalKw] = useState<TrackedKeyword | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  const [quickKeyword, setQuickKeyword] = useState("");
  const [quickDomain, setQuickDomain] = useState(() =>
    isLiveMode && activeProject.id !== "0" ? activeProject.domain : "carodlibrary.id.vn"
  );
  const [quickCountry, setQuickCountry] = useState("VN");
  const [quickLoading, setQuickLoading] = useState(false);
  const [quickError, setQuickError] = useState<string | null>(null);
  const [quickResult, setQuickResult] = useState<PublicSerpCheckResponse | null>(null);
  const [checkingKeywordId, setCheckingKeywordId] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AddKwValues>({
    resolver: zodResolver(addKwSchema),
    defaultValues: { keyword: "", country: "VN", device: "Desktop" },
  });

  const projectRankings = useMemo(
    () => rankings.filter((r) => r.projectId === activeProject.id),
    [rankings, activeProject.id]
  );

  const summary = useMemo(() => {
    const total = projectRankings.length;
    const avg =
      total > 0
        ? (projectRankings.reduce((acc, k) => acc + k.position, 0) / total).toFixed(1)
        : "0";
    const improved = projectRankings.filter((k) => k.previousPosition - k.position > 0).length;
    const declined = projectRankings.filter((k) => k.previousPosition - k.position < 0).length;
    return { total, avg, improved, declined };
  }, [projectRankings]);

  const filteredSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = projectRankings.filter((k) => {
      if (q && !k.keyword.toLowerCase().includes(q) && !k.rankingUrl.toLowerCase().includes(q)) {
        return false;
      }
      if (intentFilter !== "ALL" && k.intent !== intentFilter) return false;
      const diff = k.previousPosition - k.position;
      if (trendFilter === "UP" && diff <= 0) return false;
      if (trendFilter === "DOWN" && diff >= 0) return false;
      if (trendFilter === "SAME" && diff !== 0) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      const valA =
        sortBy === "position"
          ? a.position
          : sortBy === "volume"
            ? a.searchVolume
            : sortBy === "difficulty"
              ? a.difficulty
              : a.previousPosition - a.position;
      const valB =
        sortBy === "position"
          ? b.position
          : sortBy === "volume"
            ? b.searchVolume
            : sortBy === "difficulty"
              ? b.difficulty
              : b.previousPosition - b.position;
      return sortDir === "asc" ? valA - valB : valB - valA;
    });
  }, [projectRankings, search, intentFilter, trendFilter, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredSorted.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filteredSorted.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const chartKeyword =
    selectedKw && projectRankings.some((k) => k.id === selectedKw.id)
      ? selectedKw
      : projectRankings[0] || null;

  const isDark = theme === "dark";

  const chartOption: EChartsOption = useMemo(() => {
    if (!chartKeyword) return {};
    return {
      tooltip: {
        trigger: "axis",
        backgroundColor: isDark ? "#0f172a" : "#ffffff",
        borderColor: isDark ? "#334155" : "#e2e8f0",
        textStyle: { color: isDark ? "#f1f5f9" : "#0f172a", fontSize: 12 },
      },
      grid: { left: 44, right: 18, top: 20, bottom: 26 },
      xAxis: {
        type: "category",
        data: chartKeyword.history.map((h) => h.date),
        axisLabel: { color: isDark ? "#94a3b8" : "#64748b", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        inverse: true,
        min: 1,
        max: (val) => Math.max(20, val.max + 3),
        splitLine: { lineStyle: { color: isDark ? "#1e293b" : "#f1f5f9" } },
        axisLabel: {
          color: isDark ? "#94a3b8" : "#64748b",
          fontSize: 11,
          formatter: "#{value}",
        },
      },
      series: [
        {
          name: chartKeyword.keyword,
          type: "line",
          smooth: true,
          symbolSize: 7,
          itemStyle: { color: "#4f46e5" },
          areaStyle: { color: "rgba(79, 70, 229, 0.09)" },
          data: chartKeyword.history.map((h) => h.position),
        },
      ],
    };
  }, [chartKeyword, isDark]);

  const toggleSort = (col: typeof sortBy) => {
    if (sortBy === col) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(col);
      setSortDir(col === "position" ? "asc" : "desc");
    }
  };

  const handleQuickSerpCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickKeyword.trim() || !quickDomain.trim()) {
      addToast("Thiếu thông tin", "Vui lòng nhập từ khóa và domain cần kiểm tra.", "warning");
      return;
    }
    setQuickLoading(true);
    setQuickError(null);
    try {
      const res = await api.publicTools.serpCheck({
        keyword: quickKeyword.trim(),
        domain: quickDomain.trim(),
        country: quickCountry,
        language: quickCountry === "VN" ? "vi" : "en",
      });
      setQuickResult(res);
      addToast(
        "Đã kiểm tra thứ hạng Google thật",
        res.position ? `"${res.keyword}" đang đứng vị trí #${res.position}` : `"${res.keyword}" nằm ngoài Top 100 Google.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Không thể kiểm tra thứ hạng.";
      setQuickError(msg);
      addToast("Chưa kiểm tra được SERP", msg, "warning");
    } finally {
      setQuickLoading(false);
    }
  };

  const handleCheckTrackedRank = async (kw: TrackedKeyword) => {
    setCheckingKeywordId(kw.id);
    try {
      const res = await api.keywords.checkRank(kw.id);
      await refreshLiveProjectData(activeProject.id);
      setQuickResult(res.serp);
      addToast(
        "Đã cập nhật thứ hạng Google thật",
        res.serp.position
          ? `"${kw.keyword}" hiện đứng vị trí #${res.serp.position}`
          : `"${kw.keyword}" nằm ngoài Top 100`
      );
    } catch (err) {
      addToast(
        "Chưa kiểm tra được thứ hạng",
        err instanceof Error ? err.message : "Hãy kiểm tra cấu hình SERP_API_KEY.",
        "warning"
      );
    } finally {
      setCheckingKeywordId(null);
    }
  };

  const onAddSubmit = async (values: AddKwValues) => {
    if (!isLiveMode) {
      setAuthModalOpen(true);
      return;
    }

    try {
      const created = await addKeywordAsync({
        keyword: values.keyword,
        country: values.country,
        device: values.device,
      });
      setSelectedKw(created);
      setAddOpen(false);
      reset();
      addToast("Đã thêm từ khóa vào PostgreSQL", `"${created.keyword}" (${created.device}, ${created.country})`);
    } catch (err) {
      addToast("Không thể thêm từ khóa", err instanceof Error ? err.message : "Lỗi API.", "error");
    }
  };

  const handleSelectRow = async (kw: TrackedKeyword) => {
    setSelectedKw(kw);
    if (!isLiveMode) return;
    try {
      const res = await api.keywords.rankings(kw.id);
      setSelectedKw(mapKeyword(res.keyword, res.rankings));
    } catch {
      // Keep current selection if history fetch fails
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Rank Tracker
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Dự án: <strong>{activeProject.domain}</strong> • Nhấn một dòng từ khóa để xem lịch sử biến động 14 ngày
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Keyword
        </button>
      </div>

      <DemoBanner
        message="Kiểm tra thứ hạng Google thật ngay bên dưới bằng Serper.dev không cần đăng nhập. Đăng nhập nếu bạn muốn lưu danh sách từ khóa & biểu đồ lịch sử vào PostgreSQL."
        liveMessage="Đang quản lý danh sách từ khóa lưu trong PostgreSQL và kiểm tra thứ hạng Google thật qua Serper.dev."
      />

      {/* Instant Public Google SERP Rank Checker */}
      <form
        onSubmit={handleQuickSerpCheck}
        className="rounded-md border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
            <Globe className="h-4 w-4 text-indigo-500" />
            Kiểm tra thứ hạng Google thật (Live SERP Top 100)
          </h2>
          <Badge variant="info">Serper.dev Google SERP</Badge>
        </div>
        <div className="grid gap-2.5 md:grid-cols-12">
          <input
            type="text"
            value={quickKeyword}
            onChange={(e) => setQuickKeyword(e.target.value)}
            placeholder="Từ khóa (vd: thiết kế web chuẩn seo)"
            className="rounded-md border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-sm outline-none focus:border-indigo-500 md:col-span-5 dark:border-slate-700 dark:bg-slate-800"
          />
          <input
            type="text"
            value={quickDomain}
            onChange={(e) => setQuickDomain(e.target.value)}
            placeholder="Domain (vd: carodlibrary.id.vn)"
            className="rounded-md border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-sm outline-none focus:border-indigo-500 md:col-span-3 dark:border-slate-700 dark:bg-slate-800"
          />
          <select
            value={quickCountry}
            onChange={(e) => setQuickCountry(e.target.value)}
            className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium md:col-span-2 dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="VN">Google VN</option>
            <option value="US">Google US</option>
            <option value="SG">Google SG</option>
          </select>
          <button
            type="submit"
            disabled={quickLoading}
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60 md:col-span-2"
          >
            {quickLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
            Check Google
          </button>
        </div>

        {quickError && (
          <div className="mt-3 rounded border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
            {quickError}
          </div>
        )}

        {quickResult && (
          <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                Từ khóa <strong>"{quickResult.keyword}"</strong> trên <strong>{quickResult.domain}</strong>:{" "}
                {quickResult.position ? (
                  <Badge variant="success">Vị trí #{quickResult.position}</Badge>
                ) : (
                  <Badge variant="warning">Ngoài Top 100</Badge>
                )}
              </div>
              {quickResult.matched_url && (
                <a
                  href={quickResult.matched_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[11px] text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  {quickResult.matched_url} <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            {quickResult.top_results.length > 0 && (
              <div className="max-h-52 divide-y divide-slate-100 overflow-y-auto rounded border border-slate-200 text-xs dark:divide-slate-800 dark:border-slate-800">
                {quickResult.top_results.map((item) => (
                  <div key={item.position} className="flex items-start justify-between gap-2 px-3 py-1.5">
                    <div className="min-w-0">
                      <span className="mr-2 font-semibold text-indigo-600">#{item.position}</span>
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium text-slate-900 hover:underline dark:text-slate-100"
                      >
                        {item.title}
                      </a>
                      <p className="truncate font-mono text-[11px] text-slate-500">{item.url}</p>
                    </div>
                    <Badge variant="default">{item.domain}</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </form>

      <KpiStrip
        items={[
          { label: "Total Keywords", value: summary.total, trend: isLiveMode ? "Lưu trong PostgreSQL" : "Đăng nhập để lưu", trendTone: "neutral" },
          { label: "Average Position", value: `#${summary.avg}`, trend: "Vị trí trung bình", trendTone: "neutral" },
          { label: "Improved Keywords", value: summary.improved, trend: "Tăng hạng kỳ này", trendTone: "positive" },
          { label: "Declined Keywords", value: summary.declined, trend: "Giảm hạng kỳ này", trendTone: "negative" },
        ]}
      />

      {/* Unified Chart + Table Workspace */}
      <section className="overflow-hidden rounded-md border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {/* Ranking History Chart */}
        <div className="border-b border-slate-200 p-5 dark:border-slate-800">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Lịch sử thứ hạng:{" "}
                <span className="text-indigo-600 dark:text-indigo-400">
                  {chartKeyword ? `"${chartKeyword.keyword}"` : "Chưa có dữ liệu"}
                </span>
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {chartKeyword
                  ? `Thiết bị: ${chartKeyword.device} • Quốc gia: ${chartKeyword.country} • Dữ liệu lịch sử PostgreSQL`
                  : "Hãy đăng nhập và thêm từ khóa để theo dõi lịch sử dài hạn"}
              </p>
            </div>
            {chartKeyword && (
              <Badge variant={chartKeyword.position > 0 ? "success" : "default"}>
                {chartKeyword.position > 0 ? `Vị trí #${chartKeyword.position}` : "Chưa check rank"}
              </Badge>
            )}
          </div>

          {chartKeyword ? (
            <EChartBox option={chartOption} height={225} />
          ) : (
            <p className="py-10 text-center text-xs text-slate-500">
              Chưa có từ khóa nào cho dự án này. Hãy nhấn "Add Keyword".
            </p>
          )}
        </div>

        {/* Table Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Tìm từ khóa hoặc URL..."
                className="w-52 rounded-md border border-slate-200 bg-slate-50/70 py-1.5 pr-3 pl-8 text-xs outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <select
              value={intentFilter}
              onChange={(e) => {
                setIntentFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="ALL">Tất cả Intent</option>
              {(["Informational", "Navigational", "Commercial", "Transactional"] as SearchIntent[]).map(
                (i) => (
                  <option key={i} value={i}>
                    {i}
                  </option>
                )
              )}
            </select>

            <select
              value={trendFilter}
              onChange={(e) => {
                setTrendFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="ALL">Mọi biến động</option>
              <option value="UP">Tăng hạng (+)</option>
              <option value="DOWN">Giảm hạng (-)</option>
              <option value="SAME">Giữ nguyên (0)</option>
            </select>
          </div>
          <span className="text-xs text-slate-500">
            Hiển thị {pageItems.length} / {filteredSorted.length} từ khóa
          </span>
        </div>

        {/* Keyword Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 border-b border-slate-200 bg-slate-50/90 text-[11px] font-semibold text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/60">
              <tr>
                <th className="px-5 py-2.5">Keyword</th>
                <th className="px-3 py-2.5">Intent</th>
                <th className="px-3 py-2.5 text-right">
                  <button type="button" onClick={() => toggleSort("position")} className="inline-flex items-center gap-1 hover:text-indigo-600">
                    Pos <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-2.5 text-right">Prev</th>
                <th className="px-3 py-2.5 text-right">
                  <button type="button" onClick={() => toggleSort("change")} className="inline-flex items-center gap-1 hover:text-indigo-600">
                    Change <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-2.5 text-right">
                  <button type="button" onClick={() => toggleSort("volume")} className="inline-flex items-center gap-1 hover:text-indigo-600">
                    Volume <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-2.5 text-right">
                  <button type="button" onClick={() => toggleSort("difficulty")} className="inline-flex items-center gap-1 hover:text-indigo-600">
                    KD <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-2.5">Ranking URL</th>
                <th className="px-3 py-2.5">Last Updated</th>
                <th className="px-5 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {pageItems.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-xs text-slate-500">
                    Không có từ khóa phù hợp với bộ lọc hiện tại.
                  </td>
                </tr>
              ) : (
                pageItems.map((kw) => {
                  const change = kw.previousPosition - kw.position;
                  const isSelected = chartKeyword?.id === kw.id;
                  return (
                    <tr
                      key={kw.id}
                      onClick={() => void handleSelectRow(kw)}
                      className={`cursor-pointer transition-colors hover:bg-slate-50/90 dark:hover:bg-slate-800/50 ${
                        isSelected ? "bg-indigo-50/50 dark:bg-indigo-950/30" : ""
                      }`}
                    >
                      <td className="px-5 py-2.5 font-medium text-slate-900 dark:text-white">
                        {kw.keyword}
                        <span className="ml-1.5 text-[10px] font-normal text-slate-400">
                          ({kw.device})
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge variant="default">{kw.intent}</Badge>
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold text-indigo-600 tabular-nums dark:text-indigo-400">
                        #{kw.position}
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-500 tabular-nums">
                        #{kw.previousPosition}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">
                        {change > 0 ? (
                          <span className="inline-flex items-center gap-0.5 text-xs font-medium text-emerald-600">
                            <ArrowUpRight className="h-3.5 w-3.5" />+{change}
                          </span>
                        ) : change < 0 ? (
                          <span className="inline-flex items-center gap-0.5 text-xs font-medium text-rose-600">
                            <ArrowDownRight className="h-3.5 w-3.5" />
                            {change}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5 text-xs text-slate-400">
                            <Minus className="h-3.5 w-3.5" />0
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">
                        {kw.searchVolume.toLocaleString("vi-VN")}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <Badge
                          variant={
                            kw.difficulty >= 65
                              ? "error"
                              : kw.difficulty >= 45
                                ? "warning"
                                : "success"
                          }
                        >
                          {kw.difficulty}
                        </Badge>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs text-slate-500">
                        {kw.rankingUrl}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-500">{kw.lastUpdated}</td>
                      <td className="px-5 py-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1">
                          {isLiveMode && (
                            <button
                              type="button"
                              disabled={checkingKeywordId === kw.id}
                              onClick={() => void handleCheckTrackedRank(kw)}
                              className="rounded p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600 disabled:opacity-50 dark:hover:bg-slate-800"
                              title="Kiểm tra thứ hạng Google thật ngay"
                            >
                              {checkingKeywordId === kw.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <RefreshCw className="h-3.5 w-3.5" />
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setDetailModalKw(kw)}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
                            title="View Keyword Details"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await deleteKeywordAsync(kw.id);
                                addToast(
                                  "Đã xóa từ khóa",
                                  `"${kw.keyword}" đã được xóa khỏi danh sách.`,
                                  "info"
                                );
                              } catch (err) {
                                addToast("Lỗi xóa từ khóa", err instanceof Error ? err.message : "Không thể xóa.", "error");
                              }
                            }}
                            className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                            title="Delete Keyword"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-slate-200 px-5 py-2.5 text-xs dark:border-slate-800">
          <span className="text-slate-500">
            Trang {currentPage} / {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded border border-slate-200 px-2.5 py-1 font-medium disabled:opacity-40 dark:border-slate-700"
            >
              Trước
            </button>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded border border-slate-200 px-2.5 py-1 font-medium disabled:opacity-40 dark:border-slate-700"
            >
              Sau
            </button>
          </div>
        </div>
      </section>

      {/* Add Keyword Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Keyword to Rank Tracker"
        subtitle="Từ khóa sẽ được lưu vào PostgreSQL để kiểm tra thứ hạng Google thực tế."
      >
        <form onSubmit={handleSubmit(onAddSubmit)} className="space-y-4">
          <div>
            <label className="block text-xs font-medium">Từ khóa mục tiêu *</label>
            <input
              {...register("keyword")}
              placeholder="Ví dụ: tối ưu tốc độ website"
              className="mt-1 w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
            />
            {errors.keyword && (
              <p className="mt-1 text-xs text-rose-600">{errors.keyword.message}</p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium">Quốc gia</label>
              <select
                {...register("country")}
                className="mt-1 w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="VN">Việt Nam (VN)</option>
                <option value="US">Hoa Kỳ (US)</option>
                <option value="SG">Singapore (SG)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium">Thiết bị</label>
              <select
                {...register("device")}
                className="mt-1 w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="Desktop">Desktop</option>
                <option value="Mobile">Mobile</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="rounded-md border border-slate-200 px-3.5 py-1.5 text-xs font-medium dark:border-slate-700"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="rounded-md bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
            >
              Thêm từ khóa
            </button>
          </div>
        </form>
      </Modal>

      {/* View Keyword Details Modal */}
      <Modal
        open={!!detailModalKw}
        onClose={() => setDetailModalKw(null)}
        title={detailModalKw ? `Chi tiết từ khóa: ${detailModalKw.keyword}` : ""}
        subtitle="Lịch sử thứ hạng lưu trong PostgreSQL"
        maxWidthClass="max-w-xl"
      >
        {detailModalKw && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-800">
              <div>
                Vị trí hiện tại:{" "}
                <strong className="text-indigo-600">
                  {detailModalKw.position > 0 ? `#${detailModalKw.position}` : "Chưa kiểm tra"}
                </strong>
              </div>
              <div>
                Search Volume: <strong>{detailModalKw.searchVolume.toLocaleString("vi-VN")}</strong>
              </div>
              <div>
                Keyword Difficulty: <strong>{detailModalKw.difficulty}/100</strong>
              </div>
              <div>
                URL xếp hạng: <strong className="font-mono">{detailModalKw.rankingUrl}</strong>
              </div>
            </div>
            <EChartBox
              height={210}
              option={{
                tooltip: { trigger: "axis" },
                grid: { left: 40, right: 16, top: 20, bottom: 26 },
                xAxis: {
                  type: "category",
                  data: detailModalKw.history.map((h) => h.date),
                },
                yAxis: {
                  type: "value",
                  inverse: true,
                  min: 1,
                },
                series: [
                  {
                    type: "line",
                    smooth: true,
                    itemStyle: { color: "#4f46e5" },
                    data: detailModalKw.history.map((h) => h.position),
                  },
                ],
              }}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
