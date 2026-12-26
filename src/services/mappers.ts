import type {
  ApiBrokenLink,
  ApiCrawledPage,
  ApiIndexCheck,
  ApiKeyword,
  ApiPageSpeedReport,
  ApiWebsite,
} from "@/services/api";
import type {
  ActivityItem,
  CoreWebVitalMetric,
  CwvStatus,
  IndexedUrlRecord,
  IndexStatus,
  OverviewIssue,
  PageSpeedDeviceReport,
  PageSpeedProjectData,
  SearchIntent,
  SeoProject,
  TechnicalIssueItem,
  TrackedKeyword,
} from "@/types/seo";

function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "Chưa kiểm tra";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function capitalizeIntent(intent: string | null | undefined): SearchIntent {
  const normalized = (intent || "informational").toLowerCase();
  if (normalized === "navigational") return "Navigational";
  if (normalized === "commercial") return "Commercial";
  if (normalized === "transactional") return "Transactional";
  return "Informational";
}

export function mapWebsiteToProject(
  site: ApiWebsite,
  extras?: {
    totalKeywords?: number;
    avgPosition?: number | null;
    indexedPages?: number;
    crawledUrls?: number;
    organicClicks?: number | null;
    organicImpressions?: number | null;
  }
): SeoProject {
  const score = site.seo_score ?? 0;
  const status: SeoProject["status"] =
    score === 0 || score >= 80
      ? "Healthy"
      : score >= 55
        ? "Needs Attention"
        : "Critical";

  return {
    id: String(site.id),
    name: site.name,
    domain: site.domain,
    description: site.description || site.base_url,
    seoScore: score,
    organicClicks: extras?.organicClicks ?? 0,
    organicImpressions: extras?.organicImpressions ?? 0,
    avgPosition: extras?.avgPosition ?? 0,
    totalKeywords: extras?.totalKeywords ?? 0,
    indexedPages: extras?.indexedPages ?? site.indexed_pages ?? 0,
    totalPages: site.total_pages || extras?.crawledUrls || 0,
    crawledUrls: extras?.crawledUrls ?? site.total_pages ?? 0,
    lastAudit: formatShortDate(site.last_audit_at || site.created_at),
    status,
    isDemoData: false,
  };
}

function rateVital(
  value: number | null,
  goodMax: number,
  needsMax: number
): CwvStatus {
  if (value === null) return "Needs Improvement";
  if (value <= goodMax) return "Good";
  if (value <= needsMax) return "Needs Improvement";
  return "Poor";
}

function formatMs(val: number | null): string {
  if (val === null) return "—";
  if (val >= 1000) return `${(val / 1000).toFixed(2)}s`;
  return `${Math.round(val)}ms`;
}

export function emptyPageSpeedDevice(): PageSpeedDeviceReport {
  return {
    scorePerformance: 0,
    scoreAccessibility: 0,
    scoreBestPractices: 0,
    scoreSeo: 0,
    lastAnalyzed: "Chưa chạy phân tích",
    vitals: [
      {
        key: "LCP",
        label: "Largest Contentful Paint",
        value: "—",
        target: "<= 2.5s",
        status: "Needs Improvement",
        description: "Chạy Run Analysis để đo từ Google PageSpeed Insights v5.",
      },
      {
        key: "INP",
        label: "Interaction to Next Paint",
        value: "—",
        target: "<= 200ms",
        status: "Needs Improvement",
        description: "Độ phản hồi tương tác người dùng.",
      },
      {
        key: "CLS",
        label: "Cumulative Layout Shift",
        value: "—",
        target: "<= 0.1",
        status: "Needs Improvement",
        description: "Độ ổn định bố cục trang.",
      },
      {
        key: "FCP",
        label: "First Contentful Paint",
        value: "—",
        target: "<= 1.8s",
        status: "Needs Improvement",
        description: "Thời điểm hiển thị nội dung đầu tiên.",
      },
      {
        key: "TTFB",
        label: "Time to First Byte",
        value: "—",
        target: "<= 800ms",
        status: "Needs Improvement",
        description: "Thời gian phản hồi máy chủ.",
      },
    ],
    opportunities: [],
    history: [],
  };
}

