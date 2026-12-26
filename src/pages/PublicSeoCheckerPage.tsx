import { useEffect, useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import {
  Search,
  Loader2,
  ShieldCheck,
  AlertTriangle,
  XCircle,
  CheckCircle2,
  Info,
  Globe,
  Gauge,
  FileText,
  DatabaseZap,
  ExternalLink,
} from "lucide-react";
import { useDemo } from "@/context/DemoContext";
import {
  api,
  type ApiLighthouseSeoAudit,
  type PublicIndexCheckResponse,
  type PublicSeoCheckResponse,
} from "@/services/api";
import { Badge } from "@/components/ui/Badge";
import { KpiStrip } from "@/components/ui/KpiStrip";
import { EChartBox } from "@/components/charts/EChartBox";
import { cn } from "@/utils/cn";

function normalizeInputUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export function PublicSeoCheckerPage() {
  const { activeProject, isLiveMode, theme, addToast, setAuthModalOpen } = useDemo();

  const [urlInput, setUrlInput] = useState(() =>
    isLiveMode && activeProject.id !== "0"
      ? `https://${activeProject.domain}`
      : "https://carodlibrary.id.vn"
  );
  const [keywordInput, setKeywordInput] = useState("");
  const [strategy, setStrategy] = useState<"mobile" | "desktop">("mobile");
  const [loading, setLoading] = useState(false);
  const [auditFilter, setAuditFilter] = useState<"all" | "issues" | "pass">("all");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<PublicSeoCheckResponse | null>(null);
  const [indexResult, setIndexResult] = useState<PublicIndexCheckResponse | null>(null);
  const [caps, setCaps] = useState<{
    pagespeed_ready: boolean;
    google_suggest_ready: boolean;
    serp_rank_ready: boolean;
    python_engine_configured: boolean;
  } | null>(null);

  useEffect(() => {
    api.publicTools
      .capabilities()
      .then(setCaps)
      .catch(() => {
        // Ignore capability probe error
      });
  }, []);

  const isDark = theme === "dark";

  const handleRunScan = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetUrl = normalizeInputUrl(urlInput);
    if (!targetUrl) {
      addToast("Chưa nhập URL", "Vui lòng nhập URL website hợp lệ.", "warning");
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const [seoRes, idxRes] = await Promise.allSettled([
        api.publicTools.seoCheck({
          url: targetUrl,
          target_keyword: keywordInput.trim() || undefined,
          strategy,
        }),
        api.publicTools.indexCheck({ url: targetUrl }),
      ]);

      if (seoRes.status === "rejected") {
        throw seoRes.reason;
      }

      setResult(seoRes.value);
      setIndexResult(idxRes.status === "fulfilled" ? idxRes.value : null);
      addToast(
        "Hoàn tất kiểm tra SEO thật",
        `${targetUrl} — Điểm tổng hợp ${seoRes.value.overall_score}/100 (${seoRes.value.rating})`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Không thể kiểm tra URL.";
      setErrorMsg(msg);
      addToast("Lỗi kiểm tra SEO", msg, "error");
    } finally {
      setLoading(false);
    }
  };

  const scoreGaugeOption: EChartsOption = useMemo(() => {
    const val = result?.overall_score ?? 0;
    const color = val >= 90 ? "#16a34a" : val >= 50 ? "#d97706" : "#dc2626";
    return {
      series: [
        {
          type: "gauge",
          startAngle: 205,
          endAngle: -25,
          min: 0,
          max: 100,
          radius: "92%",
          progress: { show: true, width: 12, roundCap: true, itemStyle: { color } },
          axisLine: {
            roundCap: true,
            lineStyle: { width: 12, color: [[1, isDark ? "#1e293b" : "#e2e8f0"]] },
          },
          pointer: { show: false },
          axisTick: { show: false },
          splitLine: { show: false },
          axisLabel: { show: false },
          detail: {
            valueAnimation: true,
            offsetCenter: [0, "5%"],
            fontSize: 30,
            fontWeight: 700,
            color: isDark ? "#f8fafc" : "#0f172a",
            formatter: "{value}",
          },
          title: {
            offsetCenter: [0, "42%"],
            fontSize: 11,
            color: isDark ? "#94a3b8" : "#64748b",
          },
          data: [{ value: val, name: "Google SEO Score" }],
        },
      ],
    };
  }, [result?.overall_score, isDark]);

  const seoAudits: ApiLighthouseSeoAudit[] = useMemo(() => {
    const list = result?.lighthouse.diagnostics?.seo_audits ?? [];
    if (auditFilter === "issues") return list.filter((a) => a.status === "fail" || a.status === "warning");
    if (auditFilter === "pass") return list.filter((a) => a.status === "pass");
    return list;
  }, [result, auditFilter]);

  const auditCounts = useMemo(() => {
    const list = result?.lighthouse.diagnostics?.seo_audits ?? [];
    return {
      total: list.length,
      pass: list.filter((a) => a.status === "pass").length,
      issues: list.filter((a) => a.status === "fail" || a.status === "warning").length,
    };
  }, [result]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
              Google SEO Checker
            </h1>
            <Badge variant="info">Live Google Lighthouse + On-Page</Badge>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Nhập URL bất kỳ và từ khóa mục tiêu để chấm điểm SEO Google (0–100), kiểm tra Core Web Vitals và khả năng lập chỉ mục — không cần đăng nhập.
          </p>
        </div>

        {!isLiveMode && (
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            Đăng nhập để lưu dự án & GSC →
          </button>
        )}
      </div>

      {/* Scanner Input Form */}
      <form
        onSubmit={handleRunScan}
        className="rounded-md border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-5">
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              URL Website cần kiểm tra
            </label>
            <div className="relative">
              <Globe className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://example.com/bai-viet"
                required
                className="w-full rounded-md border border-slate-200 bg-slate-50/70 py-2 pr-3 pl-8 text-sm outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:focus:bg-slate-900"
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Focus Keyword (Tùy chọn)
            </label>
            <input
              type="text"
              value={keywordInput}
              onChange={(e) => setKeywordInput(e.target.value)}
              placeholder="Ví dụ: thiết kế web"
              className="w-full rounded-md border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:focus:bg-slate-900"
            />
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Thiết bị
            </label>
            <select
              value={strategy}
              onChange={(e) => setStrategy(e.target.value as "mobile" | "desktop")}
              className="w-full rounded-md border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="mobile">Mobile</option>
              <option value="desktop">Desktop</option>
            </select>
          </div>

          <div className="flex items-end md:col-span-2">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              {loading ? "Đang quét..." : "Perform Scan"}
            </button>
          </div>
        </div>

        {caps && (
          <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <span>Trạng thái Engine thật:</span>
            <Badge variant={caps.pagespeed_ready ? "success" : "warning"}>
              Lighthouse PSI v5: {caps.pagespeed_ready ? "Sẵn sàng" : "Thiếu API Key"}
            </Badge>
            <Badge variant={caps.google_suggest_ready ? "success" : "default"}>
              Google Suggest: Sẵn sàng
            </Badge>
            <Badge variant={caps.serp_rank_ready ? "success" : "warning"}>
              Google SERP (Serper.dev): {caps.serp_rank_ready ? "Sẵn sàng" : "Chưa gắn SERP_API_KEY"}
            </Badge>
            <Badge variant={caps.python_engine_configured ? "success" : "warning"}>
              Python Crawler/On-page: {caps.python_engine_configured ? "Đã cấu hình" : "Chạy bản Lighthouse"}
            </Badge>
          </div>
        )}
      </form>

      {errorMsg && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* Results */}
      {!result && !loading && (
        <div className="rounded-md border border-dashed border-slate-300 bg-white/70 px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900/50">
          <ShieldCheck className="mx-auto h-10 w-10 text-indigo-500" />
          <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
            Sẵn sàng kiểm tra SEO thật theo chuẩn Google Lighthouse
          </h2>
          <p className="mx-auto mt-1 max-w-xl text-xs text-slate-500 dark:text-slate-400">
            Không sử dụng dữ liệu ảo hay Mock Data. Nhấn <strong>Perform Scan</strong> ở trên để hệ thống gọi trực tiếp Google PageSpeed Insights v5, kiểm tra Indexability và phân tích nội dung HTML của website.
          </p>
        </div>
      )}

      {result && (
        <div className="space-y-6">
          {result.onpage_notice && (
            <div className="rounded-md border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-xs text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/30 dark:text-amber-200">
              {result.onpage_notice}
            </div>
          )}

          {/* Top Score + Category KPIs */}
          <div className="grid gap-4 rounded-md border border-slate-200 bg-white p-4 lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col items-center justify-center border-b border-slate-200 pb-4 lg:col-span-4 lg:border-r lg:border-b-0 lg:pr-4 lg:pb-0 dark:border-slate-800">
              <EChartBox option={scoreGaugeOption} height={190} />
              <div className="mt-1 flex items-center gap-2">
                <Badge
                  variant={
                    result.rating === "Optimized"
                      ? "success"
                      : result.rating === "Needs Work"
                        ? "warning"
                        : "error"
                  }
                >
                  {result.rating}
                </Badge>
                <span className="text-[11px] text-slate-500">
                  {result.strategy.toUpperCase()} • LH {result.lighthouse.diagnostics?.lighthouse_version || "v5"}
                </span>
              </div>
              <a
                href={result.url}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex items-center gap-1 truncate text-xs text-indigo-600 hover:underline dark:text-indigo-400"
              >
                {result.url} <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            <div className="space-y-4 lg:col-span-8">
              <div>
                <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                  <Gauge className="h-4 w-4 text-indigo-500" />
                  Google Lighthouse Scores & Core Web Vitals
                </h2>
                <KpiStrip
                  items={[
                    { label: "Google SEO", value: `${result.lighthouse.seo_score}/100`, trend: "Lighthouse SEO", trendTone: result.lighthouse.seo_score >= 90 ? "positive" : "neutral" },
                    { label: "Performance", value: `${result.lighthouse.performance_score}/100`, trend: "Speed Score", trendTone: result.lighthouse.performance_score >= 90 ? "positive" : "neutral" },
                    { label: "Accessibility", value: `${result.lighthouse.accessibility_score}/100`, trend: "Trợ năng", trendTone: "neutral" },
                    { label: "Best Practices", value: `${result.lighthouse.best_practices_score}/100`, trend: "Chuẩn web", trendTone: "neutral" },
                  ]}
                />
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {[
                  { label: "LCP", val: result.lighthouse.lcp_ms != null ? `${(result.lighthouse.lcp_ms / 1000).toFixed(2)}s` : "—" },
                  { label: "INP", val: result.lighthouse.inp_ms != null ? `${Math.round(result.lighthouse.inp_ms)}ms` : "—" },
                  { label: "CLS", val: result.lighthouse.cls != null ? result.lighthouse.cls.toFixed(3) : "—" },
                  { label: "FCP", val: result.lighthouse.fcp_ms != null ? `${(result.lighthouse.fcp_ms / 1000).toFixed(2)}s` : "—" },
                  { label: "TTFB", val: result.lighthouse.ttfb_ms != null ? `${Math.round(result.lighthouse.ttfb_ms)}ms` : "—" },
                ].map((cwv) => (
                  <div
                    key={cwv.label}
                    className="rounded border border-slate-200 bg-slate-50/70 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/40"
                  >
                    <p className="text-[11px] font-medium text-slate-500">{cwv.label}</p>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">{cwv.val}</p>
                  </div>
                ))}
              </div>

              {indexResult && (
                <div className="flex flex-wrap items-center gap-3 rounded border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-800/30">
                  <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-200">
                    <DatabaseZap className="h-3.5 w-3.5 text-indigo-500" />
                    Indexability:
                  </span>
                  <Badge variant={indexResult.is_indexable ? "success" : "error"}>
                    {indexResult.is_indexable ? "Cho phép Google Index" : indexResult.blocked_reason || "Bị chặn Index"}
                  </Badge>
                  {indexResult.signals.http_status && (
                    <span className="text-slate-500">HTTP {indexResult.signals.http_status}</span>
                  )}
                  {indexResult.google_serp.serp_checked && (
                    <Badge variant={indexResult.google_serp.indexed_on_google ? "success" : "warning"}>
                      Google Search `site:`: {indexResult.google_serp.indexed_on_google ? "Đã có trong kết quả tìm kiếm" : "Chưa thấy trên Google"}
                    </Badge>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Lighthouse SEO Checks List */}
          <div className="rounded-md border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Google Lighthouse SEO Checklist ({auditCounts.pass}/{auditCounts.total} Đạt)
                </h2>
                <p className="text-xs text-slate-500">
                  Các tiêu chí đánh giá trực tiếp từ công cụ Lighthouse của Google
                </p>
              </div>
              <div className="flex items-center gap-1.5 text-xs">
                {[
                  { id: "all", label: `Tất cả (${auditCounts.total})` },
                  { id: "issues", label: `Cần sửa (${auditCounts.issues})` },
                  { id: "pass", label: `Đạt (${auditCounts.pass})` },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setAuditFilter(f.id as "all" | "issues" | "pass")}
                    className={cn(
                      "rounded px-2.5 py-1 font-medium transition-colors",
                      auditFilter === f.id
                        ? "bg-indigo-600 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                    )}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {seoAudits.map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-3 px-4 py-3 text-xs">
                  <div className="flex items-start gap-2.5">
                    {item.status === "pass" ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : item.status === "warning" ? (
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                    ) : item.status === "fail" ? (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    ) : (
                      <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                    )}
                    <div>
                      <p className="font-medium text-slate-900 dark:text-slate-100">{item.title}</p>
                      {item.display_value && (
                        <p className="mt-0.5 text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                          {item.display_value}
                        </p>
                      )}
                      {item.description && (
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {item.description.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")}
                        </p>
                      )}
                    </div>
                  </div>
                  <Badge
                    variant={
                      item.status === "pass"
                        ? "success"
                        : item.status === "warning"
                          ? "warning"
                          : item.status === "fail"
                            ? "error"
                            : "default"
                    }
                  >
                    {item.status.toUpperCase()}
                  </Badge>
                </div>
              ))}
              {seoAudits.length === 0 && (
                <p className="px-4 py-6 text-center text-xs text-slate-500">
                  Không có mục kiểm tra nào thuộc bộ lọc này.
                </p>
              )}
            </div>
          </div>

          {/* Python On-Page Details when available */}
          {result.onpage && (
            <div className="rounded-md border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                  <FileText className="h-4 w-4 text-indigo-500" />
                  Phân tích On-Page & Nội dung (Python Engine — {result.onpage.seo_score}/100)
                </h2>
                <span className="text-xs text-slate-500">
                  Số từ: <strong>{result.onpage.word_count ?? 0}</strong> • Alt ảnh:{" "}
                  <strong>{result.onpage.images?.alt_coverage_percent ?? 100}%</strong>
                </span>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded border border-slate-200 p-3 text-xs dark:border-slate-800">
                  <p className="font-semibold text-slate-700 dark:text-slate-200">
                    Title ({result.onpage.title?.length ?? 0} ký tự)
                  </p>
                  <p className="mt-1 text-slate-600 dark:text-slate-300">
                    {result.onpage.title?.text || "(Không có thẻ title)"}
                  </p>
                </div>
                <div className="rounded border border-slate-200 p-3 text-xs dark:border-slate-800">
                  <p className="font-semibold text-slate-700 dark:text-slate-200">
                    Meta Description ({result.onpage.meta_description?.length ?? 0} ký tự)
                  </p>
                  <p className="mt-1 text-slate-600 dark:text-slate-300">
                    {result.onpage.meta_description?.text || "(Không có meta description)"}
                  </p>
                </div>
              </div>

              {(result.onpage.issues?.length ?? 0) > 0 && (
                <div className="mt-3 divide-y divide-slate-100 rounded border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {result.onpage.issues?.map((issue, idx) => (
                    <div key={`${issue.code}-${idx}`} className="flex items-start justify-between gap-2 px-3 py-2 text-xs">
                      <div>
                        <p className="font-medium text-slate-900 dark:text-white">{issue.message}</p>
                        <p className="text-[11px] text-slate-500">{issue.recommendation}</p>
                      </div>
                      <Badge
                        variant={
                          issue.severity === "critical" || issue.severity === "high"
                            ? "error"
                            : issue.severity === "medium"
                              ? "warning"
                              : "info"
                        }
                      >
                        {issue.severity}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
