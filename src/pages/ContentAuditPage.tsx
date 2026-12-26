import { useEffect, useMemo, useState } from "react";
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
} from "lucide-react";
import { useDemo } from "@/context/DemoContext";
import { CONTENT_AUDIT_PRESETS } from "@/mock/content-audit";
import { analyzeSeoContent } from "@/utils/contentAnalyzer";
import { api, type ApiCrawledPage } from "@/services/api";
import { pollAuditJob } from "@/hooks/useJobPolling";
import type { ContentCheckItem } from "@/types/seo";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { EChartBox } from "@/components/charts/EChartBox";
import { cn } from "@/utils/cn";

export function ContentAuditPage() {
  const { activeProject, isLiveMode, addToast, theme } = useDemo();

  const initialPreset =
    CONTENT_AUDIT_PRESETS.find((p) => p.projectId === activeProject.id) ||
    CONTENT_AUDIT_PRESETS[0];

  const [inputTab, setInputTab] = useState<"url" | "html" | "text">("html");
  const [urlInput, setUrlInput] = useState(() =>
    isLiveMode && activeProject.id !== "0" ? `https://${activeProject.domain}` : initialPreset.url
  );
  const [htmlInput, setHtmlInput] = useState(initialPreset.html);
  const [textInput, setTextInput] = useState(
    `Hướng Dẫn Tối Ưu SEO On-Page Cho Website Doanh Nghiệp\nTìm hiểu cách tối ưu Title, Meta Description, Heading và mật độ từ khóa chuẩn SEO.\nViệc tối ưu SEO On-Page giúp công cụ tìm kiếm hiểu đúng chủ đề trang web. Hãy đảm bảo mỗi trang chỉ có 1 thẻ H1 duy nhất, độ dài bài viết đủ sâu và các thẻ H2 chia bố cục mạch lạc.`
  );
  const [targetKeyword, setTargetKeyword] = useState(initialPreset.targetKeyword);
  const [analyzedKey, setAnalyzedKey] = useState(0);
  const [analyzingLive, setAnalyzingLive] = useState(false);
  const [liveReport, setLiveReport] = useState<ApiCrawledPage | null>(null);
  const [detailCheck, setDetailCheck] = useState<ContentCheckItem | null>(null);

  useEffect(() => {
    if (!isLiveMode || activeProject.id === "0") {
      setLiveReport(null);
      return;
    }
    let cancelled = false;
    setUrlInput(`https://${activeProject.domain}`);
    api.contentAudit
      .list(activeProject.id)
      .then((res) => {
        if (!cancelled) setLiveReport(res.latest);
      })
      .catch(() => {
        if (!cancelled) setLiveReport(null);
      });
    return () => {
      cancelled = true;
    };
  }, [isLiveMode, activeProject.id, activeProject.domain]);

  const result = useMemo(() => {
    void analyzedKey;
    if (inputTab === "text") {
      return analyzeSeoContent(textInput, "text", targetKeyword, activeProject.domain);
    }
    return analyzeSeoContent(htmlInput, "html", targetKeyword, activeProject.domain);
  }, [inputTab, htmlInput, textInput, targetKeyword, activeProject.domain, analyzedKey]);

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

  const handleLiveContentAudit = async () => {
    if (!isLiveMode || activeProject.id === "0") {
      setAnalyzedKey((k) => k + 1);
      addToast("Đã phân tích nội dung", `Tổng điểm SEO đạt ${result.totalScore}/100.`);
      return;
    }

    setAnalyzingLive(true);
    try {
      const payload =
        inputTab === "url"
          ? {
              input_type: "url" as const,
              target_url: urlInput.trim().startsWith("http")
                ? urlInput.trim()
                : `https://${urlInput.trim()}`,
              target_keyword: targetKeyword.trim() || undefined,
            }
          : inputTab === "html"
            ? {
                input_type: "html" as const,
                html_content: htmlInput,
                target_keyword: targetKeyword.trim() || undefined,
              }
            : {
                input_type: "text" as const,
                raw_text: textInput,
                target_keyword: targetKeyword.trim() || undefined,
              };

      const dispatch = await api.contentAudit.analyze(activeProject.id, payload);
      await pollAuditJob(dispatch.job_id);
      const listRes = await api.contentAudit.list(activeProject.id);
      setLiveReport(listRes.latest);
      setAnalyzedKey((k) => k + 1);
      addToast(
        "Hoàn tất Python Content Audit",
        `SEO Score từ Python Engine: ${listRes.latest?.seo_score ?? "-"}/100 (${listRes.latest?.word_count ?? 0} từ).`
      );
    } catch (err) {
      addToast(
        "Lỗi Content Audit",
        err instanceof Error ? err.message : "Không thể chạy Python Content Audit.",
        "error"
      );
    } finally {
      setAnalyzingLive(false);
    }
  };

  const handleLoadUrlPreset = async () => {
    if (isLiveMode) {
      void handleLiveContentAudit();
      return;
    }
    const raw = urlInput.trim();
    if (!raw) {
      addToast("Chưa nhập URL", "Vui lòng nhập URL cần phân tích nội dung SEO.", "warning");
      return;
    }
    const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    setAnalyzingLive(true);
    try {
      const res = await api.publicTools.seoCheck({
        url: normalized,
        target_keyword: targetKeyword.trim() || undefined,
      });
      if (res.onpage) {
        setLiveReport({
          id: Date.now(),
          url: res.url,
          http_status: res.onpage.http_status ?? 200,
          title: res.onpage.title?.text || null,
          meta_description: res.onpage.meta_description?.text || null,
          h1: res.onpage.headings?.h1?.[0] || null,
          canonical_url: res.onpage.canonical || null,
          word_count: res.onpage.word_count ?? 0,
          seo_score: res.onpage.seo_score ?? res.overall_score,
          issues_count: res.onpage.issues?.length ?? 0,
          is_indexable: true,
          audit_data: res.onpage as unknown as Record<string, unknown>,
          crawled_at: res.checked_at,
        });
        addToast("Hoàn tất phân tích URL thật", `${res.url} — SEO Score ${res.onpage.seo_score}/100`);
      } else {
        addToast(
          "Python SEO Engine chưa bật trên server",
          res.onpage_notice || "Bạn vẫn có thể dán HTML/Văn bản để chấm điểm ngay.",
          "warning"
        );
      }
    } catch (err) {
      addToast("Lỗi phân tích URL", err instanceof Error ? err.message : "Không thể fetch URL.", "error");
    } finally {
      setAnalyzingLive(false);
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
            setAnalyzedKey((k) => k + 1);
            addToast("Đã phân tích lại nội dung", `Điểm hiện tại: ${result.totalScore}/100`);
          }}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Re-analyze
        </button>
      </div>

      <DemoBanner
        message="Phân tích HTML và văn bản được tính toán trực tiếp bằng JavaScript trên Frontend (DOMParser & bộ quy tắc chấm điểm SEO). KHÔNG sử dụng AI API."
        liveMessage="Đang kết nối Python SEO Engine (`onpage_analyzer.py`) qua Redis Queue để phân tích URL/HTML/Text thật và lưu vào PostgreSQL."
      />

      {isLiveMode && liveReport && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50/50 p-4 text-xs dark:border-emerald-900 dark:bg-emerald-950/30">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="text-emerald-800 dark:text-emerald-300">
              Kết quả mới nhất từ Python SEO Engine ({liveReport.url})
            </strong>
            <Badge variant={Number(liveReport.seo_score) >= 80 ? "success" : "warning"}>
              Python SEO Score: {liveReport.seo_score ?? "-"}/100
            </Badge>
          </div>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3 text-slate-700 dark:text-slate-300">
            <div><span className="text-slate-500">Title:</span> {liveReport.title || "—"}</div>
            <div><span className="text-slate-500">Word count:</span> {liveReport.word_count} từ</div>
            <div><span className="text-slate-500">Issues:</span> {liveReport.issues_count}</div>
          </div>
        </div>
      )}

      {/* Unified Split Input + Score Workspace */}
      <section className="grid grid-cols-1 divide-y divide-slate-200 rounded-md border border-slate-200 bg-white xl:grid-cols-12 xl:divide-x xl:divide-y-0 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
        {/* Left: Input Editor */}
        <div className="xl:col-span-7">
          <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 px-5 py-3 dark:border-slate-800">
            <TabButton active={inputTab === "url"} onClick={() => setInputTab("url")} icon={Globe} label="Nhập URL mẫu" />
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
                  URL bài viết mẫu (chọn preset có sẵn)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    className="flex-1 rounded-md border border-slate-200 bg-slate-50/70 px-3 py-1.5 font-mono text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                  />
                  <button
                    type="button"
                    disabled={analyzingLive}
                    onClick={handleLoadUrlPreset}
                    className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {analyzingLive ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                    {analyzingLive ? "Đang phân tích..." : "Analyze"}
                  </button>
                </div>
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

            <div className="flex justify-end">
              <button
                type="button"
                disabled={analyzingLive}
                onClick={() => void handleLiveContentAudit()}
                className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {analyzingLive ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                {analyzingLive ? "Đang phân tích..." : "Analyze Content"}
              </button>
            </div>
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
            <div className="mx-auto max-w-[220px]">
              <EChartBox option={scoreGaugeOption} height={165} />
            </div>

            <div className="space-y-2.5">
              {result.categoryScores.map((cat) => {
                const pct = Math.round((cat.score / cat.maxScore) * 100);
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
          {result.checks.map((chk) => (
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
          ))}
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
