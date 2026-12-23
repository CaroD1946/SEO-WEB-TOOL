import type { IndexedUrlRecord, IndexStatus } from "@/types/seo";

export const INITIAL_INDEX_RECORDS: IndexedUrlRecord[] = [
  {
    id: "idx-1",
    projectId: "proj-zkar",
    url: "https://zkarauto.vn/",
    indexStatus: "Indexed",
    httpStatus: 200,
    lastCrawl: "2026-12-23 06:15",
    coverageState: "Submitted and indexed",
    issue: "Không có lỗi",
    canonicalUrl: "https://zkarauto.vn/",
  },
  {
    id: "idx-2",
    projectId: "proj-zkar",
    url: "https://zkarauto.vn/phu-kien-o-to",
    indexStatus: "Indexed",
    httpStatus: 200,
    lastCrawl: "2026-12-22 22:40",
    coverageState: "Submitted and indexed",
    issue: "Không có lỗi",
    canonicalUrl: "https://zkarauto.vn/phu-kien-o-to",
  },
  {
    id: "idx-3",
    projectId: "proj-zkar",
    url: "https://zkarauto.vn/blog/chon-camera-hanh-trinh-2026",
    indexStatus: "Crawled – Currently Not Indexed",
    httpStatus: 200,
    lastCrawl: "2026-12-21 15:10",
    coverageState: "Crawled - currently not indexed",
    issue: "Nội dung mỏng hoặc chưa đủ tín hiệu liên kết nội bộ",
    canonicalUrl: "https://zkarauto.vn/blog/chon-camera-hanh-trinh-2026",
  },
  {
    id: "idx-4",
    projectId: "proj-zkar",
    url: "https://zkarauto.vn/san-pham/android-box-pro-new",
    indexStatus: "Discovered – Currently Not Indexed",
    httpStatus: 200,
    lastCrawl: "Chưa thu thập",
    coverageState: "Discovered - currently not indexed",
    issue: "Google đã phát hiện URL từ Sitemap nhưng đang chờ xếp hàng crawl",
  },
  {
    id: "idx-5",
    projectId: "proj-zkar",
    url: "https://zkarauto.vn/admin/dashboard",
    indexStatus: "Blocked by Robots.txt",
    httpStatus: 200,
    lastCrawl: "2026-12-19 09:00",
    coverageState: "Blocked by robots.txt",
    issue: "Đường dẫn /admin/ bị chặn đúng chủ đích trong robots.txt",
  },
  {
    id: "idx-6",
    projectId: "proj-zkar",
    url: "https://zkarauto.vn/gio-hang",
    indexStatus: "Noindex",
    httpStatus: 200,
    lastCrawl: "2026-12-20 11:30",
    coverageState: "Excluded by ‘noindex’ tag",
    issue: "Chứa thẻ <meta name='robots' content='noindex'>",
  },
  {
    id: "idx-7",
    projectId: "proj-zkar",
    url: "https://zkarauto.vn/phu-kien/camera-hanh-trinh-v1",
    indexStatus: "Error",
    httpStatus: 404,
    lastCrawl: "2026-12-22 04:12",
    coverageState: "Not found (404)",
    issue: "Trang trả về lỗi 404 Not Found cần chuyển hướng 301",
  },
  {
    id: "idx-8",
    projectId: "proj-zkar",
    url: "https://zkarauto.vn/tin-tuc/su-kien-cuoi-nam",
    indexStatus: "Not Indexed",
    httpStatus: 301,
    lastCrawl: "2026-12-18 14:22",
    coverageState: "Page with redirect",
    issue: "URL chuyển hướng 301 sang trang đích mới",
  },
  {
    id: "idx-9",
    projectId: "proj-zkar",
    url: "https://zkarauto.vn/landing/chien-dich-tet",
    indexStatus: "Unknown",
    httpStatus: 200,
    lastCrawl: "Chưa có dữ liệu",
    coverageState: "URL is unknown to Google (Mock)",
    issue: "URL mới chưa xuất hiện trong tập dữ liệu mẫu",
  },
  // Project 2: BlockCraft Hub
  {
    id: "idx-10",
    projectId: "proj-mc",
    url: "https://blockcrafthub.net/minecraft-server",
    indexStatus: "Indexed",
    httpStatus: 200,
    lastCrawl: "2026-12-23 05:40",
    coverageState: "Submitted and indexed",
    issue: "Không có lỗi",
  },
  {
    id: "idx-11",
    projectId: "proj-mc",
    url: "https://blockcrafthub.net/guides/survival-1-21",
    indexStatus: "Noindex",
    httpStatus: 200,
    lastCrawl: "2026-12-22 17:50",
    coverageState: "Excluded by ‘noindex’ tag",
    issue: "Còn sót thẻ meta noindex từ môi trường staging",
  },
  // Project 3: TechStack Academy
  {
    id: "idx-12",
    projectId: "proj-dev",
    url: "https://techstack.edu.vn/web-development",
    indexStatus: "Indexed",
    httpStatus: 200,
    lastCrawl: "2026-12-23 08:15",
    coverageState: "Submitted and indexed",
    issue: "Không có lỗi",
  },
];

