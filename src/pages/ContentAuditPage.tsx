import { useCallback, useEffect, useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import {
  FileCode2,
  FileText,
  Globe,
  Play,
  RotateCcw,
  Copy,
  Eye,
  Loader2,
  Database,
} from "lucide-react";
import { useDemo } from "@/context/DemoContext";
import { CONTENT_AUDIT_PRESETS } from "@/mock/content-audit";
import { analyzeSeoContent } from "@/utils/contentAnalyzer";
import { useJobPolling } from "@/hooks/useJobPolling";
import {
  ApiError,
  contentAuditApi,
  getActiveApiWebsiteId,
  getAuthToken,
  websitesApi,
} from "@/services/api";
import type { ApiCrawledPage, ApiPythonIssue } from "@/types/api";
import type { ContentCheckItem } from "@/types/seo";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { EChartBox } from "@/components/charts/EChartBox";
import { cn } from "@/utils/cn";

function mapSeverity(sev?: string): ContentCheckItem["severity"] {
  const s = (sev || "").toLowerCase();
  if (s === "critical" || s === "error") return "critical";
  if (s === "warning" || s === "warn") return "warning";
  if (s === "passed" || s === "pass" || s === "ok") return "passed";
  return "suggestion";
}

function mapCategory(cat?: string): ContentCheckItem["category"] {
  const c = (cat || "").toLowerCase();
  if (c.includes("title") || c.includes("meta")) return "Title & Meta";
  if (c.includes("heading") || c.includes("h1") || c.includes("h2")) return "Headings";
  if (c.includes("media") || c.includes("image") || c.includes("link") || c.includes("alt")) {
    return "Media & Links";
  }
  return "Keywords & Content";
}

function mapCrawledPageToView(page: ApiCrawledPage) {
  const audit = page.audit_data || {};
  const rawIssues: ApiPythonIssue[] =
    (audit.checks && audit.checks.length > 0 ? audit.checks : audit.issues) || [];

  const checks: ContentCheckItem[] = rawIssues.map((item, idx) => ({
    id: item.code || `py-chk-${idx}`,
    category: mapCategory(item.category),
    label: item.label || item.title || item.code || `Tiêu chí #${idx + 1}`,
    severity: mapSeverity(item.severity),
    score: item.score ?? (mapSeverity(item.severity) === "passed" ? 10 : 0),
    maxScore: item.max_score ?? 10,
    measured: item.measured || (page.title ? `Title: ${page.title}` : page.url),
    recommended: item.recommended || "Theo chuẩn SEO On-page",
    recommendation:
      item.recommendation || item.message || "Kiểm tra và tối ưu thẻ liên quan.",
  }));

  const categoryScores =
    audit.category_scores && audit.category_scores.length > 0
      ? audit.category_scores.map((c) => ({
          category: c.category,
          score: c.score,
          maxScore: c.max_score,
        }))
      : [
          {
            category: "Tổng thể On-Page",
            score: page.seo_score ?? audit.seo_score ?? 0,
            maxScore: 100,
          },
        ];

  return {
    totalScore: page.seo_score ?? audit.seo_score ?? 0,
    categoryScores,
    metrics: {
      wordCount: page.word_count ?? audit.word_count ?? 0,
      keywordDensity: audit.keyword_density ?? 0,
      avgSentenceWords: audit.avg_sentence_words ?? 0,
    },
    checks,
  };
}

export function ContentAuditPage() {
  const { activeProject, addToast, theme } = useDemo();

  const initialPreset =
    CONTENT_AUDIT_PRESETS.find((p) => p.projectId === activeProject.id) ||
    CONTENT_AUDIT_PRESETS[0];

  const hasToken = !!getAuthToken();
  const activeWebsiteId = getActiveApiWebsiteId();
  const isApiMode = hasToken && activeWebsiteId !== null;

  const [inputTab, setInputTab] = useState<"url" | "html" | "text">(
    isApiMode ? "url" : "html"
  );
  const [urlInput, setUrlInput] = useState(initialPreset.url);
  const [htmlInput, setHtmlInput] = useState(initialPreset.html);
  const [textInput, setTextInput] = useState(
    `Hướng Dẫn Tối Ưu SEO On-Page Cho Website Doanh Nghiệp\nTìm hiểu cách tối ưu Title, Meta Description, Heading và mật độ từ khóa chuẩn SEO.\nViệc tối ưu SEO On-Page giúp công cụ tìm kiếm hiểu đúng chủ đề trang web. Hãy đảm bảo mỗi trang chỉ có 1 thẻ H1 duy nhất, độ dài bài viết đủ sâu và các thẻ H2 chia bố cục mạch lạc.`
  );
  const [targetKeyword, setTargetKeyword] = useState(initialPreset.targetKeyword);
  const [analyzedKey, setAnalyzedKey] = useState(0);
  const [detailCheck, setDetailCheck] = useState<ContentCheckItem | null>(null);

  const [apiLatestPage, setApiLatestPage] = useState<ApiCrawledPage | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [loadingApi, setLoadingApi] = useState(false);

  const fetchLatestAudit = useCallback(async () => {
    if (!isApiMode || activeWebsiteId === null) return;
    setLoadingApi(true);
    try {
      const [site, res] = await Promise.all([
        websitesApi.get(activeWebsiteId),
        contentAuditApi.list(activeWebsiteId),
      ]);
      setUrlInput((prev) =>
        prev === initialPreset.url ? site.base_url : prev
      );
      setApiLatestPage(res.latest);
    } catch {
      // Keep local fallback if API not reachable
    } finally {
      setLoadingApi(false);
    }
  }, [activeWebsiteId, initialPreset.url, isApiMode]);

  useEffect(() => {
    fetchLatestAudit();
  }, [fetchLatestAudit]);

  const {
    job,
    isPolling,
    error: pollingError,
    startPolling,
  } = useJobPolling({
    intervalMs: 1800,
    onComplete: () => {
      addToast(
        "Hoàn tất Content Audit",
        "Python SEO Engine đã phân tích URL thật và lưu kết quả."
      );
      void fetchLatestAudit();
    },
    onError: (msg) => {
      setApiError(msg);
      addToast("Content Audit thất bại", msg, "error");
    },
  });

  const localResult = useMemo(() => {
    void analyzedKey;
    if (inputTab === "text") {
      return analyzeSeoContent(textInput, "text", targetKeyword, activeProject.domain);
    }
    return analyzeSeoContent(htmlInput, "html", targetKeyword, activeProject.domain);
  }, [inputTab, htmlInput, textInput, targetKeyword, activeProject.domain, analyzedKey]);

  const result = useMemo(() => {
    if (inputTab === "url" && isApiMode && apiLatestPage) {
      return mapCrawledPageToView(apiLatestPage);
    }
    return localResult;
  }, [apiLatestPage, inputTab, isApiMode, localResult]);

  const isDark = theme === "dark";

  const scoreGaugeOption: EChartsOption = useMemo(
    () => ({
      series: [
        {
          type: "gauge",
          startAngle: 205,
          endAngle: -25,
          min: 0,
          max: 100,
          radius: "92%",
          progress: {
            show: true,
            width: 12,
            roundCap: true,
            itemStyle: {
              color:
                result.totalScore >= 85
                  ? "#16a34a"
                  : result.totalScore >= 65
                    ? "#4f46e5"
                    : "#dc2626",
            },
          },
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
            offsetCenter: [0, "6%"],
            fontSize: 28,
            fontWeight: 600,
            color: isDark ? "#f8fafc" : "#0f172a",
            formatter: "{value}",
          },
          title: {
            offsetCenter: [0, "42%"],
            fontSize: 11,
            color: isDark ? "#94a3b8" : "#64748b",
          },
          data: [{ value: result.totalScore, name: "SEO Score / 100" }],
        },
      ],
    }),
    [result.totalScore, isDark]
  );

  const handleAnalyzeUrl = async () => {
    if (isApiMode && activeWebsiteId !== null) {
      setApiError(null);
      try {
        const res = await contentAuditApi.analyze(activeWebsiteId, {
          input_type: "url",
          target_url: urlInput.trim(),
          target_keyword: targetKeyword.trim() || undefined,
        });
        addToast(
          "Đang phân tích URL qua Python Engine",
          `Job ${res.job_id.slice(0, 8)}... đang chạy.`,
          "info"
        );
        startPolling(res.job_id);
      } catch (err) {
        const msg =
          err instanceof ApiError
            ? err.message
            : "Không thể gửi yêu cầu Content Audit.";
        setApiError(msg);
        addToast("Lỗi Content Audit", msg, "error");
      }
      return;
    }

    const found = CONTENT_AUDIT_PRESETS.find(
      (p) =>
        p.url.toLowerCase() === urlInput.trim().toLowerCase() ||
        urlInput.trim().toLowerCase().includes(p.url.replace("https://", "").split("/")[0])
    );
    if (found) {
      setHtmlInput(found.html);
      setTargetKeyword(found.targetKeyword);
      setInputTab("html");
      setAnalyzedKey((k) => k + 1);
      addToast("Đã nạp HTML mẫu từ URL", `Đang phân tích cấu trúc HTML mô phỏng của ${found.url}.`);
    } else {
      addToast(
        "Chưa đăng nhập API Laravel",
        "Hãy đăng nhập ở My Projects để phân tích URL thật, hoặc dùng tab HTML/Văn bản!",
        "warning"
      );
    }
  };

  const handleCopyRec = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      addToast("Đã sao chép khuyến nghị", text);
    } catch {
      addToast("Đã ghi nhận khuyến nghị", text, "info");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Content Audit
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Chấm điểm Title, Meta Description, H1/H2/H3, mật độ từ khóa, Word Count, Alt ảnh và liên kết
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (inputTab === "url" && isApiMode) {
              void handleAnalyzeUrl();
            } else {
              setAnalyzedKey((k) => k + 1);
              addToast("Đã phân tích lại nội dung", `Điểm hiện tại: ${result.totalScore}/100`);
            }
          }}
          disabled={isPolling}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900"
        >
          <RotateCcw className={cn("h-3.5 w-3.5", isPolling && "animate-spin")} /> Re-analyze
        </button>
      </div>

      {isApiMode && inputTab === "url" ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 shrink-0" />
            <span>
              Tab <strong>Nhập URL thật</strong> đang kết nối <strong>Python On-page Analyzer</strong> qua Laravel Queue.
              {apiLatestPage && (
                <> Kết quả mới nhất: <span className="font-mono">{apiLatestPage.url}</span></>
              )}
            </span>
          </div>
          {isPolling && job && (
            <span className="font-mono text-[11px]">
              Job: {job.status} ({job.progress_pct}%)
            </span>
          )}
        </div>
      ) : (
        <DemoBanner message="Tab HTML và Văn bản được tính toán trực tiếp tại chỗ bằng JavaScript (DOMParser). Chuyển sang tab 'Nhập URL thật' sau khi đăng nhập để gọi Python SEO Engine." />
      )}

      {(apiError || pollingError) && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {apiError || pollingError}
        </div>
      )}

      {/* Unified Split Input + Score Workspace */}
      <section className="grid grid-cols-1 divide-y divide-slate-200 rounded-md border border-slate-200 bg-white xl:grid-cols-12 xl:divide-x xl:divide-y-0 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
        {/* Left: Input Editor */}
        <div className="xl:col-span-7">
          <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 px-5 py-3 dark:border-slate-800">
            <TabButton active={inputTab === "url"} onClick={() => setInputTab("url")} icon={Globe} label={isApiMode ? "Nhập URL thật" : "Nhập URL mẫu"} />
            <TabButton active={inputTab === "html"} onClick={() => setInputTab("html")} icon={FileCode2} label="Dán nội dung HTML" />
            <TabButton active={inputTab === "text"} onClick={() => setInputTab("text")} icon={FileText} label="Dán văn bản bài viết" />
          </div>

          <div className="space-y-4 p-5">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Từ khóa mục tiêu (Target Keyword)
              </label>
              <input
                type="text"
                value={targetKeyword}
                onChange={(e) => setTargetKeyword(e.target.value)}
                placeholder="Ví dụ: phụ kiện ô tô"
                className="mt-1 w-full rounded-md border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-sm outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            {inputTab === "url" ? (
              <div className="space-y-3">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {isApiMode
                    ? "URL bài viết / trang web thật (Python Engine sẽ tải HTML & chấm điểm)"
                    : "URL bài viết mẫu (chọn preset có sẵn)"}
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://example.vn/bai-viet"
                    className="flex-1 rounded-md border border-slate-200 bg-slate-50/70 px-3 py-1.5 font-mono text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                  />
                  <button
                    type="button"
                    onClick={handleAnalyzeUrl}
                    disabled={isPolling}
                    className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {isPolling ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Đang quét...
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" /> Analyze
                      </>
                    )}
                  </button>
                </div>
                {!isApiMode && (
                  <div className="flex flex-wrap gap-1.5">
                    {CONTENT_AUDIT_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setUrlInput(p.url);
                          setHtmlInput(p.html);
                          setTargetKeyword(p.targetKeyword);
                          setInputTab("html");
                          addToast("Đã nạp nội dung mẫu", p.url);
                        }}
                        className="rounded border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] text-indigo-600 hover:bg-indigo-50 dark:border-slate-700 dark:bg-slate-800 dark:text-indigo-400"
                      >
                        {p.url}
                      </button>
                    ))}
                  </div>
                )}
                {isApiMode && apiLatestPage && (
                  <div className="rounded-md border border-slate-200 bg-slate-50/80 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/50">
                    <p className="font-medium text-slate-800 dark:text-slate-200">
                      Thông tin trang vừa phân tích:
                    </p>
                    <p className="mt-1 truncate text-slate-600 dark:text-slate-400">
                      <strong>Title:</strong> {apiLatestPage.title || "—"}
                    </p>
                    <p className="mt-0.5 truncate text-slate-600 dark:text-slate-400">
                      <strong>H1:</strong> {apiLatestPage.h1 || "—"} •{" "}
                      <strong>HTTP:</strong> {apiLatestPage.http_status}
                    </p>
                  </div>
                )}
              </div>
            ) : inputTab === "html" ? (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Mã nguồn HTML (Phân tích trực tiếp bằng DOMParser)
                </label>
                <textarea
                  rows={10}
                  value={htmlInput}
                  onChange={(e) => setHtmlInput(e.target.value)}
                  className="w-full rounded-md border border-slate-200 bg-slate-50/70 p-3 font-mono text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            ) : (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Nội dung văn bản thuần (Dòng 1: Title/H1, dòng 2: Meta, dùng ## cho H2)
                </label>
                <textarea
                  rows={10}
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  className="w-full rounded-md border border-slate-200 bg-slate-50/70 p-3 text-xs leading-relaxed outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            )}

            {inputTab !== "url" && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setAnalyzedKey((k) => k + 1);
                    addToast("Đã phân tích nội dung", `Tổng điểm SEO đạt ${result.totalScore}/100.`);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
                >
                  <Play className="h-3.5 w-3.5" /> Analyze Content
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right: Score & Breakdown */}
        <div className="flex flex-col justify-between xl:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Kết quả chấm điểm Content SEO
            </h2>
            <Badge
              variant={
                result.totalScore >= 85
                  ? "success"
                  : result.totalScore >= 65
                    ? "warning"
                    : "error"
              }
            >
              {result.totalScore >= 85 ? "Tối ưu tốt" : result.totalScore >= 65 ? "Cần cải thiện" : "Yếu"}
            </Badge>
          </div>

          <div className="space-y-4 p-5">
            {loadingApi && inputTab === "url" ? (
              <div className="py-12 text-center text-xs text-slate-500">
                Đang tải kết quả Content Audit từ API...
              </div>
            ) : (
              <>
                <div className="mx-auto max-w-[220px]">
                  <EChartBox option={scoreGaugeOption} height={165} />
                </div>

                <div className="space-y-2.5">
                  {result.categoryScores.map((cat) => {
                    const pct = Math.round((cat.score / Math.max(cat.maxScore, 1)) * 100);
                    return (
                      <div key={cat.category} className="space-y-1 text-xs">
                        <div className="flex justify-between font-medium">
                          <span>{cat.category}</span>
                          <span className="tabular-nums">
                            {cat.score}/{cat.maxScore}đ
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-indigo-600 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          <div className="grid grid-cols-3 divide-x divide-slate-200 border-t border-slate-200 text-center text-xs dark:divide-slate-800 dark:border-slate-800">
            <div className="py-3">
              <p className="text-[11px] text-slate-500">Word Count</p>
              <p className="mt-0.5 font-semibold tabular-nums">{result.metrics.wordCount}</p>
            </div>
            <div className="py-3">
              <p className="text-[11px] text-slate-500">Keyword Density</p>
              <p className="mt-0.5 font-semibold text-indigo-600 tabular-nums">
                {result.metrics.keywordDensity}%
              </p>
            </div>
            <div className="py-3">
              <p className="text-[11px] text-slate-500">Readability</p>
              <p className="mt-0.5 truncate px-2 font-semibold tabular-nums">
                {result.metrics.avgSentenceWords} từ/câu
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Issues & Recommendations Flat List */}
      <section className="overflow-hidden rounded-md border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Issues &amp; Recommendations ({result.checks.length} tiêu chí)
          </h2>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {result.checks.length === 0 ? (
            <div className="px-5 py-8 text-center text-xs text-slate-500">
              Không có vấn đề nào được ghi nhận.
            </div>
          ) : (
            result.checks.map((chk) => (
              <div
                key={chk.id}
                className="flex flex-col justify-between gap-3 px-5 py-3.5 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={
                        chk.severity === "critical"
                          ? "error"
                          : chk.severity === "warning"
                            ? "warning"
                            : chk.severity === "suggestion"
                              ? "info"
                              : "success"
                      }
                    >
                      {chk.severity.toUpperCase()}
                    </Badge>
                    <span className="text-sm font-medium text-slate-900 dark:text-white">
                      {chk.label}
                    </span>
                    <span className="text-xs font-semibold text-indigo-600 tabular-nums">
                      ({chk.score}/{chk.maxScore}đ)
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    <strong>Đo được:</strong> {chk.measured} • <strong>Chuẩn:</strong> {chk.recommended}
                  </p>
                  <p className="text-xs text-slate-700 dark:text-slate-300">
                    {chk.recommendation}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCopyRec(chk.recommendation)}
                    className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetailCheck(chk)}
                    className="inline-flex items-center gap-1 rounded border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
                  >
                    <Eye className="h-3.5 w-3.5" /> Details
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <Modal
        open={!!detailCheck}
        onClose={() => setDetailCheck(null)}
        title={detailCheck?.label || ""}
        subtitle={detailCheck ? `Nhóm tiêu chí: ${detailCheck.category}` : undefined}
      >
        {detailCheck && (
          <div className="space-y-3 text-xs">
            <p><strong>Điểm đạt được:</strong> {detailCheck.score} / {detailCheck.maxScore}</p>
            <p><strong>Giá trị đo được:</strong> {detailCheck.measured}</p>
            <p><strong>Chuẩn khuyến nghị:</strong> {detailCheck.recommended}</p>
            <div className="rounded-md border border-indigo-200 bg-indigo-50 p-3 text-indigo-950 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-100">
              <strong>Hướng dẫn tối ưu:</strong> {detailCheck.recommendation}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  icon: Icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
        active
          ? "bg-indigo-600 text-white"
          : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
      )}
    >
      <Icon className="h-3.5 w-3.5" />
      {label}
    </button>
  );
}
