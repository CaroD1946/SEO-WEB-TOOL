import { useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import {
  FileCode2,
  FileText,
  Globe,
  Play,
  RotateCcw,
  Copy,
  Eye,
} from "lucide-react";
import { useDemo } from "@/context/DemoContext";
import { CONTENT_AUDIT_PRESETS } from "@/mock/content-audit";
import { analyzeSeoContent } from "@/utils/contentAnalyzer";
import type { ContentCheckItem } from "@/types/seo";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { EChartBox } from "@/components/charts/EChartBox";
import { cn } from "@/utils/cn";

export function ContentAuditPage() {
  const { activeProject, addToast, theme } = useDemo();

  const initialPreset =
    CONTENT_AUDIT_PRESETS.find((p) => p.projectId === activeProject.id) ||
    CONTENT_AUDIT_PRESETS[0];

  const [inputTab, setInputTab] = useState<"url" | "html" | "text">("html");
  const [urlInput, setUrlInput] = useState(initialPreset.url);
  const [htmlInput, setHtmlInput] = useState(initialPreset.html);
  const [textInput, setTextInput] = useState(
    `Hướng Dẫn Tối Ưu SEO On-Page Cho Website Doanh Nghiệp\nTìm hiểu cách tối ưu Title, Meta Description, Heading và mật độ từ khóa chuẩn SEO.\nViệc tối ưu SEO On-Page giúp công cụ tìm kiếm hiểu đúng chủ đề trang web. Hãy đảm bảo mỗi trang chỉ có 1 thẻ H1 duy nhất, độ dài bài viết đủ sâu và các thẻ H2 chia bố cục mạch lạc.`
  );
  const [targetKeyword, setTargetKeyword] = useState(initialPreset.targetKeyword);
  const [analyzedKey, setAnalyzedKey] = useState(0);
  const [detailCheck, setDetailCheck] = useState<ContentCheckItem | null>(null);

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
            width: 14,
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
            lineStyle: { width: 14, color: [[1, isDark ? "#1e293b" : "#e2e8f0"]] },
          },
          pointer: { show: false },
          axisTick: { show: false },
          splitLine: { show: false },
          axisLabel: { show: false },
          detail: {
            valueAnimation: true,
            offsetCenter: [0, "6%"],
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
          data: [{ value: result.totalScore, name: "SEO Score / 100" }],
        },
      ],
    }),
    [result.totalScore, isDark]
  );

  const handleLoadUrlPreset = () => {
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
        "Không thể fetch URL thật ở Frontend",
        "Trình duyệt demo không gọi server bên ngoài. Hãy chọn URL mẫu hoặc dán HTML/Văn bản trực tiếp!",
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
    <div className="space-y-5">
      <DemoBanner message="Phân tích HTML và văn bản được tính toán trực tiếp bằng JavaScript trên Frontend (DOMParser & bộ quy tắc chấm điểm SEO). KHÔNG sử dụng AI API hay backend crawler." />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Content SEO Audit – Kiểm tra Nội dung SEO
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Chấm điểm Title, Meta Description, H1/H2/H3, mật độ từ khóa, Word Count, Alt ảnh và liên kết
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setAnalyzedKey((k) => k + 1);
              addToast("Đã phân tích lại nội dung", `Điểm hiện tại: ${result.totalScore}/100`);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Re-analyze
          </button>
        </div>
      </div>

      {/* Input Section + Score Overview */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <Card className="xl:col-span-7">
          <CardHeader>
            <div className="flex flex-wrap items-center gap-1.5">
              <TabButton
                active={inputTab === "url"}
                onClick={() => setInputTab("url")}
                icon={Globe}
                label="Nhập URL mẫu"
              />
              <TabButton
                active={inputTab === "html"}
                onClick={() => setInputTab("html")}
                icon={FileCode2}
                label="Dán nội dung HTML"
              />
              <TabButton
                active={inputTab === "text"}
                onClick={() => setInputTab("text")}
                icon={FileText}
                label="Dán văn bản bài viết"
              />
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Từ khóa mục tiêu (Target Keyword)
              </label>
              <input
                type="text"
                value={targetKeyword}
                onChange={(e) => setTargetKeyword(e.target.value)}
                placeholder="Ví dụ: phụ kiện ô tô"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            {inputTab === "url" ? (
              <div className="space-y-3">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  URL bài viết mẫu (chọn preset có sẵn)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 font-mono text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                  />
                  <button
                    type="button"
                    onClick={handleLoadUrlPreset}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <Play className="h-3.5 w-3.5" /> Analyze Content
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
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] text-indigo-600 hover:bg-indigo-50 dark:border-slate-700 dark:bg-slate-800 dark:text-indigo-400"
                    >
                      {p.url}
                    </button>
                  ))}
                </div>
              </div>
            ) : inputTab === "html" ? (
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Mã nguồn HTML (Phân tích trực tiếp bằng DOMParser)
                </label>
                <textarea
                  rows={10}
                  value={htmlInput}
                  onChange={(e) => setHtmlInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            ) : (
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Nội dung văn bản thuần (Dòng 1 làm Title/H1, dòng 2 làm Meta, có thể dùng ## cho H2)
                </label>
                <textarea
                  rows={10}
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setAnalyzedKey((k) => k + 1);
                  addToast("Đã phân tích nội dung", `Tổng điểm SEO đạt ${result.totalScore}/100.`);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Play className="h-3.5 w-3.5" /> Analyze Content
              </button>
            </div>
          </CardContent>
        </Card>

        {/* Score & Metrics Summary */}
        <Card className="xl:col-span-5">
          <CardHeader>
            <CardTitle>Kết quả chấm điểm Content SEO</CardTitle>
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
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="mx-auto max-w-[230px]">
              <EChartBox option={scoreGaugeOption} height={170} />
            </div>

            <div className="space-y-2.5">
              {result.categoryScores.map((cat) => {
                const pct = Math.round((cat.score / cat.maxScore) * 100);
                return (
                  <div key={cat.category} className="space-y-1 text-xs">
                    <div className="flex justify-between font-semibold">
                      <span>{cat.category}</span>
                      <span>
                        {cat.score}/{cat.maxScore}đ
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-indigo-600 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center text-xs dark:bg-slate-800/60">
              <div>
                <p className="text-[11px] text-slate-500">Word Count</p>
                <p className="font-bold">{result.metrics.wordCount}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Keyword Density</p>
                <p className="font-bold text-indigo-600">{result.metrics.keywordDensity}%</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Readability</p>
                <p className="truncate font-bold">{result.metrics.avgSentenceWords} từ/câu</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Issues & Recommendations */}
      <Card>
        <CardHeader>
          <CardTitle>Issues &amp; Recommendations ({result.checks.length} tiêu chí)</CardTitle>
        </CardHeader>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {result.checks.map((chk) => (
            <div
              key={chk.id}
              className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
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
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    {chk.label}
                  </span>
                  <span className="text-xs font-semibold text-indigo-600">
                    ({chk.score}/{chk.maxScore}đ)
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  <strong>Đo được:</strong> {chk.measured} • <strong>Chuẩn:</strong> {chk.recommended}
                </p>
                <p className="text-xs text-slate-700 dark:text-slate-300">
                  💡 {chk.recommendation}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopyRec(chk.recommendation)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy Recommendation
                </button>
                <button
                  type="button"
                  onClick={() => setDetailCheck(chk)}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
                >
                  <Eye className="h-3.5 w-3.5" /> View Details
                </button>
              </div>
            </div>
          ))}
        </div>
      </Card>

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
            <div className="rounded-xl bg-indigo-50 p-3 text-indigo-950 dark:bg-indigo-950/40 dark:text-indigo-100">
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
        "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors",
        active
          ? "bg-indigo-600 text-white"
          : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
      )}
    >
      <Icon className="h-3.5 w-3.5" />
      {label}
    </button>
  );
}
