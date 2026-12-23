import { useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import { Plus, Trash2, Swords } from "lucide-react";
import { useDemo } from "@/context/DemoContext";
import { createMockCompetitor } from "@/mock/competitors";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { EChartBox } from "@/components/charts/EChartBox";

export function CompetitorAnalysisPage() {
  const {
    activeProject,
    competitors,
    addCompetitor,
    deleteCompetitor,
    addKeyword,
    addToast,
    theme,
  } = useDemo();

  const [domainInput, setDomainInput] = useState("");
  const projectCompetitors = useMemo(
    () => competitors.filter((c) => c.projectId === activeProject.id),
    [competitors, activeProject.id]
  );
  const [selectedId, setSelectedId] = useState<string>("");

  const activeCompetitor =
    projectCompetitors.find((c) => c.id === selectedId) || projectCompetitors[0] || null;

  const isDark = theme === "dark";

  const compareOption: EChartsOption = useMemo(() => {
    if (!activeCompetitor) return {};
    return {
      tooltip: { trigger: "axis" },
      legend: {
        top: 0,
        textStyle: { color: isDark ? "#cbd5e1" : "#475569", fontSize: 12 },
      },
      grid: { left: 48, right: 20, top: 38, bottom: 28 },
      xAxis: {
        type: "category",
        data: ["Organic Keywords", "SEO Health Score", "Traffic (x100)"],
        axisLabel: { color: isDark ? "#cbd5e1" : "#334155", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { color: isDark ? "#1e293b" : "#f1f5f9" } },
      },
      series: [
        {
          name: `${activeProject.domain} (Bạn)`,
          type: "bar",
          barWidth: 26,
          itemStyle: { color: "#4f46e5", borderRadius: [6, 6, 0, 0] },
          data: [
            activeProject.totalKeywords,
            activeProject.seoScore,
            Math.round(activeProject.organicClicks / 100),
          ],
        },
        {
          name: `${activeCompetitor.domain} (Đối thủ Mock)`,
          type: "bar",
          barWidth: 26,
          itemStyle: { color: "#0ea5e9", borderRadius: [6, 6, 0, 0] },
          data: [
            activeCompetitor.organicKeywords,
            activeCompetitor.seoHealthScore,
            Math.round(activeCompetitor.estimatedTraffic / 100),
          ],
        },
      ],
    };
  }, [activeProject, activeCompetitor, isDark]);

  const handleAddCompetitor = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = domainInput.trim();
    if (!raw || !raw.includes(".")) {
      addToast("Domain chưa hợp lệ", "Vui lòng nhập tên miền đối thủ mẫu (vd: competitor.vn).", "warning");
      return;
    }
    const created = createMockCompetitor(activeProject.id, raw);
    addCompetitor(created);
    setSelectedId(created.id);
    setDomainInput("");
    addToast("Đã thêm đối thủ mẫu", `${created.domain} đã được sinh số liệu so sánh Mock.`);
  };

  return (
    <div className="space-y-5">
      <DemoBanner message="Tất cả chỉ số đối thủ (Organic Keywords, Estimated Traffic, Keyword Gap) đều là Mock Data minh họa — KHÔNG thu thập dữ liệu thật từ website đối thủ." />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Competitor Analysis – Phân tích Đối thủ
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            So sánh <strong>{activeProject.domain}</strong> với các domain đối thủ mẫu
          </p>
        </div>

        <form onSubmit={handleAddCompetitor} className="flex items-center gap-2">
          <input
            type="text"
            value={domainInput}
            onChange={(e) => setDomainInput(e.target.value)}
            placeholder="Nhập domain đối thủ mẫu (vd: shopdoi-thu.vn)"
            className="w-64 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" /> So sánh đối thủ
          </button>
        </form>
      </div>

      {/* Competitor Selector Pills */}
      {projectCompetitors.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {projectCompetitors.map((comp) => {
            const isSel = activeCompetitor?.id === comp.id;
            return (
              <div
                key={comp.id}
                className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  isSel
                    ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                    : "border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedId(comp.id)}
                  className="inline-flex items-center gap-1.5"
                >
                  <Swords className="h-3.5 w-3.5" />
                  {comp.domain}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    deleteCompetitor(comp.id);
                    addToast("Đã xóa đối thủ mẫu", comp.domain, "info");
                  }}
                  className="text-slate-400 hover:text-rose-600"
                  title="Xóa"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {!activeCompetitor ? (
        <Card>
          <CardContent className="py-12 text-center text-xs text-slate-500">
            Chưa có đối thủ mẫu cho dự án này. Hãy nhập một tên miền ở ô phía trên để tạo dữ liệu so sánh Mock.
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">Organic Keywords (Mock)</p>
                <p className="mt-1 text-2xl font-bold">{activeCompetitor.organicKeywords}</p>
                <p className="mt-1 text-[11px] text-slate-400">Đối thủ: {activeCompetitor.domain}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">Estimated Traffic (Mock)</p>
                <p className="mt-1 text-2xl font-bold text-indigo-600">
                  {activeCompetitor.estimatedTraffic.toLocaleString("vi-VN")}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">Lượt truy cập/tháng giả lập</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">Keyword Overlap</p>
                <p className="mt-1 text-2xl font-bold text-emerald-600">
                  {activeCompetitor.keywordOverlapPct}%
                </p>
                <p className="mt-1 text-[11px] text-slate-400">Tỷ lệ trùng từ khóa (Mock)</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">Competitor Avg Position</p>
                <p className="mt-1 text-2xl font-bold">#{activeCompetitor.avgPosition}</p>
                <p className="mt-1 text-[11px] text-slate-400">SEO Score: {activeCompetitor.seoHealthScore}/100</p>
              </CardContent>
            </Card>
          </div>

          {/* Domain Comparison Chart */}
          <Card>
            <CardHeader>
              <CardTitle>
                Domain Comparison: {activeProject.domain} vs {activeCompetitor.domain} (Mock Data)
              </CardTitle>
              <Badge variant="demo">Mock Comparison</Badge>
            </CardHeader>
            <CardContent>
              <EChartBox option={compareOption} height={250} />
            </CardContent>
          </Card>

          {/* Shared Keywords & Keyword Gap */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Shared Keywords ({activeCompetitor.sharedKeywords.length})</CardTitle>
                <span className="text-xs text-slate-500">Từ khóa cả 2 domain cùng xếp hạng (Mock)</span>
              </CardHeader>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 bg-slate-50 text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/60">
                    <tr>
                      <th className="px-4 py-2.5">Keyword</th>
                      <th className="px-3 py-2.5 text-right">Volume</th>
                      <th className="px-3 py-2.5 text-right">Bạn</th>
                      <th className="px-4 py-2.5 text-right">Đối thủ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {activeCompetitor.sharedKeywords.map((sk) => (
                      <tr key={sk.keyword}>
                        <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-white">
                          {sk.keyword}
                        </td>
                        <td className="px-3 py-2.5 text-right">{sk.volume.toLocaleString("vi-VN")}</td>
                        <td className="px-3 py-2.5 text-right font-bold text-indigo-600">
                          #{sk.ourPosition}
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold text-sky-600">
                          #{sk.competitorPosition}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Keyword Gap ({activeCompetitor.keywordGap.length})</CardTitle>
                <span className="text-xs text-slate-500">Từ khóa đối thủ có nhưng bạn chưa có (Mock)</span>
              </CardHeader>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 bg-slate-50 text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/60">
                    <tr>
                      <th className="px-4 py-2.5">Keyword</th>
                      <th className="px-3 py-2.5 text-right">Volume</th>
                      <th className="px-3 py-2.5 text-right">Đối thủ</th>
                      <th className="px-4 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {activeCompetitor.keywordGap.map((gap) => (
                      <tr key={gap.keyword}>
                        <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-white">
                          {gap.keyword}
                          <div className="mt-0.5 flex gap-1">
                            <Badge variant="default">{gap.intent}</Badge>
                            <Badge variant={gap.opportunity === "High" ? "success" : "info"}>
                              {gap.opportunity} Opp
                            </Badge>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right">{gap.volume.toLocaleString("vi-VN")}</td>
                        <td className="px-3 py-2.5 text-right font-semibold text-sky-600">
                          #{gap.competitorPosition}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              addKeyword({
                                id: `kw-gap-${Date.now()}`,
                                projectId: activeProject.id,
                                keyword: gap.keyword,
                                intent: gap.intent,
                                position: 25,
                                previousPosition: 28,
                                searchVolume: gap.volume,
                                difficulty: gap.difficulty,
                                rankingUrl: "/planned-article",
                                country: "VN",
                                device: "Mobile",
                                lastUpdated: "Từ Keyword Gap (Mock)",
                                history: [
                                  { date: "10/12", position: 28 },
                                  { date: "17/12", position: 26 },
                                  { date: "23/12", position: 25 },
                                ],
                              });
                              addToast("Đã thêm từ Keyword Gap", `"${gap.keyword}" đã vào Rank Tracker.`);
                            }}
                            className="rounded-lg bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
                          >
                            + Track
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
