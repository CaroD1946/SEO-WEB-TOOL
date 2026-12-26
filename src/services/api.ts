const TOKEN_KEY = "seo_platform_api_token_v1";
const API_URL_KEY = "seo_platform_api_base_url_v1";

export function getDefaultApiBaseUrl(): string {
  const envUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;
  return (envUrl && envUrl.trim()) || "http://localhost:8000/api";
}

export function getApiBaseUrl(): string {
  try {
    const saved = localStorage.getItem(API_URL_KEY);
    if (saved && saved.trim()) return saved.trim().replace(/\/+$/, "");
  } catch {
    // Ignore storage read error
  }
  return getDefaultApiBaseUrl().replace(/\/+$/, "");
}

export function setApiBaseUrl(url: string): void {
  const cleaned = url.trim().replace(/\/+$/, "");
  try {
    if (cleaned) {
      localStorage.setItem(API_URL_KEY, cleaned);
    } else {
      localStorage.removeItem(API_URL_KEY);
    }
  } catch {
    // Ignore storage write error
  }
}

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage write error
  }
}

export class ApiError extends Error {
  status: number;
  payload: unknown;

  constructor(message: string, status: number, payload?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.payload = payload;
  }
}

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(fn: (() => void) | null): void {
  unauthorizedHandler = fn;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const baseUrl = getApiBaseUrl();
  const token = getAuthToken();
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers,
    });
  } catch {
    throw new ApiError(
      `Không thể kết nối tới Backend API (${baseUrl}). Hãy kiểm tra server Laravel đã bật chưa.`,
      0
    );
  }

  const text = await response.text();
  let json: Record<string, unknown> | null = null;
  if (text) {
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {
      json = null;
    }
  }

  if (!response.ok) {
    if (response.status === 401 && unauthorizedHandler && path !== "/auth/login") {
      unauthorizedHandler();
    }
    const errorsObj = json?.errors as Record<string, string[]> | undefined;
    const firstFieldError = errorsObj ? Object.values(errorsObj).flat()[0] : undefined;
    const message =
      firstFieldError ||
      (typeof json?.message === "string" ? json.message : `Lỗi HTTP ${response.status}`);
    throw new ApiError(message, response.status, json);
  }

  return (json ?? {}) as T;
}

export interface ApiUser {
  id: number;
  name: string;
  email: string;
  role: string;
}

export interface ApiWebsite {
  id: number;
  user_id: number;
  name: string;
  domain: string;
  base_url: string;
  description: string | null;
  seo_score: number | null;
  total_pages: number;
  indexed_pages: number;
  last_audit_at: string | null;
  status: string;
  created_at: string;
}

export interface ApiAuditJob {
  job_id: string;
  website_id: number;
  job_type: string;
  status: "queued" | "running" | "completed" | "failed";
  progress_pct: number;
  result_summary: Record<string, unknown> | null;
  error_log: string | null;
  started_at: string | null;
  finished_at: string | null;
}

export interface ApiPageSpeedOpportunity {
  id: string;
  title: string;
  description: string;
  savings_ms: number;
  savings_bytes: number;
  score: number | null;
}

export interface ApiPageSpeedReport {
  id: number;
  website_id: number;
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
  measured_at: string;
}

export interface ApiIndexCheck {
  id: number;
  website_id: number;
  checked_url: string;
  verdict: string;
  coverage_state: string | null;
  indexing_state: string | null;
  robots_txt_state: string | null;
  page_fetch_state: string | null;
  http_status: number | null;
  last_crawl_time: string | null;
  issue_detail: string | null;
  checked_date: string;
}

export interface ApiIndexSummary {
  total_urls: number;
  indexed: number;
  not_indexed: number;
  errors: number;
  unknown: number;
  daily_quota_remaining: number;
  daily_limit: number;
}

export interface ApiKeyword {
  id: number;
  website_id: number;
  keyword: string;
  country: string;
  language: string;
  device: "desktop" | "mobile";
  search_intent: string;
  search_volume: number;
  keyword_difficulty: number;
  cpc: number;
  target_url: string | null;
  current_position: number | null;
  previous_position: number | null;
  last_checked_at: string | null;
}

export interface ApiKeywordIdea {
  id?: number;
  seed_keyword?: string;
  suggested_keyword?: string;
  keyword?: string;
  country?: string;
  language?: string;
  search_volume: number | null;
  keyword_difficulty: number | null;
  cpc: number | null;
  competition: string | null;
  search_intent: string;
  source: string;
}

