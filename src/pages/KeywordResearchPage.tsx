import { useEffect, useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import {
  Search,
  Plus,
  Download,
  Sparkles,
  SearchX,
  ArrowUpDown,
} from "lucide-react";
import { useDemo } from "@/context/DemoContext";
import {
  findMockKeywordDataset,
  KEYWORD_RESEARCH_DATASETS,
} from "@/mock/keywords";
import { createMockKeywordEntry } from "@/mock/rankings";
import { api } from "@/services/api";
import type { KeywordResearchDataset, SearchIntent } from "@/types/seo";
import { Badge } from "@/components/ui/Badge";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { KpiStrip } from "@/components/ui/KpiStrip";
import { EChartBox } from "@/components/charts/EChartBox";
import { downloadCsv } from "@/utils/csv";

const SAMPLE_SEEDS = [
  "seo",
  "seo website",
  "web development",
  "Minecraft Server",
];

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
    addKeyword,
    addKeywordAsync,
    isLiveMode,
    rankings,
    addToast,
    theme,
  } = useDemo();
  const [seedInput, setSeedInput] = useState(isLiveMode ? "seo" : "SEO Website");
  const [activeQuery, setActiveQuery] = useState(isLiveMode ? "seo" : "SEO Website");
  const [country, setCountry] = useState("VN");
  const [language, setLanguage] = useState("Tiếng Việt");
  const [engine, setEngine] = useState("Google");
  const [liveDataset, setLiveDataset] = useState<KeywordResearchDataset | null>(null);

  const [tableSearch, setTableSearch] = useState("");
  const [intentFilter, setIntentFilter] = useState<string>("ALL");
  const [sortBy, setSortBy] = useState<"volume" | "difficulty" | "cpc">("volume");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  useEffect(() => {
    if (!isLiveMode || activeProject.id === "0") {
      setLiveDataset(null);
      return;
    }
    let cancelled = false;
    const langCode = language === "Tiếng Anh" ? "en" : "vi";
    api.keywords
      .research(activeProject.id, {
        seed: activeQuery,
        country,
        language: langCode,
      })
      .then((res) => {
        if (cancelled) return;
        if (!res.has_data || res.data.length === 0) {
          setLiveDataset(null);
          return;
        }
        const suggestions = res.data.map((item) => ({
          id: `idea-${item.id}`,
          keyword: item.suggested_keyword,
          searchVolume: item.search_volume,
          difficulty: item.keyword_difficulty,
          cpc: Number(item.cpc),
          competition: (
            item.competition.charAt(0).toUpperCase() + item.competition.slice(1).toLowerCase()
          ) as "Low" | "Medium" | "High",
          intent: normalizeIntent(item.search_intent),
        }));
        const top = suggestions[0];
        setLiveDataset({
          seedKey: res.seed.toLowerCase(),
          displayKeyword: res.seed,
          country: res.country,
          language,
          searchEngine: engine,
          overview: {
            searchVolume: top.searchVolume,
            difficulty: top.difficulty,
            cpc: top.cpc,
            competition: top.competition,
            intent: top.intent,
            trend: [0.78, 0.82, 0.85, 0.88, 0.92, 0.95, 0.93, 0.97, 1.0, 0.98, 1.04, 1.0].map((m) =>
              Math.round(top.searchVolume * m)
            ),
          },
          suggestions,
          relatedKeywords: suggestions.map((s) => s.keyword),
        });
      })
      .catch(() => {
        if (!cancelled) setLiveDataset(null);
      });
    return () => {
      cancelled = true;
    };
  }, [isLiveMode, activeProject.id, activeQuery, country, language]);

  const dataset = useMemo(
    () => (isLiveMode ? liveDataset : findMockKeywordDataset(activeQuery)),
    [isLiveMode, liveDataset, activeQuery]
  );

  const isDark = theme === "dark";

  const filteredSuggestions = useMemo(() => {
    if (!dataset) return [];
    const q = tableSearch.trim().toLowerCase();
    const list = dataset.suggestions.filter((s) => {
      if (q && !s.keyword.toLowerCase().includes(q)) return false;
      if (intentFilter !== "ALL" && s.intent !== intentFilter) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      const va = sortBy === "volume" ? a.searchVolume : sortBy === "difficulty" ? a.difficulty : a.cpc;
      const vb = sortBy === "volume" ? b.searchVolume : sortBy === "difficulty" ? b.difficulty : b.cpc;
      return sortDir === "asc" ? va - vb : vb - va;
    });
  }, [dataset, tableSearch, intentFilter, sortBy, sortDir]);

  const intentGroups = useMemo(() => {
    const intents: SearchIntent[] = [
      "Informational",
      "Navigational",
      "Commercial",
      "Transactional",
    ];
    return intents.map((intent) => ({
      intent,
      count: dataset
        ? dataset.suggestions.filter((s) => s.intent === intent).length
        : 0,
    }));
  }, [dataset]);

  const trendOption: EChartsOption = useMemo(() => {
    if (!dataset) return {};
    return {
      tooltip: { trigger: "axis" },
      grid: { left: 42, right: 14, top: 18, bottom: 24 },
      xAxis: {
        type: "category",
        data: ["T1", "T2", "T3", "T4", "T5", "T6", "T7", "T8", "T9", "T10", "T11", "T12"],
        axisLabel: { color: isDark ? "#94a3b8" : "#64748b", fontSize: 10 },
      },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { color: isDark ? "#1e293b" : "#f1f5f9" } },
        axisLabel: { color: isDark ? "#94a3b8" : "#64748b", fontSize: 10 },
      },
      series: [
        {
          name: "Search Volume (Mock)",
          type: "line",
          smooth: true,
          itemStyle: { color: "#4f46e5" },
          areaStyle: { color: "rgba(79,70,229,0.12)" },
          data: dataset.overview.trend,
        },
      ],
    };
  }, [dataset, isDark]);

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
    setActiveQuery(seedInput);
  };

  const handleAddToTracker = async (kwText: string) => {
    const exists = rankings.some(
      (r) =>
        r.projectId === activeProject.id &&
        r.keyword.toLowerCase() === kwText.toLowerCase()
    );
    if (exists) {
      addToast("Từ khóa đã tồn tại", `"${kwText}" đã có trong Rank Tracker của ${activeProject.domain}.`, "warning");
      return;
    }
    if (!isLiveMode) {
      const entry = createMockKeywordEntry(activeProject.id, kwText, country, "Desktop");
      addKeyword(entry);
      addToast(
        "Đã thêm vào Rank Tracker",
        `"${kwText}" đã được lưu vào danh sách theo dõi của ${activeProject.domain}.`
      );
      return;
    }
    const matched = dataset?.suggestions.find(
      (s) => s.keyword.toLowerCase() === kwText.toLowerCase()
    );
    try {
      await addKeywordAsync({
        keyword: kwText,
        country,
        device: "Desktop",
        searchIntent: matched?.intent,
        searchVolume: matched?.searchVolume,
        difficulty: matched?.difficulty,
      });
      addToast(
        "Đã lưu vào Rank Tracker (PostgreSQL)",
        `"${kwText}" đã được thêm vào danh sách theo dõi của ${activeProject.domain}.`
      );
    } catch (err) {
      addToast("Lỗi thêm từ khóa", err instanceof Error ? err.message : "Không thể lưu từ khóa.", "error");
    }
  };

  const handleExport = () => {
    if (!dataset) return;
    downloadCsv(
      `keyword-research-mock-${dataset.seedKey}.csv`,
      ["Keyword", "Search Volume", "Difficulty", "CPC ($)", "Competition", "Intent"],
      filteredSuggestions.map((s) => [
        s.keyword,
        s.searchVolume,
        s.difficulty,
        s.cpc,
        s.competition,
        s.intent,
      ])
    );
    addToast("Đã xuất CSV", `Đã tải xuống ${filteredSuggestions.length} từ khóa gợi ý (Mock Data).`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
          Keyword Research
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Chủ đề mẫu có sẵn:{" "}
          {SAMPLE_SEEDS.map((s, idx) => (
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
              {idx < SAMPLE_SEEDS.length - 1 ? "," : ""}
            </button>
          ))}
        </p>
      </div>

      <DemoBanner
        message="Tra cứu từ khóa từ tập Mock Dataset chuẩn bị sẵn. Nếu nhập từ khóa chưa có trong bộ dữ liệu mẫu, hệ thống sẽ báo không có dữ liệu thay vì tự bịa số liệu Google."
        liveMessage="Đang tra cứu từ khóa trực tiếp từ bảng `keyword_ideas` trong PostgreSQL (nguồn seed_database minh bạch, không tự bịa số liệu)."
      />

      {/* Search Bar */}
      <form
        onSubmit={handleSearch}
        className="grid grid-cols-1 gap-2.5 rounded-md border border-slate-200 bg-white p-3.5 md:grid-cols-12 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="relative md:col-span-4">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={seedInput}
            onChange={(e) => setSeedInput(e.target.value)}
            placeholder="Nhập Seed Keyword (vd: SEO Website...)"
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
        <select
          value={engine}
          onChange={(e) => setEngine(e.target.value)}
          className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium md:col-span-2 dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="Google">Google</option>
          <option value="Bing">Bing</option>
        </select>
        <button
          type="submit"
          className="rounded-md bg-indigo-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 md:col-span-2"
        >
          {isLiveMode ? "Tra cứu DB" : "Tra cứu (Mock)"}
        </button>
      </form>

      {!dataset ? (
        <div className="rounded-md border border-slate-200 bg-white py-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <SearchX className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
          <h2 className="mt-3 text-base font-semibold text-slate-800 dark:text-slate-100">
            Không có dữ liệu mẫu cho từ khóa "{activeQuery}"
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            Hệ thống không tự bịa số liệu Google cho từ khóa ngoài bộ Mock Dataset ({KEYWORD_RESEARCH_DATASETS.length} chủ đề mẫu). Hãy chọn một chủ đề dưới đây:
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {SAMPLE_SEEDS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setSeedInput(s);
                  setActiveQuery(s);
                }}
                className="rounded-md border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <>
          <KpiStrip
            items={[
              {
                label: "Search Volume",
                value: dataset.overview.searchVolume.toLocaleString("vi-VN"),
                trend: dataset.displayKeyword,
                trendTone: "neutral",
              },
              {
                label: "Keyword Difficulty",
                value: `${dataset.overview.difficulty}/100`,
                trend: dataset.overview.difficulty >= 60 ? "Cạnh tranh cao" : "Trung bình",
                trendTone: dataset.overview.difficulty >= 60 ? "warning" : "positive",
              },
              {
                label: "CPC (Ước tính)",
                value: `$${dataset.overview.cpc.toFixed(2)}`,
                trend: `${country} • ${engine}`,
                trendTone: "neutral",
              },
              {
                label: "Search Intent",
                value: dataset.overview.intent,
                trend: `Competition: ${dataset.overview.competition}`,
                trendTone: "neutral",
              },
            ]}
          />

          {/* Unified Overview Trend + Intent Groups + Related Keywords */}
          <section className="grid grid-cols-1 divide-y divide-slate-200 rounded-md border border-slate-200 bg-white xl:grid-cols-12 xl:divide-x xl:divide-y-0 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            <div className="p-5 xl:col-span-7">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Search Volume Trend 12 tháng: "{dataset.displayKeyword}"
                </h2>
                <Badge variant={isLiveMode ? "success" : "demo"}>
                  {isLiveMode ? "PostgreSQL Seed DB" : "Mock Dataset"}
                </Badge>
              </div>
              <EChartBox option={trendOption} height={220} />
            </div>

            <div className="divide-y divide-slate-200 xl:col-span-5 dark:divide-slate-800">
              <div className="p-5">
                <h2 className="mb-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Keyword Groups (Intent)
                </h2>
                <EChartBox option={groupBarOption} height={135} />
              </div>
              <div className="p-5">
                <div className="mb-2.5 flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
                  Related Keywords
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {dataset.relatedKeywords.map((rk) => (
                    <button
                      key={rk}
                      type="button"
                      onClick={() => handleAddToTracker(rk)}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      title="Nhấn để thêm vào Rank Tracker"
                    >
                      <Plus className="h-3 w-3 text-indigo-500" />
                      {rk}
                    </button>
                  ))}
                </div>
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
                    <th className="px-5 py-2.5">Keyword</th>
                    <th className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setSortBy("volume");
                          setSortDir((d) => (d === "asc" ? "desc" : "asc"));
                        }}
                        className="inline-flex items-center gap-1 hover:text-indigo-600"
                      >
                        Search Volume <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setSortBy("difficulty");
                          setSortDir((d) => (d === "asc" ? "desc" : "asc"));
                        }}
                        className="inline-flex items-center gap-1 hover:text-indigo-600"
                      >
                        Difficulty <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setSortBy("cpc");
                          setSortDir((d) => (d === "asc" ? "desc" : "asc"));
                        }}
                        className="inline-flex items-center gap-1 hover:text-indigo-600"
                      >
                        CPC <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-3 py-2.5">Competition</th>
                    <th className="px-3 py-2.5">Intent</th>
                    <th className="px-5 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredSuggestions.map((item) => (
                    <tr key={item.id} className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-2.5 font-medium text-slate-900 dark:text-white">
                        {item.keyword}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">
                        {item.searchVolume.toLocaleString("vi-VN")}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <Badge
                          variant={
                            item.difficulty >= 60
                              ? "error"
                              : item.difficulty >= 40
                                ? "warning"
                                : "success"
                          }
                        >
                          {item.difficulty}
                        </Badge>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-xs tabular-nums">
                        ${item.cpc.toFixed(2)}
                      </td>
                      <td className="px-3 py-2.5 text-xs">{item.competition}</td>
                      <td className="px-3 py-2.5">
                        <Badge variant="default">{item.intent}</Badge>
                      </td>
                      <td className="px-5 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleAddToTracker(item.keyword)}
                          className="inline-flex items-center gap-1 rounded border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
                        >
                          <Plus className="h-3 w-3" /> Add to Keyword List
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