export function mapPageSpeedReport(
  report: ApiPageSpeedReport,
  historyList: ApiPageSpeedReport[] = []
): PageSpeedDeviceReport {
  const vitals: CoreWebVitalMetric[] = [
    {
      key: "LCP",
      label: "Largest Contentful Paint",
      value: formatMs(report.lcp_ms),
      target: "<= 2.5s",
      status: rateVital(report.lcp_ms, 2500, 4000),
      description: "Thời gian hiển thị phần tử nội dung lớn nhất.",
    },
    {
      key: "INP",
      label: "Interaction to Next Paint",
      value: formatMs(report.inp_ms),
      target: "<= 200ms",
      status: rateVital(report.inp_ms, 200, 500),
      description: "Độ phản hồi tương tác trang.",
    },
    {
      key: "CLS",
      label: "Cumulative Layout Shift",
      value: report.cls !== null ? report.cls.toFixed(3) : "—",
      target: "<= 0.1",
      status: rateVital(report.cls, 0.1, 0.25),
      description: "Mức độ dịch chuyển bố cục ngoài ý muốn.",
    },
    {
      key: "FCP",
      label: "First Contentful Paint",
      value: formatMs(report.fcp_ms),
      target: "<= 1.8s",
      status: rateVital(report.fcp_ms, 1800, 3000),
      description: "Thời điểm trình duyệt vẽ nội dung đầu tiên.",
    },
    {
      key: "TTFB",
      label: "Time to First Byte",
      value: formatMs(report.ttfb_ms),
      target: "<= 800ms",
      status: rateVital(report.ttfb_ms, 800, 1800),
      description: "Độ trễ phản hồi byte đầu tiên từ server.",
    },
  ];

  const opportunities = (report.opportunities || []).map((opp) => ({
    id: opp.id,
    title: opp.title,
    impact:
      opp.savings_ms >= 500
        ? ("High" as const)
        : opp.savings_ms >= 150
          ? ("Medium" as const)
          : ("Low" as const),
    savings:
      opp.savings_ms > 0
        ? `Tiết kiệm ~${formatMs(opp.savings_ms)}`
        : opp.savings_bytes > 0
          ? `Giảm ~${Math.round(opp.savings_bytes / 1024)} KB`
          : "Cải thiện cấu trúc",
    description: opp.description || opp.title,
  }));

  const history = [...historyList]
    .reverse()
    .slice(-10)
    .map((h) => ({
      date: formatShortDate(h.measured_at),
      performance: h.performance_score,
      seo: h.seo_score,
    }));

  return {
    scorePerformance: report.performance_score,
    scoreAccessibility: report.accessibility_score,
    scoreBestPractices: report.best_practices_score,
    scoreSeo: report.seo_score,
    lastAnalyzed: formatShortDate(report.measured_at),
    vitals,
    opportunities,
    history:
      history.length > 0
        ? history
        : [
            {
              date: formatShortDate(report.measured_at),
              performance: report.performance_score,
              seo: report.seo_score,
            },
          ],
  };
}

export function buildLivePageSpeedProjectData(
  projectId: string,
  sampleUrl: string,
  mobileReports: ApiPageSpeedReport[],
  desktopReports: ApiPageSpeedReport[]
): PageSpeedProjectData {
  return {
    projectId,
    sampleUrl,
    mobile: mobileReports[0]
      ? mapPageSpeedReport(mobileReports[0], mobileReports)
      : emptyPageSpeedDevice(),
    desktop: desktopReports[0]
      ? mapPageSpeedReport(desktopReports[0], desktopReports)
      : emptyPageSpeedDevice(),
  };
}

function normalizeIndexStatus(verdict: string): IndexStatus {
  const known: IndexStatus[] = [
    "Indexed",
    "Not Indexed",
    "Crawled – Currently Not Indexed",
    "Discovered – Currently Not Indexed",
    "Blocked by Robots.txt",
    "Noindex",
    "Error",
    "Unknown",
  ];
  const matched = known.find((k) => k.toLowerCase() === verdict.toLowerCase());
  if (matched) return matched;
  const lower = verdict.toLowerCase();
  if (lower.includes("robots")) return "Blocked by Robots.txt";
  if (lower.includes("noindex")) return "Noindex";
  if (lower.includes("crawled")) return "Crawled – Currently Not Indexed";
  if (lower.includes("discovered")) return "Discovered – Currently Not Indexed";
  if (lower.includes("error") || lower.includes("fail")) return "Error";
  if (lower.includes("không xác định") || lower.includes("unknown")) return "Unknown";
  return "Not Indexed";
}

export function mapIndexCheck(item: ApiIndexCheck): IndexedUrlRecord {
  return {
    id: `idx-${item.id}`,
    projectId: String(item.website_id),
    url: item.checked_url,
    indexStatus: normalizeIndexStatus(item.verdict),
    httpStatus: item.http_status ?? 200,
    lastCrawl: item.last_crawl_time ? formatShortDate(item.last_crawl_time) : item.checked_date,
    coverageState: item.coverage_state || item.verdict,
    issue: item.issue_detail || (item.verdict === "Indexed" ? "Không có lỗi" : item.verdict),
  };
}

