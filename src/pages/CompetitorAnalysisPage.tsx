import { useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import { Swords, Search, Loader2, ExternalLink } from "lucide-react";
import { useDemo } from "@/context/DemoContext";
import { api, type CompetitorCompareResponse } from "@/services/api";
import { Badge } from "@/components/ui/Badge";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { KpiStrip } from "@/components/ui/KpiStrip";
import { EChartBox } from "@/components/charts/EChartBox";

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export function CompetitorAnalysisPage() {
  const { activeProject, isLiveMode, addToast, theme } = useDemo();

  const [yourUrl, setYourUrl] = useState(() =>
    isLiveMode && activeProject.id !== "0"
      ? `https://${activeProject.domain}`
      : "https://carodlibrary.id.vn"
  );
  const [competitorUrl, setCompetitorUrl] = useState("");
  const [keyword, setKeyword] = useState("");
  const [country, setCountry] = useState("VN");
  const [strategy, setStrategy] = useState<"mobile" | "desktop">("mobile");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<CompetitorCompareResponse | null>(null);

  const isDark = theme === "dark";

  const handleCompare = async (e: React.FormEvent) => {
    e.preventDefault();
    const u1 = normalizeUrl(yourUrl);
    const u2 = normalizeUrl(competitorUrl);
    if (!u1 || !u2) {
      addToast("Thiếu URL", "Vui lòng nhập đầy đủ URL của bạn và URL đối thủ.", "warning");
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.publicTools.competitorCompare({
        your_url: u1,
        competitor_url: u2,
        keyword: keyword.trim() || undefined,
        country,
        strategy,
      });
      setResult(res);
      addToast("Hoàn tất so sánh đối thủ thật", `${u1} vs ${u2}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Không thể so sánh 2 website.";
      setErrorMsg(msg);
      addToast("Lỗi so sánh đối thủ", msg, "error");
    } finally {
      setLoading(false);
    }
  };

  const compareOption: EChartsOption = useMemo(() => {
    if (!result) return {};
    const y = result.your_lighthouse;
    const c = result.competitor_lighthouse;
    return {
      tooltip: { trigger: "axis" },
      legend: {
        top: 0,
        left: 0,
        textStyle: { color: isDark ? "#cbd5e1" : "#475569", fontSize: 12 },
      },
      grid: { left: 48, right: 20, top: 38, bottom: 28 },
      xAxis: {
        type: "category",
        data: ["Performance", "SEO Score", "Accessibility", "Best Practices"],
        axisLabel: { color: isDark ? "#cbd5e1" : "#334155", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        min: 0,
        max: 100,
        splitLine: { lineStyle: { color: isDark ? "#1e293b" : "#f1f5f9" } },
      },
      series: [
        {
          name: result.your_url,
          type: "bar",
          barWidth: 24,
          itemStyle: { color: "#4f46e5", borderRadius: [4, 4, 0, 0] },
          data: [y.performance_score, y.seo_score, y.accessibility_score, y.best_practices_score],
        },
        {
          name: result.competitor_url,
          type: "bar",
          barWidth: 24,
          itemStyle: { color: "#0ea5e9", borderRadius: [4, 4, 0, 0] },
          data: [c.performance_score, c.seo_score, c.accessibility_score, c.best_practices_score],
        },
      ],
    };
  }, [result, isDark]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
          Competitor Analysis (Live Comparison)
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          So sánh đối đầu trực tiếp giữa website của bạn và đối thủ bằng Google PageSpeed Insights v5 &amp; thứ hạng Google SERP thật (Serper.dev)
        </p>
      </div>

      <DemoBanner
        message="So sánh trực tiếp qua Google PageSpeed Insights v5 và Serper.dev Google SERP (không dùng số liệu ước lượng giả)."
        liveMessage="So sánh đối đầu trực tiếp bằng Google Lighthouse PSI v5 và Serper.dev Google SERP."
      />

      <form
        onSubmit={handleCompare}
        className="grid grid-cols-1 gap-3 rounded-md border border-slate-200 bg-white p-4 md:grid-cols-12 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="md:col-span-3">
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            URL Website của bạn
          </label>
          <input
            type="text"
            value={yourUrl}
            onChange={(e) => setYourUrl(e.target.value)}
            placeholder="https://carodlibrary.id.vn"
            required
            className="w-full rounded-md border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
        <div className="md:col-span-3">
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            URL Đối thủ cần so sánh
          </label>
          <input
            type="text"
            value={competitorUrl}
            onChange={(e) => setCompetitorUrl(e.target.value)}
            placeholder="https://doithu.com"
            required
            className="w-full rounded-md border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
        <div className="md:col-span-3">
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            Từ khóa đối chiếu Google (Tùy chọn)
          </label>
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="vd: thiết kế web chuẩn seo"
            className="w-full rounded-md border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
        <div className="md:col-span-1">
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            Thiết bị
          </label>
          <select
            value={strategy}
            onChange={(e) => setStrategy(e.target.value as "mobile" | "desktop")}
            className="w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="mobile">Mobile</option>
            <option value="desktop">Desktop</option>
          </select>
        </div>
        <div className="flex items-end gap-1.5 md:col-span-2">
          <select
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="w-20 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="VN">VN</option>
            <option value="US">US</option>
          </select>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
            So sánh
          </button>
        </div>
      </form>

      {errorMsg && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {!result && !loading && (
        <div className="rounded-md border border-dashed border-slate-300 bg-white/70 py-12 text-center dark:border-slate-700 dark:bg-slate-900/50">
          <Swords className="mx-auto h-9 w-9 text-indigo-500" />
          <p className="mt-3 text-sm font-medium text-slate-800 dark:text-slate-100">
            Nhập URL website đối thủ để đối chiếu dữ liệu thật
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Hệ thống sẽ đo Google Lighthouse (Performance, SEO, Core Web Vitals) cho cả 2 trang và kiểm tra vị trí Google thực tế cho từ khóa mục tiêu.
          </p>
        </div>
      )}

      {result && (
        <>
          <KpiStrip
            items={[
              {
                label: "Google SEO Score",
                value: `${result.your_lighthouse.seo_score} vs ${result.competitor_lighthouse.seo_score}`,
                trend: "Bạn vs Đối thủ (/100)",
                trendTone:
                  result.your_lighthouse.seo_score >= result.competitor_lighthouse.seo_score
                    ? "positive"
                    : "negative",
              },
              {
                label: "Performance Score",
                value: `${result.your_lighthouse.performance_score} vs ${result.competitor_lighthouse.performance_score}`,
                trend: `${result.strategy.toUpperCase()} Speed`,
                trendTone:
                  result.your_lighthouse.performance_score >= result.competitor_lighthouse.performance_score
                    ? "positive"
                    : "negative",
              },
              {
                label: "LCP Speed",
                value: `${
                  result.your_lighthouse.lcp_ms != null
                    ? `${(result.your_lighthouse.lcp_ms / 1000).toFixed(2)}s`
                    : "—"
                } vs ${
                  result.competitor_lighthouse.lcp_ms != null
                    ? `${(result.competitor_lighthouse.lcp_ms / 1000).toFixed(2)}s`
                    : "—"
                }`,
                trend: "Nhỏ hơn là nhanh hơn",
                trendTone: "neutral",
              },
              {
                label: "Google SERP Position",
                value: result.serp_comparison
                  ? `${result.serp_comparison.your_position ? `#${result.serp_comparison.your_position}` : "Ngoài 100"} vs ${
                      result.serp_comparison.competitor_position
                        ? `#${result.serp_comparison.competitor_position}`
                        : "Ngoài 100"
                    }`
                  : "Chưa nhập từ khóa",
                trend: result.serp_comparison ? `"${result.serp_comparison.keyword}"` : "Nhập từ khóa để check SERP",
                trendTone: "neutral",
              },
            ]}
          />

          <section className="rounded-md border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Google Lighthouse Head-to-Head ({result.strategy.toUpperCase()})
              </h2>
              <Badge variant="success">Live Google PSI v5</Badge>
            </div>
            <EChartBox option={compareOption} height={240} />
          </section>

          {result.serp_comparison && result.serp_comparison.top_results.length > 0 && (
            <section className="overflow-hidden rounded-md border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Top 10 Google SERP thật cho "{result.serp_comparison.keyword}" ({result.serp_comparison.country})
                </h2>
                <Badge variant="info">Serper.dev Live SERP</Badge>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {result.serp_comparison.top_results.map((item) => (
                  <div key={item.position} className="flex items-start justify-between gap-3 px-5 py-2.5 text-xs">
                    <div className="min-w-0">
                      <span className="mr-2 font-semibold text-indigo-600">#{item.position}</span>
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-slate-900 hover:underline dark:text-slate-100"
                      >
                        {item.title} <ExternalLink className="h-3 w-3" />
                      </a>
                      <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">{item.url}</p>
                    </div>
                    <Badge variant="default">{item.domain}</Badge>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
