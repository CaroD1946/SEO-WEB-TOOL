import type {
  ActivityItem,
  DemoSettings,
  NotificationItem,
  OverviewIssue,
  PerformancePoint,
  SeoProject,
  TimeRange,
} from "@/types/seo";

export const INITIAL_PROJECTS: SeoProject[] = [
  {
    id: "proj-zkar",
    name: "ZKar Auto Commerce",
    domain: "zkarauto.vn",
    description:
      "Website thương mại điện tử phụ kiện & nội thất ô tô (Dự án mẫu chính trình bày Demo).",
    seoScore: 84,
    organicClicks: 18420,
    organicImpressions: 294500,
    avgPosition: 9.4,
    totalKeywords: 128,
    indexedPages: 342,
    totalPages: 380,
    crawledUrls: 380,
    lastAudit: "2026-12-23 14:20",
    status: "Healthy",
    isDemoData: true,
  },
  {
    id: "proj-mc",
    name: "BlockCraft Hub",
    domain: "blockcrafthub.net",
    description:
      "Cổng cộng đồng hướng dẫn chơi game, máy chủ Minecraft và tài nguyên mod.",
    seoScore: 76,
    organicClicks: 24910,
    organicImpressions: 412800,
    avgPosition: 11.2,
    totalKeywords: 96,
    indexedPages: 518,
    totalPages: 610,
    crawledUrls: 610,
    lastAudit: "2026-12-22 18:05",
    status: "Needs Attention",
    isDemoData: true,
  },
  {
    id: "proj-dev",
    name: "TechStack Academy",
    domain: "techstack.edu.vn",
    description:
      "Blog chia sẻ kiến thức lập trình Web Development, React, Laravel và SEO kỹ thuật.",
    seoScore: 91,
    organicClicks: 12350,
    organicImpressions: 168900,
    avgPosition: 6.8,
    totalKeywords: 74,
    indexedPages: 215,
    totalPages: 224,
    crawledUrls: 224,
    lastAudit: "2026-12-23 09:45",
    status: "Healthy",
    isDemoData: true,
  },
];

function generateRangePoints(
  baseClicks: number,
  baseImpr: number,
  basePos: number,
  range: TimeRange
): PerformancePoint[] {
  const counts: Record<TimeRange, number> = {
    "7d": 7,
    "30d": 15,
    "90d": 18,
    "12m": 12,
  };
  const count = counts[range];
  const points: PerformancePoint[] = [];

  for (let i = 0; i < count; i++) {
    const progress = i / Math.max(count - 1, 1);
    const wave = Math.sin(i * 1.15) * 0.08 + Math.cos(i * 0.6) * 0.04;
    const growth = 0.86 + progress * 0.24 + wave;

    const clicks = Math.round((baseClicks / 30) * (range === "12m" ? 30 : 1) * growth);
    const impressions = Math.round((baseImpr / 30) * (range === "12m" ? 30 : 1) * (growth + 0.03));
    const avgPosition = Number(
      Math.max(1.5, basePos + (1 - progress) * 2.1 - wave * 4).toFixed(1)
    );

    let label = "";
    if (range === "12m") {
      const m = ((i + 1) % 12) || 12;
      label = `T${m}/26`;
    } else if (range === "7d") {
      label = `${17 + i}/12`;
    } else if (range === "30d") {
      label = `Ngày ${i * 2 + 1}`;
    } else {
      label = `Tuần ${i + 1}`;
    }

    points.push({
      date: label,
      clicks,
      impressions,
      avgPosition,
    });
  }
  return points;
}

export function getPerformanceSeries(
  project: SeoProject,
  range: TimeRange
): PerformancePoint[] {
  return generateRangePoints(
    project.organicClicks,
    project.organicImpressions,
    project.avgPosition,
    range
  );
}

