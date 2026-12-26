import { useEffect, useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import {
  Search,
  Plus,
  Download,
  Sparkles,
  SearchX,
  ArrowUpDown,
  Loader2,
} from "lucide-react";
import { useDemo } from "@/context/DemoContext";
import { api, type ApiKeywordIdea } from "@/services/api";
import type { SearchIntent } from "@/types/seo";
import { Badge } from "@/components/ui/Badge";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { KpiStrip } from "@/components/ui/KpiStrip";
import { EChartBox } from "@/components/charts/EChartBox";
import { downloadCsv } from "@/utils/csv";

const SUGGESTED_EXAMPLES = ["seo website", "thiết kế web", "digital marketing", "hosting giá rẻ"];

interface RealSuggestionRow {
  id: string;
  keyword: string;
  searchVolume: number | null;
  difficulty: number | null;
  cpc: number | null;
  competition: string | null;
  intent: SearchIntent;
  source: string;
}

function normalizeIntent(val: string): SearchIntent {
  const lower = val.toLowerCase();
  if (lower === "navigational") return "Navigational";
  if (lower === "commercial") return "Commercial";
  if (lower === "transactional") return "Transactional";
  return "Informational";
}

export function KeywordResearchPage() {
  const {
    activeProject,
    addKeywordAsync,
    isLiveMode,
    rankings,
    setAuthModalOpen,
    addToast,
    theme,
  } = useDemo();

  const [seedInput, setSeedInput] = useState("seo website");
  const [activeQuery, setActiveQuery] = useState("seo website");
  const [country, setCountry] = useState("VN");
  const [language, setLanguage] = useState("Tiếng Việt");
  const [loading, setLoading] = useState(false);
  const [metricsAvailable, setMetricsAvailable] = useState(false);
  const [suggestions, setSuggestions] = useState<RealSuggestionRow[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [tableSearch, setTableSearch] = useState("");
  const [intentFilter, setIntentFilter] = useState<string>("ALL");
  const [sortBy, setSortBy] = useState<"keyword" | "volume" | "difficulty">("keyword");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  useEffect(() => {
    const query = activeQuery.trim();
    if (query.length < 2) return;

    let cancelled = false;
    const langCode = language === "Tiếng Anh" ? "en" : "vi";
    setLoading(true);
    setErrorMsg(null);

    const reqPromise =
      isLiveMode && activeProject.id !== "0"
        ? api.keywords.research(activeProject.id, {
            seed: query,
            country,
            language: langCode,
            live: true,
          })
        : api.publicTools.keywordSuggest({
            seed: query,
            country,
            language: langCode,
            limit: 30,
          });

    reqPromise
      .then((res) => {
        if (cancelled) return;
        setMetricsAvailable(Boolean(res.metrics_available));
        const mapped: RealSuggestionRow[] = (res.data || []).map((item: ApiKeywordIdea, idx: number) => ({
          id: `kw-${idx}-${item.keyword || item.suggested_keyword}`,
          keyword: String(item.suggested_keyword || item.keyword || ""),
          searchVolume: item.search_volume ?? null,
          difficulty: item.keyword_difficulty ?? null,
          cpc: item.cpc !== null && item.cpc !== undefined ? Number(item.cpc) : null,
          competition: item.competition || null,
          intent: normalizeIntent(item.search_intent || "informational"),
          source: item.source || "google_suggest",
        }));
        setSuggestions(mapped);
      })
      .catch((err) => {
        if (cancelled) return;
        setSuggestions([]);
        setErrorMsg(err instanceof Error ? err.message : "Không thể tải gợi ý từ Google Suggest.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isLiveMode, activeProject.id, activeQuery, country, language]);

  const isDark = theme === "dark";

  const filteredSuggestions = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    const list = suggestions.filter((s) => {
      if (q && !s.keyword.toLowerCase().includes(q)) return false;
      if (intentFilter !== "ALL" && s.intent !== intentFilter) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === "keyword") {
        return sortDir === "asc"
          ? a.keyword.localeCompare(b.keyword, "vi")
          : b.keyword.localeCompare(a.keyword, "vi");
      }
      const va = sortBy === "volume" ? (a.searchVolume ?? -1) : (a.difficulty ?? -1);
      const vb = sortBy === "volume" ? (b.searchVolume ?? -1) : (b.difficulty ?? -1);
      return sortDir === "asc" ? va - vb : vb - va;
    });
  }, [suggestions, tableSearch, intentFilter, sortBy, sortDir]);

  const intentGroups = useMemo(() => {
    const intents: SearchIntent[] = [
      "Informational",
      "Navigational",
      "Commercial",
      "Transactional",
    ];
    return intents.map((intent) => ({
      intent,
      count: suggestions.filter((s) => s.intent === intent).length,
    }));
  }, [suggestions]);

  const groupBarOption: EChartsOption = useMemo(
    () => ({
      tooltip: { trigger: "axis" },
      grid: { left: 95, right: 20, top: 10, bottom: 22 },
      xAxis: {
        type: "value",
        minInterval: 1,
        splitLine: { lineStyle: { color: isDark ? "#1e293b" : "#f1f5f9" } },
      },
      yAxis: {
        type: "category",
        data: intentGroups.map((g) => g.intent),
        axisLabel: { color: isDark ? "#cbd5e1" : "#334155", fontSize: 11 },
      },
      series: [
        {
          type: "bar",
          barWidth: 14,
          itemStyle: { color: "#2563eb", borderRadius: [0, 4, 4, 0] },
          data: intentGroups.map((g) => g.count),
        },
      ],
    }),
    [intentGroups, isDark]
  );

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (seedInput.trim().length < 2) {
      addToast("Từ khóa quá ngắn", "Vui lòng nhập ít nhất 2 ký tự.", "warning");
      return;
    }
    setActiveQuery(seedInput.trim());
  };

  const handleAddToTracker = async (item: RealSuggestionRow) => {
    if (!isLiveMode) {
      setAuthModalOpen(true);
      addToast("Cần đăng nhập để lưu", "Đăng nhập tài khoản để lưu từ khóa vào PostgreSQL Rank Tracker.", "info");
      return;
    }
    const exists = rankings.some(
      (r) =>
        r.projectId === activeProject.id &&
        r.keyword.toLowerCase() === item.keyword.toLowerCase()
    );
    if (exists) {
      addToast("Từ khóa đã tồn tại", `"${item.keyword}" đã có trong Rank Tracker của ${activeProject.domain}.`, "warning");
      return;
    }

    try {
      await addKeywordAsync({
        keyword: item.keyword,
        country,
        device: "Desktop",
        searchIntent: item.intent,
        searchVolume: item.searchVolume ?? 0,
        difficulty: item.difficulty ?? 0,
      });
      addToast(
        "Đã lưu vào Rank Tracker (PostgreSQL)",
        `"${item.keyword}" đã được thêm vào danh sách theo dõi của ${activeProject.domain}.`
      );
    } catch (err) {
      addToast("Lỗi thêm từ khóa", err instanceof Error ? err.message : "Không thể lưu từ khóa.", "error");
    }
  };

  const handleExport = () => {
    downloadCsv(
      `google-keyword-suggest-${activeQuery.toLowerCase().replace(/\s+/g, "-")}.csv`,
      ["Keyword", "Intent", "Search Volume", "Difficulty", "CPC ($)", "Source"],
      filteredSuggestions.map((s) => [
        s.keyword,
        s.intent,
        s.searchVolume ?? "N/A",
        s.difficulty ?? "N/A",
        s.cpc ?? "N/A",
        s.source,
      ])
    );
    addToast("Đã xuất CSV", `Đã tải xuống ${filteredSuggestions.length} từ khóa thật từ Google Suggest.`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
          Keyword Research (Google Suggest Live)
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Gợi ý nhanh từ khóa realtime từ Google Autocomplete • Thử:{" "}
          {SUGGESTED_EXAMPLES.map((s, idx) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setSeedInput(s);
                setActiveQuery(s);
              }}
              className="mr-1.5 font-medium text-indigo-600 hover:underline dark:text-indigo-400"
            >
              {s}
              {idx < SUGGESTED_EXAMPLES.length - 1 ? "," : ""}
            </button>
          ))}
        </p>
      </div>

      <DemoBanner
        message="Đang truy vấn trực tiếp Google Autocomplete / Suggest theo quốc gia & ngôn ngữ (dữ liệu gợi ý thật 100%, không dùng Mock Dataset)."
        liveMessage="Đang truy vấn Google Suggest realtime theo quốc gia & ngôn ngữ, có thể lưu trực tiếp từ khóa vào Rank Tracker PostgreSQL."
      />

      {/* Search Bar */}
      <form
        onSubmit={handleSearch}
        className="grid grid-cols-1 gap-2.5 rounded-md border border-slate-200 bg-white p-3.5 md:grid-cols-12 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="relative md:col-span-6">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={seedInput}
            onChange={(e) => setSeedInput(e.target.value)}
            placeholder="Nhập từ khóa gốc bất kỳ (vd: thiết kế web, sửa xe ô tô...)"
            className="w-full rounded-md border border-slate-200 bg-slate-50/70 py-1.5 pr-3 pl-9 text-sm outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
        <select
          value={country}
          onChange={(e) => setCountry(e.target.value)}
          className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium md:col-span-2 dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="VN">Việt Nam (VN)</option>
          <option value="US">Hoa Kỳ (US)</option>
          <option value="GB">Anh (UK)</option>
        </select>
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium md:col-span-2 dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="Tiếng Việt">Tiếng Việt</option>
          <option value="Tiếng Anh">Tiếng Anh</option>
        </select>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-1.5 rounded-md bg-indigo-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60 md:col-span-2"
        >
          {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Tìm từ khóa
        </button>
      </form>

      {errorMsg && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="rounded-md border border-slate-200 bg-white py-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <Loader2 className="mx-auto h-7 w-7 animate-spin text-indigo-600" />
          <p className="mt-2 text-xs text-slate-500">Đang truy vấn Google Suggest cho "{activeQuery}"...</p>
        </div>
      ) : suggestions.length === 0 ? (
        <div className="rounded-md border border-slate-200 bg-white py-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <SearchX className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
          <h2 className="mt-3 text-base font-semibold text-slate-800 dark:text-slate-100">
            Google Suggest không trả về gợi ý nào cho "{activeQuery}"
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            Hãy thử nhập từ khóa ngắn gọn hoặc phổ biến hơn.
          </p>
        </div>
      ) : (
        <>
          <KpiStrip
            items={[
              {
                label: "Gợi ý tìm được",
                value: suggestions.length,
                trend: "Google Autocomplete Realtime",
                trendTone: "positive",
              },
              {
                label: "Ngôn ngữ / Quốc gia",
                value: `${language} (${country})`,
                trend: "Google Search",
                trendTone: "neutral",
              },
              {
                label: "Search Volume & CPC",
                value: metricsAvailable ? "Có dữ liệu" : "Chưa gắn API Volume",
                trend: metricsAvailable ? "Seed / API" : "Cần Google Ads / DataForSEO",
                trendTone: "neutral",
              },
              {
                label: "Nguồn dữ liệu",
                value: "Google Suggest",
                trend: "Không dữ liệu ảo",
                trendTone: "positive",
              },
            ]}
          />

          {/* Intent Groups + Quick Chips */}
          <section className="grid grid-cols-1 divide-y divide-slate-200 rounded-md border border-slate-200 bg-white xl:grid-cols-12 xl:divide-x xl:divide-y-0 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            <div className="p-5 xl:col-span-5">
              <h2 className="mb-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                Phân nhóm theo Search Intent
              </h2>
              <EChartBox option={groupBarOption} height={155} />
            </div>

            <div className="p-5 xl:col-span-7">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
                  Từ khóa gợi ý nhanh ({Math.min(12, suggestions.length)})
                </div>
                <Badge variant="success">Realtime Google</Badge>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {suggestions.slice(0, 12).map((rk) => (
                  <button
                    key={rk.id}
                    type="button"
                    onClick={() => void handleAddToTracker(rk)}
                    className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    title="Nhấn để thêm vào Rank Tracker"
                  >
                    <Plus className="h-3 w-3 text-indigo-500" />
                    {rk.keyword}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Keyword Suggestions Wide Flat Table */}
          <section className="overflow-hidden rounded-md border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Keyword Suggestions ({filteredSuggestions.length})
                </h2>
                <input
                  type="text"
                  value={tableSearch}
                  onChange={(e) => setTableSearch(e.target.value)}
                  placeholder="Lọc trong bảng..."
                  className="rounded-md border border-slate-200 bg-slate-50/70 px-3 py-1 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                />
                <select
                  value={intentFilter}
                  onChange={(e) => setIntentFilter(e.target.value)}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="ALL">Mọi Intent</option>
                  <option value="Informational">Informational</option>
                  <option value="Navigational">Navigational</option>
                  <option value="Commercial">Commercial</option>
                  <option value="Transactional">Transactional</option>
                </select>
              </div>
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
              >
                <Download className="h-3.5 w-3.5 text-emerald-600" />
                Export CSV
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 border-b border-slate-200 bg-slate-50/90 text-[11px] font-semibold text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/60">
                  <tr>
                    <th className="px-5 py-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSortBy("keyword");
                          setSortDir((d) => (d === "asc" ? "desc" : "asc"));
                        }}
                        className="inline-flex items-center gap-1 hover:text-indigo-600"
                      >
                        Keyword <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-3 py-2.5">Intent</th>
                    <th className="px-3 py-2.5 text-right">Search Volume</th>
                    <th className="px-3 py-2.5 text-right">CPC</th>
                    <th className="px-3 py-2.5">Nguồn</th>
                    <th className="px-5 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredSuggestions.map((item) => (
                    <tr key={item.id} className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-2.5 font-medium text-slate-900 dark:text-white">
                        {item.keyword}
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge variant="default">{item.intent}</Badge>
                      </td>
                      <td className="px-3 py-2.5 text-right text-xs text-slate-500 tabular-nums">
                        {item.searchVolume !== null ? item.searchVolume.toLocaleString("vi-VN") : "Chưa có API"}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-xs text-slate-500 tabular-nums">
                        {item.cpc !== null ? `$${item.cpc.toFixed(2)}` : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-500">{item.source}</td>
                      <td className="px-5 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => void handleAddToTracker(item)}
                          className="inline-flex items-center gap-1 rounded border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
                        >
                          <Plus className="h-3 w-3" /> Track Rank
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
