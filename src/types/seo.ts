export type ThemeMode = "light" | "dark";

export type TimeRange = "7d" | "30d" | "90d" | "12m";

export type SearchIntent =
  | "Informational"
  | "Navigational"
  | "Commercial"
  | "Transactional";

export type SeverityLevel = "critical" | "warning" | "notice" | "passed";

export interface SeoProject {
  id: string;
  name: string;
  domain: string;
  description: string;
  seoScore: number;
  organicClicks: number;
  organicImpressions: number;
  avgPosition: number;
  totalKeywords: number;
  indexedPages: number;
  totalPages: number;
  crawledUrls: number;
  lastAudit: string;
  status: "Healthy" | "Needs Attention" | "Critical";
  isDemoData: boolean;
}

export interface PerformancePoint {
  date: string;
  clicks: number;
  impressions: number;
  avgPosition: number;
}

export interface OverviewIssue {
  id: string;
  projectId: string;
  title: string;
  category: "Technical" | "On-Page" | "Performance" | "Indexing";
  severity: Exclude<SeverityLevel, "passed">;
  affectedUrls: number;
  description: string;
  recommendation: string;
  sampleUrls: string[];
}

export interface ActivityItem {
  id: string;
  projectId: string;
  type:
    | "Website Audit Completed"
    | "Keyword Position Changed"
    | "New SEO Issues Found"
    | "PageSpeed Analysis Completed";
  message: string;
  timestamp: string;
  status: "success" | "info" | "warning";
}

export interface RankHistoryPoint {
  date: string;
  position: number;
}

export interface TrackedKeyword {
  id: string;
  projectId: string;
  keyword: string;
  intent: SearchIntent;
  position: number;
  previousPosition: number;
  searchVolume: number;
  difficulty: number;
  rankingUrl: string;
  country: string;
  device: "Desktop" | "Mobile";
  lastUpdated: string;
  history: RankHistoryPoint[];
}

export type IndexStatus =
  | "Indexed"
  | "Not Indexed"
  | "Crawled – Currently Not Indexed"
  | "Discovered – Currently Not Indexed"
  | "Blocked by Robots.txt"
  | "Noindex"
  | "Error"
  | "Unknown";

export interface IndexedUrlRecord {
  id: string;
  projectId: string;
  url: string;
  indexStatus: IndexStatus;
  httpStatus: number;
  lastCrawl: string;
  coverageState: string;
  issue: string;
  canonicalUrl?: string;
}

export type CwvStatus = "Good" | "Needs Improvement" | "Poor";

export interface CoreWebVitalMetric {
  key: "LCP" | "INP" | "CLS" | "FCP" | "TTFB";
  label: string;
  value: string;
  target: string;
  status: CwvStatus;
  description: string;
}

export interface PageSpeedOpportunity {
  id: string;
  title: string;
  impact: "High" | "Medium" | "Low";
  savings: string;
  description: string;
}

export interface PageSpeedDeviceReport {
  scorePerformance: number;
  scoreAccessibility: number;
  scoreBestPractices: number;
  scoreSeo: number;
  lastAnalyzed: string;
  vitals: CoreWebVitalMetric[];
  opportunities: PageSpeedOpportunity[];
  history: { date: string; performance: number; seo: number }[];
}

export interface PageSpeedProjectData {
  projectId: string;
  sampleUrl: string;
  mobile: PageSpeedDeviceReport;
  desktop: PageSpeedDeviceReport;
}

export interface KeywordSuggestionItem {
  id: string;
  keyword: string;
  searchVolume: number;
  difficulty: number;
  cpc: number;
  competition: "Low" | "Medium" | "High";
  intent: SearchIntent;
}

export interface KeywordResearchDataset {
  seedKey: string;
  displayKeyword: string;
  country: string;
  language: string;
  searchEngine: string;
  overview: {
    searchVolume: number;
    difficulty: number;
    cpc: number;
    competition: "Low" | "Medium" | "High";
    intent: SearchIntent;
    trend: number[];
  };
  suggestions: KeywordSuggestionItem[];
  relatedKeywords: string[];
}

export interface ContentCheckItem {
  id: string;
  category: "Title & Meta" | "Headings" | "Keywords & Content" | "Media & Links";
  label: string;
  measured: string;
  recommended: string;
  severity: "critical" | "warning" | "suggestion" | "passed";
  score: number;
  maxScore: number;
  recommendation: string;
}

export interface ContentAuditPreset {
  id: string;
  projectId: string;
  url: string;
  targetKeyword: string;
  html: string;
}

export type TechnicalCheckGroup =
  | "HTTP Status"
  | "Broken Links"
  | "Redirects"
  | "Robots.txt"
  | "Sitemap.xml"
  | "Canonical"
  | "Duplicate Titles"
  | "Missing Meta Description"
  | "Missing Alt"
  | "Internal Linking";

export interface TechnicalIssueItem {
  id: string;
  projectId: string;
  url: string;
  checkGroup: TechnicalCheckGroup;
  httpStatus: number;
  severity: "critical" | "warning" | "notice";
  title: string;
  detail: string;
  howToFix: string;
}

export interface CompetitorProfile {
  id: string;
  projectId: string;
  domain: string;
  name: string;
  organicKeywords: number;
  estimatedTraffic: number;
  keywordOverlapPct: number;
  seoHealthScore: number;
  avgPosition: number;
  sharedKeywords: {
    keyword: string;
    volume: number;
    ourPosition: number;
    competitorPosition: number;
    url: string;
  }[];
  keywordGap: {
    keyword: string;
    volume: number;
    difficulty: number;
    competitorPosition: number;
    intent: SearchIntent;
    opportunity: "High" | "Medium";
  }[];
}

export interface SeoReportTemplate {
  id: string;
  type:
    | "SEO Overview Report"
    | "Technical SEO Report"
    | "Keyword Report"
    | "PageSpeed Report"
    | "Content Audit Report";
  title: string;
  description: string;
  generatedAt: string;
  highlights: { label: string; value: string }[];
  rows: Record<string, string | number>[];
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  time: string;
  read: boolean;
  type: "info" | "warning" | "success";
}

export interface DemoSettings {
  profileName: string;
  profileEmail: string;
  profileRole: string;
  defaultCountry: string;
  defaultDevice: "Desktop" | "Mobile";
  language: "vi" | "en";
  sidebarCompactDefault: boolean;
  notifications: {
    rankDropAlert: boolean;
    crawlErrorAlert: boolean;
    weeklySummaryMock: boolean;
  };
}