export const INITIAL_OVERVIEW_ISSUES: OverviewIssue[] = [
  {
    id: "iss-1",
    projectId: "proj-zkar",
    title: "Liên kết nội bộ trả về mã lỗi HTTP 404 (Broken Links)",
    category: "Technical",
    severity: "critical",
    affectedUrls: 7,
    description:
      "Phát hiện 7 đường dẫn nội bộ trỏ tới trang sản phẩm cũ đã bị xóa nhưng chưa thiết lập chuyển hướng 301.",
    recommendation:
      "Cập nhật lại href trên bài viết nguồn hoặc cấu hình Redirect 301 về danh mục tương ứng.",
    sampleUrls: ["/phu-kien/camera-hanh-trinh-v1", "/tin-tuc/khuyen-mai-2024", "/san-pham/boc-vo-lang-cu"],
  },
  {
    id: "iss-2",
    projectId: "proj-zkar",
    title: "Thẻ Meta Description dài quá 160 ký tự hoặc bị bỏ trống",
    category: "On-Page",
    severity: "warning",
    affectedUrls: 19,
    description:
      "Một số trang bài viết có Meta Description vượt quá 180 ký tự khiến đoạn mô tả bị cắt trên kết quả tìm kiếm.",
    recommendation:
      "Viết lại mô tả súc tích trong khoảng 130–155 ký tự, chứa từ khóa chính tự nhiên.",
    sampleUrls: ["/blog/huong-dan-dan-phim-cach-nhiet", "/danh-muc/man-hinh-android"],
  },
  {
    id: "iss-3",
    projectId: "proj-zkar",
    title: "Ảnh sản phẩm thiếu thuộc tính Alt hoặc chưa nén WebP",
    category: "Performance",
    severity: "warning",
    affectedUrls: 24,
    description:
      "Hình ảnh dung lượng lớn làm tăng chỉ số LCP trên thiết bị di động lên trên 2.5 giây.",
    recommendation:
      "Chuyển đổi ảnh sang định dạng WebP/AVIF, thêm width/height và thuộc tính alt mô tả rõ nội dung.",
    sampleUrls: ["/san-pham/android-box-z8", "/trang-chu"],
  },
  {
    id: "iss-4",
    projectId: "proj-zkar",
    title: "Một số URL phân trang có thẻ Canonical chưa nhất quán",
    category: "Indexing",
    severity: "notice",
    affectedUrls: 11,
    description:
      "Các trang có tham số ?sort=price đang trỏ self-canonical thay vì trỏ về URL gốc.",
    recommendation:
      "Chuẩn hóa thẻ link rel='canonical' về URL danh mục chính không chứa tham số lọc.",
    sampleUrls: ["/phu-kien?sort=price", "/camera-o-to?page=2&sort=asc"],
  },
  {
    id: "iss-5",
    projectId: "proj-mc",
    title: "Trang bị chặn lập chỉ mục bởi thẻ meta robots noindex",
    category: "Indexing",
    severity: "critical",
    affectedUrls: 12,
    description:
      "12 bài viết hướng dẫn mới xuất bản còn sót thẻ noindex từ môi trường staging.",
    recommendation:
      "Gỡ bỏ meta noindex trên các bài viết chính thức và yêu cầu lập chỉ mục lại.",
    sampleUrls: ["/guides/survival-1-21", "/servers/top-skyblock"],
  },
  {
    id: "iss-6",
    projectId: "proj-mc",
    title: "Trùng lặp thẻ Title trên các trang danh sách server",
    category: "On-Page",
    severity: "warning",
    affectedUrls: 28,
    description:
      "Nhiều trang phân trang chia sẻ cùng một mẫu tiêu đề 'Minecraft Server List'.",
    recommendation:
      "Bổ sung số trang hoặc tên chế độ chơi vào mẫu thẻ Title.",
    sampleUrls: ["/servers?page=2", "/servers?page=3"],
  },
  {
    id: "iss-7",
    projectId: "proj-dev",
    title: "Một số bài viết có thời gian phản hồi TTFB hơi cao trên Mobile",
    category: "Performance",
    severity: "notice",
    affectedUrls: 5,
    description:
      "TTFB trung bình đạt 920ms ở một số bài viết dài chưa bật page cache.",
    recommendation:
      "Kích hoạt cache CDN/HTML tĩnh cho các bài viết hướng dẫn kỹ thuật.",
    sampleUrls: ["/web-development/react-performance-guide"],
  },
];

export const INITIAL_ACTIVITIES: ActivityItem[] = [
  {
    id: "act-1",
    projectId: "proj-zkar",
    type: "Website Audit Completed",
    message: "Hoàn tất mô phỏng kiểm tra 380 URLs trên zkarauto.vn (SEO Score: 84/100).",
    timestamp: "10 phút trước (Demo)",
    status: "success",
  },
  {
    id: "act-2",
    projectId: "proj-zkar",
    type: "Keyword Position Changed",
    message: 'Từ khóa "Minecraft Server" tăng +3 bậc (từ #8 lên #5) trong dữ liệu mẫu.',
    timestamp: "35 phút trước (Demo)",
    status: "info",
  },
  {
    id: "act-3",
    projectId: "proj-zkar",
    type: "New SEO Issues Found",
    message: "Phát hiện 7 liên kết hỏng HTTP 404 cần thiết lập chuyển hướng 301.",
    timestamp: "2 giờ trước (Demo)",
    status: "warning",
  },
  {
    id: "act-4",
    projectId: "proj-zkar",
    type: "PageSpeed Analysis Completed",
    message: "Hoàn thành phân tích PageSpeed Mobile (78đ) & Desktop (94đ).",
    timestamp: "Hôm nay, 14:20 (Demo)",
    status: "success",
  },
  {
    id: "act-5",
    projectId: "proj-mc",
    type: "New SEO Issues Found",
    message: "Cảnh báo 12 URL bài hướng dẫn có thẻ noindex trong bộ dữ liệu mẫu.",
    timestamp: "Hôm qua, 18:05 (Demo)",
    status: "warning",
  },
  {
    id: "act-6",
    projectId: "proj-dev",
    type: "Website Audit Completed",
    message: "Hoàn tất Audit 224 URLs trên techstack.edu.vn (SEO Score: 91/100).",
    timestamp: "Hôm nay, 09:45 (Demo)",
    status: "success",
  },
];

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: "notif-1",
    title: "Chế độ Demo Frontend đang bật",
    message: "Toàn bộ số liệu hiển thị là Mock Data phục vụ trình bày với người hướng dẫn.",
    time: "Vừa xong",
    read: false,
    type: "info",
  },
  {
    id: "notif-2",
    title: "Cảnh báo Broken Links (Mẫu)",
    message: "Phát hiện 7 liên kết HTTP 404 trên dự án zkarauto.vn.",
    time: "15 phút trước",
    read: false,
    type: "warning",
  },
  {
    id: "notif-3",
    title: "Hoàn tất PageSpeed Mock",
    message: "Điểm hiệu suất Desktop đạt 94/100 trên trang chủ.",
    time: "1 giờ trước",
    read: true,
    type: "success",
  },
];

export const DEFAULT_SETTINGS: DemoSettings = {
  profileName: "Nguyễn Minh Tuấn (IT Intern)",
  profileEmail: "intern.seo@company-demo.vn",
  profileRole: "Thực tập sinh IT – Full-stack & SEO Tools",
  defaultCountry: "VN (Việt Nam)",
  defaultDevice: "Mobile",
  language: "vi",
  sidebarCompactDefault: false,
  notifications: {
    rankDropAlert: true,
    crawlErrorAlert: true,
    weeklySummaryMock: false,
  },
};
