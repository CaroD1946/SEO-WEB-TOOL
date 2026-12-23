import type {
  IndexedUrlRecord,
  PageSpeedProjectData,
  SeoProject,
  SeoReportTemplate,
  TechnicalIssueItem,
  TrackedKeyword,
} from "@/types/seo";

export function buildReportsForProject(
  project: SeoProject,
  keywords: TrackedKeyword[],
  indexRecords: IndexedUrlRecord[],
  technicalIssues: TechnicalIssueItem[],
  pagespeed?: PageSpeedProjectData,
  dateRangeLabel = "30 ngày gần nhất"
): SeoReportTemplate[] {
  const projKw = keywords.filter((k) => k.projectId === project.id);
  const projIdx = indexRecords.filter((i) => i.projectId === project.id);
  const projTech = technicalIssues.filter((t) => t.projectId === project.id);

  const indexedCount = projIdx.filter((i) => i.indexStatus === "Indexed").length;
  const criticalCount = projTech.filter((t) => t.severity === "critical").length;

  return [
    {
      id: "rep-overview",
      type: "SEO Overview Report",
      title: `Báo cáo Tổng quan SEO – ${project.domain}`,
      description: `Tổng hợp chỉ số sức khỏe SEO, lưu lượng tự nhiên mô phỏng và trạng thái lập chỉ mục (${dateRangeLabel}).`,
      generatedAt: "Dữ liệu Demo trực tiếp từ phiên làm việc",
      highlights: [
        { label: "SEO Health Score", value: `${project.seoScore}/100` },
        { label: "Organic Clicks (Mock)", value: project.organicClicks.toLocaleString("vi-VN") },
        { label: "Average Position", value: `#${project.avgPosition}` },
        { label: "Indexed Pages", value: `${project.indexedPages}/${project.totalPages}` },
      ],
      rows: [
        { "Hạng mục": "SEO Health Score", "Giá trị": `${project.seoScore}/100`, "Trạng thái": project.status, "Nguồn": "Mock Data" },
        { "Hạng mục": "Organic Clicks", "Giá trị": project.organicClicks, "Trạng thái": dateRangeLabel, "Nguồn": "Mock Data" },
        { "Hạng mục": "Organic Impressions", "Giá trị": project.organicImpressions, "Trạng thái": dateRangeLabel, "Nguồn": "Mock Data" },
        { "Hạng mục": "Từ khóa theo dõi", "Giá trị": projKw.length, "Trạng thái": "Đang hoạt động", "Nguồn": "Mock Data" },
        { "Hạng mục": "Lỗi kỹ thuật phát hiện", "Giá trị": projTech.length, "Trạng thái": `${criticalCount} Critical`, "Nguồn": "Mock Data" },
      ],
    },
    {
      id: "rep-technical",
      type: "Technical SEO Report",
      title: `Báo cáo Technical SEO Audit – ${project.domain}`,
      description: "Chi tiết các lỗi HTTP Status, Broken Links, Redirects, Canonical và cấu hình Robots/Sitemap (Mock Data).",
      generatedAt: "Dữ liệu Demo trực tiếp từ phiên làm việc",
      highlights: [
        { label: "Tổng URLs kiểm tra", value: String(project.crawledUrls) },
        { label: "Vấn đề phát hiện", value: String(projTech.length) },
        { label: "Lỗi Critical", value: String(criticalCount) },
        { label: "URL Index mẫu", value: `${indexedCount}/${projIdx.length}` },
      ],
      rows: projTech.map((t) => ({
        "Nhóm kiểm tra": t.checkGroup,
        "URL": t.url,
        "HTTP": t.httpStatus,
        "Mức độ": t.severity.toUpperCase(),
        "Vấn đề": t.title,
      })),
    },
    {
      id: "rep-keyword",
      type: "Keyword Report",
      title: `Báo cáo Thứ hạng Từ khóa – ${project.domain}`,
      description: "Danh sách từ khóa đang theo dõi, biến động vị trí và độ khó cạnh tranh (Dữ liệu mô phỏng).",
      generatedAt: "Dữ liệu Demo trực tiếp từ phiên làm việc",
      highlights: [
        { label: "Tổng từ khóa", value: String(projKw.length) },
        {
          label: "Top 10",
          value: String(projKw.filter((k) => k.position <= 10).length),
        },
        {
          label: "Tăng hạng",
          value: String(projKw.filter((k) => k.previousPosition - k.position > 0).length),
        },
        {
          label: "Giảm hạng",
          value: String(projKw.filter((k) => k.previousPosition - k.position < 0).length),
        },
      ],
      rows: projKw.map((k) => ({
        "Từ khóa": k.keyword,
        "Intent": k.intent,
        "Vị trí": k.position,
        "Trước đó": k.previousPosition,
        "Thay đổi": k.previousPosition - k.position,
        "Search Volume": k.searchVolume,
        "URL": k.rankingUrl,
      })),
    },
    {
      id: "rep-pagespeed",
      type: "PageSpeed Report",
      title: `Báo cáo Hiệu suất PageSpeed – ${project.domain}`,
      description: "Tổng hợp điểm Lighthouse và chỉ số Core Web Vitals trên Mobile & Desktop (Mock Data).",
      generatedAt: "Dữ liệu Demo trực tiếp từ phiên làm việc",
      highlights: [
        { label: "Performance (Mobile)", value: `${pagespeed?.mobile.scorePerformance ?? 78}/100` },
        { label: "Performance (Desktop)", value: `${pagespeed?.desktop.scorePerformance ?? 94}/100` },
        { label: "Mobile LCP", value: pagespeed?.mobile.vitals[0]?.value ?? "2.5s" },
        { label: "Mobile CLS", value: pagespeed?.mobile.vitals[2]?.value ?? "0.05" },
      ],
      rows: [
        ...(pagespeed?.mobile.vitals.map((v) => ({
          "Thiết bị": "Mobile",
          "Chỉ số": v.key,
          "Giá trị": v.value,
          "Mức chuẩn": v.target,
          "Trạng thái": v.status,
        })) ?? []),
        ...(pagespeed?.desktop.vitals.map((v) => ({
          "Thiết bị": "Desktop",
          "Chỉ số": v.key,
          "Giá trị": v.value,
          "Mức chuẩn": v.target,
          "Trạng thái": v.status,
        })) ?? []),
      ],
    },
    {
      id: "rep-content",
      type: "Content Audit Report",
      title: `Báo cáo Content SEO Audit – ${project.domain}`,
      description: "Tóm tắt các tiêu chí tối ưu nội dung On-page chuẩn SEO cho các trang đích trọng tâm (Mock Data).",
      generatedAt: "Dữ liệu Demo trực tiếp từ phiên làm việc",
      highlights: [
        { label: "Điểm Content TB (Mẫu)", value: `${Math.min(96, project.seoScore + 3)}/100` },
        { label: "Tiêu chuẩn Title", value: "30–65 ký tự" },
        { label: "Mật độ từ khóa chuẩn", value: "0.5% – 2.5%" },
        { label: "Chuẩn Heading", value: "1 thẻ H1 duy nhất" },
      ],
      rows: [
        { "Tiêu chí": "Thẻ SEO Title", "Chuẩn khuyến nghị": "30 – 65 ký tự, chứa từ khóa", "Đánh giá mẫu": "Đạt 85% số trang" },
        { "Tiêu chí": "Meta Description", "Chuẩn khuyến nghị": "110 – 165 ký tự", "Đánh giá mẫu": "Cần bổ sung 19 trang" },
        { "Tiêu chí": "Cấu trúc H1 / H2 / H3", "Chuẩn khuyến nghị": "1 H1 + >= 2 H2", "Đánh giá mẫu": "Đạt chuẩn" },
        { "Tiêu chí": "Thuộc tính Alt hình ảnh", "Chuẩn khuyến nghị": "100% ảnh có Alt", "Đánh giá mẫu": "Thiếu ở một số ảnh sản phẩm" },
      ],
    },
  ];
}