export function mapKeyword(
  kw: ApiKeyword,
  rankings: Array<{ position: number | null; checked_at: string }> = []
): TrackedKeyword {
  const pos = kw.current_position ?? 0;
  const prev = kw.previous_position ?? pos;
  const history =
    rankings.length > 0
      ? rankings
          .filter((r) => r.position !== null)
          .map((r) => ({
            date: formatShortDate(r.checked_at),
            position: r.position as number,
          }))
      : pos > 0
        ? [{ date: formatShortDate(kw.last_checked_at), position: pos }]
        : [];

  return {
    id: String(kw.id),
    projectId: String(kw.website_id),
    keyword: kw.keyword,
    intent: capitalizeIntent(kw.search_intent),
    position: pos,
    previousPosition: prev,
    searchVolume: kw.search_volume,
    difficulty: kw.keyword_difficulty,
    rankingUrl: kw.target_url || "/",
    country: kw.country,
    device: kw.device === "mobile" ? "Mobile" : "Desktop",
    lastUpdated: formatShortDate(kw.last_checked_at),
    history,
  };
}

export function mapTechnicalIssues(
  projectId: string,
  pages: ApiCrawledPage[],
  brokenLinks: ApiBrokenLink[]
): { technical: TechnicalIssueItem[]; overview: OverviewIssue[] } {
  const technical: TechnicalIssueItem[] = [];

  for (const link of brokenLinks) {
    technical.push({
      id: `bl-${link.id}`,
      projectId,
      url: link.target_url,
      checkGroup: "Broken Links",
      httpStatus: link.http_status ?? 0,
      severity: link.severity === "warning" ? "warning" : "critical",
      title: `Broken Link (${link.http_status ?? link.issue_type}) từ ${link.source_url}`,
      detail: `Nguồn: ${link.source_url} → Đích: ${link.target_url} (${link.issue_type})`,
      howToFix: "Cập nhật URL đích hợp lệ hoặc gỡ bỏ liên kết hỏng trên trang nguồn.",
    });
  }

  for (const page of pages) {
    if (page.http_status !== null && page.http_status >= 400) {
      technical.push({
        id: `http-${page.id}`,
        projectId,
        url: page.url,
        checkGroup: "HTTP Status",
        httpStatus: page.http_status,
        severity: "critical",
        title: `Trang trả mã lỗi HTTP ${page.http_status}`,
        detail: `Crawler ghi nhận HTTP ${page.http_status} tại ${page.url}.`,
        howToFix: "Khôi phục trang hoặc cấu hình redirect 301 về URL phù hợp.",
      });
    }
    if (!page.meta_description) {
      technical.push({
        id: `meta-${page.id}`,
        projectId,
        url: page.url,
        checkGroup: "Missing Meta Description",
        httpStatus: page.http_status ?? 200,
        severity: "warning",
        title: "Thiếu thẻ Meta Description",
        detail: `Trang ${page.url} chưa có thẻ meta description.`,
        howToFix: "Bổ sung mô tả 120–155 ký tự chứa từ khóa chính.",
      });
    }
    if (!page.canonical_url) {
      technical.push({
        id: `can-${page.id}`,
        projectId,
        url: page.url,
        checkGroup: "Canonical",
        httpStatus: page.http_status ?? 200,
        severity: "notice",
        title: "Thiếu thẻ Canonical",
        detail: `Trang ${page.url} chưa khai báo thẻ link rel="canonical".`,
        howToFix: "Thêm thẻ canonical tự tham chiếu để tránh trùng lặp URL.",
      });
    }
  }

  const overview: OverviewIssue[] = technical.slice(0, 8).map((item) => ({
    id: `ov-${item.id}`,
    projectId,
    title: item.title,
    category: item.checkGroup === "Broken Links" || item.checkGroup === "HTTP Status" ? "Technical" : "On-Page",
    severity: item.severity,
    affectedUrls: 1,
    description: item.detail,
    recommendation: item.howToFix,
    sampleUrls: [item.url],
  }));

  return { technical, overview };
}

export function mapJobToActivity(
  projectId: string,
  job: {
    id: string;
    job_type: string;
    status: string;
    created_at: string;
    finished_at: string | null;
  }
): ActivityItem {
  const typeMap: Record<string, ActivityItem["type"]> = {
    pagespeed: "PageSpeed Analysis Completed",
    technical_audit: "Website Audit Completed",
    content_audit: "New SEO Issues Found",
  };
  return {
    id: `job-${job.id}`,
    projectId,
    type: typeMap[job.job_type] || "Website Audit Completed",
    message: `Job ${job.job_type} (${job.status})`,
    timestamp: formatShortDate(job.finished_at || job.created_at),
    status: job.status === "completed" ? "success" : job.status === "failed" ? "warning" : "info",
  };
}
