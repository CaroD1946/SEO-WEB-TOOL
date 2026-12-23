import { useMemo, useState } from "react";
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
import type { SearchIntent } from "@/types/seo";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { EChartBox } from "@/components/charts/EChartBox";
import { downloadCsv } from "@/utils/csv";

const SAMPLE_SEEDS = [
  "SEO Website",
  "Minecraft Server",
  "Web Development",
  "Phụ kiện ô tô",
];

export function KeywordResearchPage() {
  const { activeProject, addKeyword, rankings, addToast, theme } = useDemo();
  const [seedInput, setSeedInput] = useState("SEO Website");
  const [activeQuery, setActiveQuery] = useState("SEO Website");
  const [country, setCountry] = useState("VN");
  const [language, setLanguage] = useState("Tiếng Việt");
  const [engine, setEngine] = useState("Google");

  const [tableSearch, setTableSearch] = useState("");
  const [intentFilter, setIntentFilter] = useState<string>("ALL");
  const [sortBy, setSortBy] = useState<"volume" | "difficulty" | "cpc">("volume");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const dataset = useMemo(
    () => findMockKeywordDataset(activeQuery),
    [activeQuery]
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
          areaStyle: { color: "rgba(79,70,229,0.16)" },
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
          barWidth: 16,
          itemStyle: { color: "#2563eb", borderRadius: [0, 6, 6, 0] },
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

  const handleAddToTracker = (kwText: string) => {
    const exists = rankings.some(
      (r) =>
        r.projectId === activeProject.id &&
        r.keyword.toLowerCase() === kwText.toLowerCase()
    );
    if (exists) {
      addToast("Từ khóa đã tồn tại", `"${kwText}" đã có trong Rank Tracker của ${activeProject.domain}.`, "warning");
      return;
    }
    const entry = createMockKeywordEntry(activeProject.id, kwText, country, "Desktop");
    addKeyword(entry);
    addToast(
      "Đã thêm vào Rank Tracker",
      `"${kwText}" đã được lưu vào danh sách theo dõi của ${activeProject.domain}.`
    );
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
    <div className="space-y-5">
      <DemoBanner message="Tra cứu từ khóa từ tập Mock Dataset chuẩn bị sẵn. Nếu nhập từ khóa chưa có trong bộ dữ liệu mẫu, hệ thống sẽ báo không có dữ liệu thay vì tự bịa số liệu Google." />

      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
          Keyword Research – Nghiên cứu Từ khóa
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Các từ khóa mẫu có sẵn:{" "}
          {SAMPLE_SEEDS.map((s, idx) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setSeedInput(s);
                setActiveQuery(s);
              }}
              className="mr-1.5 font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              {s}
              {idx < SAMPLE_SEEDS.length - 1 ? "," : ""}
            </button>
          ))}
        </p>
      </div>

      {/* Search Box */}
      <Card>
        <CardContent className="p-4">
          <form onSubmit={handleSearch} className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="relative md:col-span-4">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={seedInput}
                onChange={(e) => setSeedInput(e.target.value)}
                placeholder="Nhập Seed Keyword (vd: SEO Website, Minecraft Server...)"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-10 text-sm outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <select
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium md:col-span-2 dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="VN">Việt Nam (VN)</option>
              <option value="US">Hoa Kỳ (US)</option>
              <option value="GB">Anh (UK)</option>
            </select>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium md:col-span-2 dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="Tiếng Việt">Tiếng Việt</option>
              <option value="Tiếng Anh">Tiếng Anh</option>
            </select>
            <select
              value={engine}
              onChange={(e) => setEngine(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium md:col-span-2 dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="Google">Google</option>
              <option value="Bing">Bing</option>
            </select>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 md:col-span-2"
            >
              Tra cứu (Mock)
            </button>
          </form>
        </CardContent>
      </Card>

      {!dataset ? (
        <Card>
          <CardContent className="py-12 text-center">
            <SearchX className="mx-auto h-11 w-11 text-slate-300 dark:text-slate-600" />
            <h2 className="mt-3 text-base font-bold text-slate-800 dark:text-slate-100">
              Không có dữ liệu mẫu cho từ khóa "{activeQuery}"
            </h2>
            <p className="mx-auto mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
              Theo nguyên tắc minh bạch Demo, hệ thống không tự bịa số liệu Google cho từ khóa ngoài bộ Mock Dataset ({KEYWORD_RESEARCH_DATASETS.length} chủ đề mẫu). Hãy chọn nhanh một chủ đề dưới đây:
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
                  className="rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
                >
                  {s}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Overview + Trend + Intent Groups */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            <Card className="xl:col-span-7">
              <CardHeader>
                <div>
                  <CardTitle>
                    Tổng quan từ khóa: "{dataset.displayKeyword}"
                  </CardTitle>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {country} • {language} • {engine} (Mock Dataset)
                  </p>
                </div>
                <Badge variant="primary">{dataset.overview.intent}</Badge>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                    <p className="text-[11px] text-slate-500">Search Volume</p>
                    <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                      {dataset.overview.searchVolume.toLocaleString("vi-VN")}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                    <p className="text-[11px] text-slate-500">Difficulty (KD)</p>
                    <p className="mt-1 text-xl font-bold text-indigo-600">
                      {dataset.overview.difficulty}/100
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                    <p className="text-[11px] text-slate-500">CPC (Ước tính)</p>
                    <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                      ${dataset.overview.cpc.toFixed(2)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                    <p className="text-[11px] text-slate-500">Competition</p>
                    <p className="mt-1 text-xl font-bold text-amber-600">
                      {dataset.overview.competition}
                    </p>
                  </div>
                </div>
                <EChartBox option={trendOption} height={175} />
              </CardContent>
            </Card>

            <div className="flex flex-col gap-5 xl:col-span-5">
              <Card>
                <CardHeader>
                  <CardTitle>Phân nhóm Keyword Groups (Intent)</CardTitle>
                </CardHeader>
                <CardContent>
                  <EChartBox option={groupBarOption} height={150} />
                </CardContent>
              </Card>

              <Card className="flex-1">
                <CardHeader>
                  <CardTitle className="flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-indigo-500" />
                    Related Keywords (Biến thể liên quan)
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {dataset.relatedKeywords.map((rk) => (
                      <button
                        key={rk}
                        type="button"
                        onClick={() => handleAddToTracker(rk)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        title="Nhấn để thêm vào Rank Tracker"
                      >
                        <Plus className="h-3 w-3 text-indigo-500" />
                        {rk}
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Keyword Suggestions Table */}
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2.5">
                <CardTitle>Keyword Suggestions ({filteredSuggestions.length})</CardTitle>
                <input
                  type="text"
                  value={tableSearch}
                  onChange={(e) => setTableSearch(e.target.value)}
                  placeholder="Lọc trong bảng gợi ý..."
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                />
                <select
                  value={intentFilter}
                  onChange={(e) => setIntentFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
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
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
              >
                <Download className="h-4 w-4 text-emerald-600" />
                Export CSV
              </button>
            </CardHeader>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50 text-xs font-semibold text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/60">
                  <tr>
                    <th className="px-5 py-3">Keyword</th>
                    <th className="px-3 py-3 text-right">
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
                    <th className="px-3 py-3 text-right">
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
                    <th className="px-3 py-3 text-right">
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
                    <th className="px-3 py-3">Competition</th>
                    <th className="px-3 py-3">Intent</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredSuggestions.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3 font-semibold text-slate-900 dark:text-white">
                        {item.keyword}
                      </td>
                      <td className="px-3 py-3 text-right font-medium">
                        {item.searchVolume.toLocaleString("vi-VN")}
                      </td>
                      <td className="px-3 py-3 text-right">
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
                      <td className="px-3 py-3 text-right font-mono text-xs">
                        ${item.cpc.toFixed(2)}
                      </td>
                      <td className="px-3 py-3 text-xs">{item.competition}</td>
                      <td className="px-3 py-3">
                        <Badge variant="default">{item.intent}</Badge>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleAddToTracker(item.keyword)}
                          className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
                        >
                          <Plus className="h-3.5 w-3.5" /> Add to Keyword List
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