export function mockInspectUrl(projectId: string, rawUrl: string): IndexedUrlRecord {
  const cleanUrl = rawUrl.trim();
  const lower = cleanUrl.toLowerCase();

  let indexStatus: IndexStatus = "Indexed";
  let httpStatus = 200;
  let coverageState = "Submitted and indexed (Mô phỏng)";
  let issue = "Không phát hiện vấn đề lập chỉ mục (Mock)";

  if (lower.includes("admin") || lower.includes("private") || lower.includes("wp-login")) {
    indexStatus = "Blocked by Robots.txt";
    coverageState = "Blocked by robots.txt (Mô phỏng)";
    issue = "URL khớp quy tắc Disallow trong robots.txt mẫu";
  } else if (lower.includes("404") || lower.includes("broken") || lower.includes("error")) {
    indexStatus = "Error";
    httpStatus = 404;
    coverageState = "Not found (404) (Mô phỏng)";
    issue = "URL mô phỏng trả về mã lỗi HTTP 404";
  } else if (lower.includes("draft") || lower.includes("cart") || lower.includes("noindex")) {
    indexStatus = "Noindex";
    coverageState = "Excluded by ‘noindex’ tag (Mô phỏng)";
    issue = "Trang có thẻ meta noindex ngăn lập chỉ mục";
  } else if (lower.includes("new") || lower.includes("preview")) {
    indexStatus = "Discovered – Currently Not Indexed";
    coverageState = "Discovered - currently not indexed (Mô phỏng)";
    issue = "Đã phát hiện qua Sitemap nhưng chưa crawl";
  } else if (lower.includes("thin") || lower.includes("tag")) {
    indexStatus = "Crawled – Currently Not Indexed";
    coverageState = "Crawled - currently not indexed (Mô phỏng)";
    issue = "Đã crawl nhưng nội dung chưa đủ chất lượng để lập chỉ mục";
  } else if (lower.includes("unknown") || lower.includes("test")) {
    indexStatus = "Unknown";
    coverageState = "URL is unknown (Mô phỏng)";
    issue = "Chưa có lịch sử lập chỉ mục trong tập Mock Data";
  } else if (lower.includes("redirect") || lower.includes("old")) {
    indexStatus = "Not Indexed";
    httpStatus = 301;
    coverageState = "Page with redirect (Mô phỏng)";
    issue = "URL chuyển hướng 301 sang trang khác";
  }

  return {
    id: `idx-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    projectId,
    url: cleanUrl,
    indexStatus,
    httpStatus,
    lastCrawl: indexStatus === "Unknown" ? "Chưa có dữ liệu" : "Vừa kiểm tra (Mock)",
    coverageState,
    issue,
    canonicalUrl: indexStatus === "Indexed" ? cleanUrl : undefined,
  };
}
