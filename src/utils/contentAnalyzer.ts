import type { ContentCheckItem } from "@/types/seo";

export interface ContentAnalysisResult {
  totalScore: number;
  categoryScores: {
    category: "Title & Meta" | "Headings" | "Keywords & Content" | "Media & Links";
    score: number;
    maxScore: number;
  }[];
  metrics: {
    title: string;
    titleLength: number;
    metaDescription: string;
    metaLength: number;
    h1Count: number;
    h2Count: number;
    h3Count: number;
    wordCount: number;
    keywordCount: number;
    keywordDensity: number;
    imageCount: number;
    imagesWithAlt: number;
    internalLinks: number;
    externalLinks: number;
    readabilityLabel: string;
    avgSentenceWords: number;
  };
  checks: ContentCheckItem[];
}

function escapeRegExp(str: string) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function analyzeSeoContent(
  rawInput: string,
  mode: "html" | "text",
  targetKeyword: string,
  siteDomain: string
): ContentAnalysisResult {
  const kw = targetKeyword.trim().toLowerCase();

  let title = "";
  let metaDescription = "";
  let h1Texts: string[] = [];
  let h2Count = 0;
  let h3Count = 0;
  let imageCount = 0;
  let imagesWithAlt = 0;
  let internalLinks = 0;
  let externalLinks = 0;
  let bodyText = "";

  if (mode === "html") {
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawInput, "text/html");
    title = (doc.querySelector("title")?.textContent || "").trim();
    metaDescription = (
      doc.querySelector('meta[name="description"]')?.getAttribute("content") || ""
    ).trim();

    h1Texts = Array.from(doc.querySelectorAll("h1")).map((el) =>
      (el.textContent || "").trim()
    );
    h2Count = doc.querySelectorAll("h2").length;
    h3Count = doc.querySelectorAll("h3").length;

    const imgs = Array.from(doc.querySelectorAll("img"));
    imageCount = imgs.length;
    imagesWithAlt = imgs.filter(
      (img) => (img.getAttribute("alt") || "").trim().length > 0
    ).length;

    const anchors = Array.from(doc.querySelectorAll("a[href]"));
    anchors.forEach((a) => {
      const href = (a.getAttribute("href") || "").trim();
      if (!href || href.startsWith("#") || href.startsWith("javascript:")) return;
      if (
        href.startsWith("/") ||
        href.includes(siteDomain.replace(/^https?:\/\//, ""))
      ) {
        internalLinks += 1;
      } else if (href.startsWith("http")) {
        externalLinks += 1;
      } else {
        internalLinks += 1;
      }
    });

    const clone = doc.body ? (doc.body.cloneNode(true) as HTMLElement) : null;
    if (clone) {
      clone.querySelectorAll("script, style, nav, footer").forEach((el) => el.remove());
      bodyText = (clone.textContent || "").replace(/\s+/g, " ").trim();
    }
  } else {
    const lines = rawInput
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    title = lines[0] ? lines[0].slice(0, 90) : "";
    metaDescription = lines[1] ? lines[1].slice(0, 175) : "";
    if (lines[0]) h1Texts = [lines[0]];
    h2Count = lines.filter((l) => l.startsWith("## ") || (l.length < 70 && l.endsWith(":"))).length;
    h3Count = lines.filter((l) => l.startsWith("### ")).length;
    bodyText = rawInput.replace(/\s+/g, " ").trim();
  }

  const words = bodyText ? bodyText.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;

  let keywordCount = 0;
  if (kw && bodyText) {
    const regex = new RegExp(escapeRegExp(kw), "gi");
    const matches = bodyText.match(regex);
    keywordCount = matches ? matches.length : 0;
  }
  const kwWordLen = kw ? kw.split(/\s+/).length : 1;
  const keywordDensity =
    wordCount > 0 ? Number((((keywordCount * kwWordLen) / wordCount) * 100).toFixed(2)) : 0;

  const sentences = bodyText
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const avgSentenceWords =
    sentences.length > 0 ? Math.round(wordCount / sentences.length) : wordCount;
  const readabilityLabel =
    wordCount === 0
      ? "Chưa có dữ liệu"
      : avgSentenceWords <= 20
        ? "Dễ đọc (Tốt)"
        : avgSentenceWords <= 30
          ? "Trung bình"
          : "Câu hơi dài (Cần tách câu)";

  const checks: ContentCheckItem[] = [];

  // 1. SEO Title (max 15)
  const titleOkLen = title.length >= 30 && title.length <= 65;
  const titleHasKw = kw ? title.toLowerCase().includes(kw) : true;
  const titleScore = title.length === 0 ? 0 : titleOkLen && titleHasKw ? 15 : titleOkLen || titleHasKw ? 9 : 5;
  checks.push({
    id: "chk-title",
    category: "Title & Meta",
    label: "Thẻ SEO Title & chứa từ khóa mục tiêu",
    measured: title ? `${title.length} ký tự ("${title.slice(0, 48)}${title.length > 48 ? "..." : ""}")` : "Chưa có thẻ Title",
    recommended: "30 – 65 ký tự và chứa từ khóa chính",
    severity: titleScore === 15 ? "passed" : titleScore === 0 ? "critical" : "warning",
    score: titleScore,
    maxScore: 15,
    recommendation:
      title.length === 0
        ? "Bổ sung thẻ <title> rõ ràng (50–60 ký tự) chứa từ khóa chính ở phần đầu."
        : !titleHasKw
          ? `Chèn từ khóa "${targetKeyword}" vào tiêu đề SEO một cách tự nhiên.`
          : !titleOkLen
            ? "Điều chỉnh độ dài tiêu đề nằm trong khoảng 30–65 ký tự để không bị cắt trên SERP."
            : "Tiêu đề đạt chuẩn độ dài và tối ưu từ khóa.",
  });

  // 2. Meta Description (max 10)
  const metaOkLen = metaDescription.length >= 110 && metaDescription.length <= 165;
  const metaScore = metaDescription.length === 0 ? 0 : metaOkLen ? 10 : 6;
  checks.push({
    id: "chk-meta",
    category: "Title & Meta",
    label: "Thẻ Meta Description",
    measured: metaDescription ? `${metaDescription.length} ký tự` : "Thiếu Meta Description",
    recommended: "110 – 165 ký tự tóm tắt hấp dẫn",
    severity: metaScore === 10 ? "passed" : metaScore === 0 ? "critical" : "warning",
    score: metaScore,
    maxScore: 10,
    recommendation:
      metaDescription.length === 0
        ? "Thêm thẻ <meta name='description'> khoảng 140–155 ký tự để tăng tỷ lệ nhấp (CTR)."
        : !metaOkLen
          ? "Tinh chỉnh Meta Description về khoảng 110–165 ký tự để hiển thị đầy đủ trên kết quả tìm kiếm."
          : "Meta Description có độ dài phù hợp.",
  });

  // 3. H1 Check (max 15)
  const h1Score = h1Texts.length === 1 ? 15 : h1Texts.length > 1 ? 7 : 0;
  checks.push({
    id: "chk-h1",
    category: "Headings",
    label: "Cấu trúc thẻ Heading H1 duy nhất",
    measured: `${h1Texts.length} thẻ H1`,
    recommended: "Chính xác 1 thẻ H1 cho tiêu đề bài viết",
    severity: h1Score === 15 ? "passed" : h1Score === 0 ? "critical" : "warning",
    score: h1Score,
    maxScore: 15,
    recommendation:
      h1Texts.length === 0
        ? "Bổ sung 1 thẻ <h1> duy nhất mô tả chủ đề chính của trang."
        : h1Texts.length > 1
          ? "Gộp hoặc chuyển các thẻ H1 phụ thành H2 để trang chỉ giữ đúng 1 thẻ H1."
          : "Trang có đúng 1 thẻ H1 chuẩn cấu trúc.",
  });

  // 4. H2/H3 Hierarchy (max 10)
  const h23Score = h2Count >= 2 ? 10 : h2Count === 1 ? 6 : 2;
  checks.push({
    id: "chk-h23",
    category: "Headings",
    label: "Phân cấp mục lục phụ (H2 / H3)",
    measured: `${h2Count} thẻ H2, ${h3Count} thẻ H3`,
    recommended: "Tối thiểu 2 thẻ H2 chia nhỏ nội dung",
    severity: h23Score === 10 ? "passed" : "suggestion",
    score: h23Score,
    maxScore: 10,
    recommendation:
      h2Count < 2
        ? "Chia bài viết thành các phần rõ ràng bằng ít nhất 2 thẻ H2 và các H3 bổ trợ."
        : "Cấu trúc phân cấp H2/H3 rõ ràng, dễ đọc.",
  });

  // 5. Word Count (max 15)
  const wcScore = wordCount >= 600 ? 15 : wordCount >= 300 ? 10 : wordCount >= 120 ? 5 : 1;
  checks.push({
    id: "chk-words",
    category: "Keywords & Content",
    label: "Độ dài nội dung (Word Count)",
    measured: `${wordCount} từ`,
    recommended: ">= 600 từ cho bài viết chuyên sâu",
    severity: wcScore === 15 ? "passed" : wcScore >= 10 ? "suggestion" : "warning",
    score: wcScore,
    maxScore: 15,
    recommendation:
      wordCount < 600
        ? "Mở rộng thêm nội dung chuyên sâu, ví dụ minh họa hoặc FAQ để đạt tối thiểu 600 từ."
        : "Độ dài nội dung đạt chuẩn bài viết SEO.",
  });

  // 6. Keyword Density (max 15)
  let kdScore = 10;
  let kdSeverity: ContentCheckItem["severity"] = "passed";
  let kdRec = "Mật độ từ khóa cân đối (0.5% – 2.5%).";
  if (!kw) {
    kdScore = 10;
    kdSeverity = "suggestion";
    kdRec = "Nhập từ khóa mục tiêu để đo chính xác mật độ xuất hiện trong bài.";
  } else if (keywordCount === 0) {
    kdScore = 0;
    kdSeverity = "critical";
    kdRec = `Chưa xuất hiện từ khóa "${targetKeyword}" trong nội dung. Hãy chèn tự nhiên vào đoạn mở đầu và các mục H2.`;
  } else if (keywordDensity > 3.5) {
    kdScore = 6;
    kdSeverity = "warning";
    kdRec = `Mật độ từ khóa (${keywordDensity}%) hơi cao, dễ bị đánh giá nhồi nhét (keyword stuffing). Nên giảm xuống 0.8% – 2.5%.`;
  } else if (keywordDensity < 0.4) {
    kdScore = 9;
    kdSeverity = "suggestion";
    kdRec = `Mật độ từ khóa (${keywordDensity}%) còn thấp, có thể bổ sung thêm 1–2 lần tự nhiên.`;
  } else {
    kdScore = 15;
  }
  checks.push({
    id: "chk-density",
    category: "Keywords & Content",
    label: "Mật độ từ khóa (Keyword Density)",
    measured: kw ? `${keywordDensity}% (${keywordCount} lần)` : "Chưa nhập từ khóa mục tiêu",
    recommended: "0.5% – 2.5% phân bổ tự nhiên",
    severity: kdSeverity,
    score: kdScore,
    maxScore: 15,
    recommendation: kdRec,
  });

  // 7. Image Alt (max 10)
  const altScore =
    mode === "text"
      ? 6
      : imageCount === 0
        ? 5
        : imagesWithAlt === imageCount
          ? 10
          : Math.round((imagesWithAlt / imageCount) * 10);
  checks.push({
    id: "chk-alt",
    category: "Media & Links",
    label: "Thuộc tính Alt mô tả hình ảnh",
    measured:
      mode === "text"
        ? "Chế độ văn bản thuần (không phân tích thẻ <img>)"
        : imageCount === 0
          ? "0 hình ảnh trong nội dung"
          : `${imagesWithAlt}/${imageCount} ảnh có Alt`,
    recommended: "100% hình ảnh có mô tả Alt rõ nghĩa",
    severity: altScore >= 9 ? "passed" : altScore >= 5 ? "suggestion" : "warning",
    score: altScore,
    maxScore: 10,
    recommendation:
      imageCount === 0
        ? "Bổ sung 1–3 hình ảnh minh họa có thẻ alt chứa ngữ cảnh bài viết."
        : imagesWithAlt < imageCount
          ? `Còn ${imageCount - imagesWithAlt} ảnh chưa có thuộc tính alt. Cần bổ sung mô tả ngắn gọn cho từng ảnh.`
          : "Toàn bộ hình ảnh đều có thuộc tính Alt hợp lệ.",
  });

  // 8. Internal & External Links + Readability (max 10)
  const linksOk = internalLinks >= 2 && externalLinks >= 1;
  const linkScore = mode === "text" ? 6 : linksOk ? 10 : internalLinks >= 1 ? 6 : 2;
  checks.push({
    id: "chk-links",
    category: "Media & Links",
    label: "Liên kết nội bộ, liên kết ngoài & độ dễ đọc",
    measured:
      mode === "text"
        ? `TB ${avgSentenceWords} từ/câu (${readabilityLabel})`
        : `${internalLinks} internal, ${externalLinks} external • ${avgSentenceWords} từ/câu`,
    recommended: ">= 2 internal link, >= 1 nguồn tham khảo ngoài, < 22 từ/câu",
    severity: linkScore >= 9 ? "passed" : "suggestion",
    score: linkScore,
    maxScore: 10,
    recommendation:
      internalLinks < 2
        ? "Bổ sung ít nhất 2 liên kết nội bộ tới các bài viết liên quan và 1 liên kết tham khảo uy tín."
        : "Hệ thống liên kết và độ dễ đọc đạt mức tốt.",
  });

  const categories: ("Title & Meta" | "Headings" | "Keywords & Content" | "Media & Links")[] = [
    "Title & Meta",
    "Headings",
    "Keywords & Content",
    "Media & Links",
  ];
  const categoryScores = categories.map((cat) => {
    const group = checks.filter((c) => c.category === cat);
    return {
      category: cat,
      score: group.reduce((acc, c) => acc + c.score, 0),
      maxScore: group.reduce((acc, c) => acc + c.maxScore, 0),
    };
  });

  const totalScore = checks.reduce((acc, c) => acc + c.score, 0);

  return {
    totalScore,
    categoryScores,
    metrics: {
      title,
      titleLength: title.length,
      metaDescription,
      metaLength: metaDescription.length,
      h1Count: h1Texts.length,
      h2Count,
      h3Count,
      wordCount,
      keywordCount,
      keywordDensity,
      imageCount,
      imagesWithAlt,
      internalLinks,
      externalLinks,
      readabilityLabel,
      avgSentenceWords,
    },
    checks,
  };
}
