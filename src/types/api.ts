export interface ApiUser {
  id: number;
  name: string;
  email: string;
  role: string;
  created_at?: string;
  updated_at?: string;
}

export interface AuthResponse {
  token: string;
  user: ApiUser;
}

export interface MeResponse {
  user: ApiUser;
  gsc_connected: boolean;
}

export interface ApiWebsite {
  id: number;
  user_id: number;
  name: string;
  domain: string;
  base_url: string;
  description: string | null;
  status: "active" | "paused" | "archived";
  gsc_property_url?: string | null;
  gsc_verified?: boolean;
  latest_seo_score?: number | null;
  total_pages?: number | null;
  indexed_pages?: number | null;
  last_audit_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface WebsitePayload {
  name: string;
  base_url: string;
  description?: string;
  status?: "active" | "paused" | "archived";
}

export interface ValidationErrorMap {
  [field: string]: string[];
}

export interface JobStatusResponse {
  job_id: string;
  website_id: number;
  job_type: string;
  status: "queued" | "pending" | "running" | "processing" | "done" | "completed" | "failed";
  progress_pct: number;
  result_summary?: Record<string, unknown> | null;
  error_log?: string | null;
  started_at?: string | null;
  finished_at?: string | null;
}

export interface ApiPageSpeedOpportunity {
  id?: string;
  title: string;
  impact?: "High" | "Medium" | "Low";
  savings?: string;
  savings_ms?: number;
  description?: string;
}

export interface ApiPageSpeedReport {
  id: number;
  website_id: number;
  audit_job_id?: string | null;
  target_url: string;
  strategy: "mobile" | "desktop";
  performance_score: number;
  accessibility_score: number;
  best_practices_score: number;
  seo_score: number;
  lcp_ms: number | null;
  inp_ms: number | null;
  cls: number | null;
  fcp_ms: number | null;
  ttfb_ms: number | null;
  opportunities: ApiPageSpeedOpportunity[] | null;
  measured_at: string | null;
}

export interface ApiPageSpeedResponse {
  latest: ApiPageSpeedReport | null;
  history: ApiPageSpeedReport[];
}

export interface ApiPythonIssue {
  code?: string;
  severity?: string;
  category?: string;
  label?: string;
  title?: string;
  message?: string;
  recommendation?: string;
  measured?: string;
  recommended?: string;
  score?: number;
  max_score?: number;
}

export interface ApiCrawledPage {
  id: number;
  website_id: number;
  audit_job_id?: string | null;
  url: string;
  http_status: number;
  title: string | null;
  meta_description: string | null;
  h1: string | null;
  canonical_url: string | null;
  word_count: number;
  seo_score: number | null;
  issues_count: number;
  is_indexable: boolean;
  load_time_ms?: number | null;
  audit_data?: {
    url?: string;
    seo_score?: number;
    word_count?: number;
    keyword_density?: number;
    avg_sentence_words?: number;
    issues?: ApiPythonIssue[];
    checks?: ApiPythonIssue[];
    category_scores?: Array<{ category: string; score: number; max_score: number }>;
  } | null;
  crawled_at: string | null;
}

export interface ApiContentAuditResponse {
  latest: ApiCrawledPage | null;
  data: ApiCrawledPage[];
}

export interface ApiOverviewKeyword {
  id: number;
  keyword: string;
  intent?: string | null;
  current_position?: number | null;
  previous_position?: number | null;
  search_volume?: number | null;
  difficulty?: number | null;
  ranked_url?: string | null;
}

export interface ApiOverviewJob {
  id: string;
  job_type: string;
  status: string;
  progress_pct: number;
  started_at?: string | null;
  finished_at?: string | null;
  created_at?: string | null;
}

export interface ApiOverviewResponse {
  website: ApiWebsite & { seo_score?: number | null };
  range: string;
  kpis: {
    seo_health_score: number | null;
    average_position: number | null;
    total_keywords: number;
    indexed_pages: number;
    total_crawled_urls: number;
  };
  issues_summary: {
    critical: number;
    warnings: number;
  };
  latest_pagespeed: ApiPageSpeedReport | null;
  top_keywords: ApiOverviewKeyword[];
  recent_jobs: ApiOverviewJob[];
}

export interface ApiBrokenLink {
  id: number;
  website_id: number;
  audit_job_id?: string | null;
  source_url: string;
  target_url: string;
  link_text?: string | null;
  http_status: number | null;
  severity: "critical" | "warning" | "notice";
  check_group?: string | null;
  error_message?: string | null;
}

export interface ApiTechnicalAuditResponse {
  summary: {
    total_urls: number;
    issues_found: number;
    critical_issues: number;
    warnings: number;
    broken_links_count: number;
  };
  crawled_pages: ApiCrawledPage[];
  broken_links: ApiBrokenLink[];
}

export interface ApiIndexCheck {
  id: number;
  website_id: number;
  checked_url: string;
  verdict: string;
  coverage_state: string | null;
  indexing_state?: string | null;
  robots_txt_state?: string | null;
  page_fetch_state?: string | null;
  http_status: number | null;
  last_crawl_time: string | null;
  issue_detail: string | null;
  checked_date?: string | null;
}

export interface ApiIndexCheckResponse {
  summary: {
    total_urls: number;
    indexed: number;
    not_indexed: number;
    errors: number;
    unknown: number;
    daily_quota_remaining: number;
    daily_limit: number;
  };
  data: ApiIndexCheck[];
}

export interface ApiKeyword {
  id: number;
  website_id: number;
  keyword: string;
  country: string;
  language: string;
  device: "desktop" | "mobile";
  search_intent: "informational" | "navigational" | "commercial" | "transactional";
  search_volume: number;
  keyword_difficulty: number;
  cpc: number;
  target_url: string | null;
  current_position: number | null;
  previous_position?: number | null;
  last_checked_at: string | null;
}

export interface ApiKeywordRanking {
  id: number;
  keyword_id: number;
  position: number | null;
  previous_position: number | null;
  ranking_url: string | null;
  checked_at: string;
}

export interface ApiKeywordIdea {
  id: number;
  seed_keyword: string;
  keyword: string;
  country: string;
  language: string;
  search_volume: number;
  keyword_difficulty: number;
  cpc: number;
  competition?: string | null;
  search_intent?: string | null;
}

export interface ApiKeywordResearchResponse {
  seed: string;
  country: string;
  language: string;
  has_data: boolean;
  data: ApiKeywordIdea[];
}

export type ApiReportType = "overview" | "technical" | "keywords" | "pagespeed" | "content";

export interface ApiReportResponse {
  report_type: ApiReportType;
  generated_at: string;
  website: {
    id: number;
    name: string;
    domain: string;
  };
  data: Record<string, unknown>;
}