export interface ApiLighthouseSeoAudit {
  id: string;
  title: string;
  description: string;
  display_value: string | null;
  score: number | null;
  status: "pass" | "warning" | "fail" | "info";
}

export interface PublicSeoCheckResponse {
  url: string;
  target_keyword: string | null;
  strategy: "mobile" | "desktop";
  overall_score: number;
  rating: "Optimized" | "Needs Work" | "Not Optimized";
  lighthouse: ApiPageSpeedReport & {
    diagnostics?: {
      lighthouse_version?: string | null;
      fetch_time?: string | null;
      final_url?: string | null;
      seo_audits?: ApiLighthouseSeoAudit[];
    };
  };
  onpage: {
    url?: string;
    http_status?: number;
    seo_score?: number;
    criteria_checked?: number;
    title?: { text: string; length: number };
    meta_description?: { text: string; length: number };
    headings?: Record<string, string[]>;
    canonical?: string | null;
    lang?: string | null;
    has_viewport?: boolean;
    meta_robots?: string | null;
    images?: {
      total: number;
      missing_alt_count: number;
      alt_coverage_percent: number;
    };
    word_count?: number;
    keyword_density?: {
      target_keyword: string | null;
      target_count: number;
      target_density_percent: number;
    };
    issues?: Array<{
      code: string;
      severity: string;
      message: string;
      recommendation: string;
    }>;
  } | null;
  technical: {
    https?: boolean;
    robots_txt?: { exists: boolean; allows_target: boolean; status_code: number | null };
    sitemap_xml?: { exists: boolean; valid_xml: boolean; url_count: number; url?: string };
    noindex_pages?: string[];
  } | null;
  onpage_available: boolean;
  onpage_notice: string | null;
  checked_at: string;
}

export interface PublicSuggestResponse {
  seed: string;
  country: string;
  language: string;
  source: string;
  metrics_available: boolean;
  has_data: boolean;
  data: ApiKeywordIdea[];
}

export interface PublicSerpCheckResponse {
  provider: string;
  keyword: string;
  domain: string;
  country: string;
  language: string;
  position: number | null;
  in_top_100: boolean;
  matched_url: string | null;
  top_results: Array<{
    position: number;
    domain: string;
    title: string;
    url: string;
    snippet: string;
  }>;
  related_searches: string[];
  checked_at: string;
}

export interface PublicIndexCheckResponse {
  url: string;
  is_indexable: boolean;
  blocked_reason: string | null;
  signals: {
    http_status?: number | null;
    meta_robots?: string | null;
    x_robots_tag?: string | null;
    canonical?: string | null;
    https?: boolean;
    robots_txt?: { exists: boolean; allows_target: boolean } | null;
    sitemap_xml?: { exists: boolean; valid_xml: boolean; url_count: number } | null;
    source?: string;
    error?: string;
  };
  google_serp: {
    serp_checked: boolean;
    query?: string;
    indexed_on_google: boolean | null;
    results_count?: number;
    message?: string;
    matches: Array<{ title: string; url: string; snippet: string }>;
  };
  checked_at: string;
}

export interface CompetitorCompareResponse {
  strategy: "mobile" | "desktop";
  your_url: string;
  competitor_url: string;
  your_lighthouse: ApiPageSpeedReport;
  competitor_lighthouse: ApiPageSpeedReport;
  serp_comparison: {
    keyword: string;
    country?: string;
    your_position?: number | null;
    your_matched_url?: string | null;
    competitor_position?: number | null;
    competitor_matched_url?: string | null;
    top_results: Array<{
      position: number;
      domain: string;
      title: string;
      url: string;
      snippet: string;
    }>;
    related_searches?: string[];
    error?: string;
  } | null;
  checked_at: string;
}

export interface ApiGscAnalytics {
  connected: boolean;
  has_data: boolean;
  site_url?: string;
  error?: string;
  clicks_total?: number;
  impressions_total?: number;
  avg_ctr?: number;
  avg_position?: number | null;
  timeseries: Array<{
    date: string;
    clicks: number;
    impressions: number;
    ctr: number;
    position: number;
  }>;
  top_queries: Array<{
    query: string;
    clicks: number;
    impressions: number;
    ctr: number;
    position: number;
  }>;
}

export interface ApiCrawledPage {
  id: number;
  url: string;
  http_status: number | null;
  title: string | null;
  meta_description: string | null;
  h1: string | null;
  canonical_url: string | null;
  word_count: number;
  seo_score: number | null;
  issues_count: number;
  is_indexable: boolean;
  audit_data: Record<string, unknown> | null;
  crawled_at: string | null;
}

export interface ApiBrokenLink {
  id: number;
  source_url: string;
  target_url: string;
  http_status: number | null;
  link_type: string;
  issue_type: string;
  severity: "critical" | "warning" | "notice";
}

export const api = {
  health: () => request<{ status: string; service: string }>("/health"),

  auth: {
    register: (payload: {
      name: string;
      email: string;
      password: string;
      password_confirmation: string;
    }) =>
      request<{ token: string; user: ApiUser }>("/auth/register", {
        method: "POST",
        body: JSON.stringify(payload),
      }),

    login: (payload: { email: string; password: string }) =>
      request<{ token: string; user: ApiUser }>("/auth/login", {
        method: "POST",
        body: JSON.stringify(payload),
      }),

    me: () => request<{ user: ApiUser; gsc_connected: boolean }>("/auth/me"),

    logout: () =>
      request<{ message: string }>("/auth/logout", {
        method: "POST",
      }),
  },

  websites: {
    list: () => request<{ data: ApiWebsite[] }>("/websites"),
    create: (payload: { name: string; base_url: string; description?: string }) =>
      request<{ data: ApiWebsite }>("/websites", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    update: (
      id: number | string,
      payload: { name?: string; base_url?: string; description?: string; status?: string }
    ) =>
      request<{ data: ApiWebsite }>(`/websites/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    delete: (id: number | string) =>
      request<{ message: string }>(`/websites/${id}`, {
        method: "DELETE",
      }),
  },

  jobs: {
    get: (jobId: string) => request<ApiAuditJob>(`/jobs/${jobId}`),
  },

  pagespeed: {
    analyze: (
      websiteId: number | string,
      payload: { url?: string; strategy: "mobile" | "desktop"; force_refresh?: boolean }
    ) =>
      request<{ job_id: string; status: string }>(`/websites/${websiteId}/pagespeed`, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    get: (websiteId: number | string, strategy?: "mobile" | "desktop") =>
      request<{ latest: ApiPageSpeedReport | null; history: ApiPageSpeedReport[] }>(
        `/websites/${websiteId}/pagespeed${strategy ? `?strategy=${strategy}` : ""}`
      ),
  },

  contentAudit: {
    analyze: (
      websiteId: number | string,
      payload: {
        input_type: "url" | "html" | "text";
        target_url?: string;
        html_content?: string;
        raw_text?: string;
        target_keyword?: string;
      }
    ) =>
      request<{ job_id: string; status: string }>(`/websites/${websiteId}/content-audit`, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    list: (websiteId: number | string) =>
      request<{ latest: ApiCrawledPage | null; data: ApiCrawledPage[] }>(
        `/websites/${websiteId}/content-audit`
      ),
  },

  technicalAudit: {
    start: (
      websiteId: number | string,
      payload: { max_pages?: number; use_js_render?: boolean } = {}
    ) =>
      request<{ job_id: string; status: string }>(`/websites/${websiteId}/technical-audit`, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    get: (websiteId: number | string) =>
      request<{
        summary: {
          total_urls: number;
          issues_found: number;
          critical_issues: number;
          warnings: number;
          broken_links_count: number;
        };
        crawled_pages: ApiCrawledPage[];
        broken_links: ApiBrokenLink[];
      }>(`/websites/${websiteId}/technical-audit`),
  },

  gsc: {
    redirect: () => request<{ auth_url: string }>("/auth/gsc/redirect"),
  },

  indexChecks: {
    inspect: (
      websiteId: number | string,
      payload: { urls: string[]; site_url?: string }
    ) =>
      request<{ results: ApiIndexCheck[]; daily_quota_remaining: number }>(
        `/websites/${websiteId}/index-checks`,
        {
          method: "POST",
          body: JSON.stringify(payload),
        }
      ),
    list: (websiteId: number | string) =>
      request<{ summary: ApiIndexSummary; data: ApiIndexCheck[] }>(
        `/websites/${websiteId}/index-checks`
      ),
  },

  keywords: {
    list: (websiteId: number | string) =>
      request<{ data: ApiKeyword[] }>(`/websites/${websiteId}/keywords`),
    create: (
      websiteId: number | string,
      payload: {
        keyword: string;
        country?: string;
        language?: string;
        device?: "desktop" | "mobile";
        search_intent?: string;
        search_volume?: number;
        keyword_difficulty?: number;
        cpc?: number;
        target_url?: string;
        current_position?: number;
      }
    ) =>
      request<{ data: ApiKeyword }>(`/websites/${websiteId}/keywords`, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    delete: (keywordId: number | string) =>
      request<{ message: string }>(`/keywords/${keywordId}`, {
        method: "DELETE",
      }),
    rankings: (keywordId: number | string) =>
      request<{
        keyword: ApiKeyword;
        rankings: Array<{
          id: number;
          position: number | null;
          previous_position: number | null;
          ranking_url: string | null;
          checked_at: string;
        }>;
      }>(`/keywords/${keywordId}/rankings`),
    research: (
      websiteId: number | string,
      params: { seed: string; country?: string; language?: string; live?: boolean }
    ) => {
      const qs = new URLSearchParams({
        seed: params.seed,
        country: params.country || "VN",
        language: params.language || "vi",
      });
      if (params.live) {
        qs.set("live", "1");
      }
      return request<{
        seed: string;
        country: string;
        language: string;
        source?: string;
        metrics_available?: boolean;
        has_data: boolean;
        data: ApiKeywordIdea[];
      }>(`/websites/${websiteId}/keyword-research?${qs.toString()}`);
    },
    checkRank: (keywordId: number | string) =>
      request<{ data: ApiKeyword; serp: PublicSerpCheckResponse }>(
        `/keywords/${keywordId}/check-rank`,
        { method: "POST" }
      ),
  },

  publicTools: {
    capabilities: () =>
      request<{
        pagespeed_ready: boolean;
        google_suggest_ready: boolean;
        serp_rank_ready: boolean;
        python_engine_configured: boolean;
      }>("/public/capabilities"),

    seoCheck: (payload: {
      url: string;
      target_keyword?: string;
      strategy?: "mobile" | "desktop";
      force_refresh?: boolean;
    }) =>
      request<PublicSeoCheckResponse>("/public/seo-check", {
        method: "POST",
        body: JSON.stringify(payload),
      }),

    keywordSuggest: (payload: {
      seed: string;
      country?: string;
      language?: string;
      limit?: number;
    }) =>
      request<PublicSuggestResponse>("/public/keyword-suggest", {
        method: "POST",
        body: JSON.stringify(payload),
      }),

    serpCheck: (payload: {
      keyword: string;
      domain: string;
      country?: string;
      language?: string;
    }) =>
      request<PublicSerpCheckResponse>("/public/serp-check", {
        method: "POST",
        body: JSON.stringify(payload),
      }),

    indexCheck: (payload: { url: string }) =>
      request<PublicIndexCheckResponse>("/public/index-check", {
        method: "POST",
        body: JSON.stringify(payload),
      }),

    competitorCompare: (payload: {
      your_url: string;
      competitor_url: string;
      keyword?: string;
      country?: string;
      strategy?: "mobile" | "desktop";
    }) =>
      request<CompetitorCompareResponse>("/public/competitor-compare", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
  },

  overview: {
    get: (websiteId: number | string, range: string = "30d") =>
      request<{
        website: ApiWebsite;
        range: string;
        kpis: {
          seo_health_score: number | null;
          average_position: number | null;
          total_keywords: number;
          indexed_pages: number;
          total_crawled_urls: number;
          organic_clicks?: number | null;
          organic_impressions?: number | null;
        };
        issues_summary: { critical: number; warnings: number };
        latest_pagespeed: ApiPageSpeedReport | null;
        gsc_analytics?: ApiGscAnalytics | null;
        top_keywords: ApiKeyword[];
        recent_jobs: Array<{
          id: string;
          job_type: string;
          status: string;
          progress_pct: number;
          started_at: string | null;
          finished_at: string | null;
          created_at: string;
        }>;
      }>(`/websites/${websiteId}/overview?range=${encodeURIComponent(range)}`),
  },

  reports: {
    get: (websiteId: number | string, type: string = "overview") =>
      request<{
        report_type: string;
        generated_at: string;
        website: { id: number; name: string; domain: string };
        data: Record<string, unknown>;
      }>(`/websites/${websiteId}/reports?type=${encodeURIComponent(type)}`),
  },
};
