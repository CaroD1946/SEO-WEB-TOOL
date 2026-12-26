import type {
  ApiContentAuditResponse,
  ApiIndexCheckResponse,
  ApiKeyword,
  ApiKeywordRanking,
  ApiKeywordResearchResponse,
  ApiOverviewResponse,
  ApiPageSpeedResponse,
  ApiReportResponse,
  ApiReportType,
  ApiTechnicalAuditResponse,
  ApiWebsite,
  AuthResponse,
  JobStatusResponse,
  MeResponse,
  ValidationErrorMap,
  WebsitePayload,
} from "@/types/api";

const metaEnv = (
  import.meta as ImportMeta & { env?: Record<string, string | undefined> }
).env;

const API_BASE_URL = (
  metaEnv?.VITE_API_BASE_URL || "http://localhost:8000/api"
).replace(/\/+$/, "");

const AUTH_TOKEN_KEY = "seo_platform_auth_token";
const ACTIVE_WEBSITE_ID_KEY = "seo_platform_active_website_id";

export class ApiError extends Error {
  status: number;
  errors?: ValidationErrorMap;

  constructor(message: string, status: number, errors?: ValidationErrorMap) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
  }
}

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string): void {
  try {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
  } catch {
    // Ignore storage quota errors
  }
}

export function clearAuthToken(): void {
  try {
    localStorage.removeItem(AUTH_TOKEN_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function getActiveApiWebsiteId(): number | null {
  try {
    const raw = localStorage.getItem(ACTIVE_WEBSITE_ID_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function setActiveApiWebsiteId(id: number | null): void {
  try {
    if (id === null) {
      localStorage.removeItem(ACTIVE_WEBSITE_ID_KEY);
    } else {
      localStorage.setItem(ACTIVE_WEBSITE_ID_KEY, String(id));
    }
  } catch {
    // Ignore storage errors
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { auth?: boolean } = {}
): Promise<T> {
  const { auth = true, headers, ...rest } = options;
  const token = auth ? getAuthToken() : null;

  const mergedHeaders = new Headers(headers);
  mergedHeaders.set("Accept", "application/json");
  if (rest.body && !mergedHeaders.has("Content-Type")) {
    mergedHeaders.set("Content-Type", "application/json");
  }
  if (token) {
    mergedHeaders.set("Authorization", `Bearer ${token}`);
  }

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const response = await fetch(`${API_BASE_URL}${normalizedPath}`, {
    ...rest,
    headers: mergedHeaders,
  });

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const errObj = payload as
      | { message?: string; errors?: ValidationErrorMap }
      | null;
    if (response.status === 401 && auth) {
      clearAuthToken();
    }
    throw new ApiError(
      errObj?.message || `Yêu cầu thất bại (HTTP ${response.status})`,
      response.status,
      errObj?.errors
    );
  }

  return payload as T;
}

export const authApi = {
  async login(email: string, password: string): Promise<AuthResponse> {
    const data = await apiRequest<AuthResponse>("/auth/login", {
      method: "POST",
      auth: false,
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(data.token);
    return data;
  },

  async register(input: {
    name: string;
    email: string;
    password: string;
    password_confirmation: string;
  }): Promise<AuthResponse> {
    const data = await apiRequest<AuthResponse>("/auth/register", {
      method: "POST",
      auth: false,
      body: JSON.stringify(input),
    });
    setAuthToken(data.token);
    return data;
  },

  me(): Promise<MeResponse> {
    return apiRequest<MeResponse>("/auth/me", { method: "GET" });
  },

  async logout(): Promise<void> {
    try {
      await apiRequest<{ message: string }>("/auth/logout", { method: "POST" });
    } finally {
      clearAuthToken();
    }
  },
};

export const websitesApi = {
  async list(): Promise<ApiWebsite[]> {
    const res = await apiRequest<{ data: ApiWebsite[] }>("/websites", {
      method: "GET",
    });
    return res.data;
  },

  async get(id: number): Promise<ApiWebsite> {
    const res = await apiRequest<{ data: ApiWebsite }>(`/websites/${id}`, {
      method: "GET",
    });
    return res.data;
  },

  async create(payload: WebsitePayload): Promise<ApiWebsite> {
    const res = await apiRequest<{ data: ApiWebsite }>("/websites", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  async update(id: number, payload: Partial<WebsitePayload>): Promise<ApiWebsite> {
    const res = await apiRequest<{ data: ApiWebsite }>(`/websites/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  async remove(id: number): Promise<void> {
    await apiRequest<{ message: string }>(`/websites/${id}`, {
      method: "DELETE",
    });
  },
};

export const jobsApi = {
  get(jobId: string): Promise<JobStatusResponse> {
    return apiRequest<JobStatusResponse>(`/jobs/${jobId}`, {
      method: "GET",
    });
  },
};

export const pagespeedApi = {
  analyze(
    websiteId: number,
    payload: { url?: string; strategy: "mobile" | "desktop"; force_refresh?: boolean }
  ): Promise<{ job_id: string; status: string }> {
    return apiRequest<{ job_id: string; status: string }>(
      `/websites/${websiteId}/pagespeed`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  },

  get(
    websiteId: number,
    strategy: "mobile" | "desktop"
  ): Promise<ApiPageSpeedResponse> {
    return apiRequest<ApiPageSpeedResponse>(
      `/websites/${websiteId}/pagespeed?strategy=${strategy}`,
      { method: "GET" }
    );
  },
};

export const contentAuditApi = {
  analyze(
    websiteId: number,
    payload: {
      input_type: "url" | "html" | "text";
      target_url?: string;
      html_content?: string;
      raw_text?: string;
      target_keyword?: string;
    }
  ): Promise<{ job_id: string; status: string }> {
    return apiRequest<{ job_id: string; status: string }>(
      `/websites/${websiteId}/content-audit`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  },

  list(websiteId: number): Promise<ApiContentAuditResponse> {
    return apiRequest<ApiContentAuditResponse>(
      `/websites/${websiteId}/content-audit`,
      { method: "GET" }
    );
  },
};

export const overviewApi = {
  get(websiteId: number, range: string): Promise<ApiOverviewResponse> {
    return apiRequest<ApiOverviewResponse>(
      `/websites/${websiteId}/overview?range=${encodeURIComponent(range)}`,
      { method: "GET" }
    );
  },
};

export const technicalAuditApi = {
  start(
    websiteId: number,
    payload: { max_pages?: number; use_js_render?: boolean } = {}
  ): Promise<{ job_id: string; status: string }> {
    return apiRequest<{ job_id: string; status: string }>(
      `/websites/${websiteId}/technical-audit`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  },

  get(websiteId: number): Promise<ApiTechnicalAuditResponse> {
    return apiRequest<ApiTechnicalAuditResponse>(
      `/websites/${websiteId}/technical-audit`,
      { method: "GET" }
    );
  },
};

export const gscApi = {
  getRedirectUrl(): Promise<{ auth_url: string }> {
    return apiRequest<{ auth_url: string }>("/auth/gsc/redirect", {
      method: "GET",
    });
  },
};

export const indexCheckApi = {
  list(websiteId: number): Promise<ApiIndexCheckResponse> {
    return apiRequest<ApiIndexCheckResponse>(
      `/websites/${websiteId}/index-checks`,
      { method: "GET" }
    );
  },

  inspect(
    websiteId: number,
    payload: { urls: string[]; site_url?: string }
  ): Promise<unknown> {
    return apiRequest<unknown>(`/websites/${websiteId}/index-checks`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
};

export const keywordsApi = {
  async list(websiteId: number): Promise<ApiKeyword[]> {
    const res = await apiRequest<{ data: ApiKeyword[] }>(
      `/websites/${websiteId}/keywords`,
      { method: "GET" }
    );
    return res.data;
  },

  async create(
    websiteId: number,
    payload: {
      keyword: string;
      country?: string;
      language?: string;
      device?: "desktop" | "mobile";
      search_intent?: "informational" | "navigational" | "commercial" | "transactional";
      search_volume?: number;
      keyword_difficulty?: number;
      cpc?: number;
      target_url?: string;
      current_position?: number;
    }
  ): Promise<ApiKeyword> {
    const res = await apiRequest<{ data: ApiKeyword }>(
      `/websites/${websiteId}/keywords`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
    return res.data;
  },

  async remove(keywordId: number): Promise<void> {
    await apiRequest<{ message: string }>(`/keywords/${keywordId}`, {
      method: "DELETE",
    });
  },

  rankings(
    keywordId: number
  ): Promise<{ keyword: ApiKeyword; rankings: ApiKeywordRanking[] }> {
    return apiRequest<{ keyword: ApiKeyword; rankings: ApiKeywordRanking[] }>(
      `/keywords/${keywordId}/rankings`,
      { method: "GET" }
    );
  },

  research(
    websiteId: number,
    params: { seed: string; country?: string; language?: string }
  ): Promise<ApiKeywordResearchResponse> {
    const qs = new URLSearchParams({ seed: params.seed });
    if (params.country) qs.set("country", params.country);
    if (params.language) qs.set("language", params.language);
    return apiRequest<ApiKeywordResearchResponse>(
      `/websites/${websiteId}/keyword-research?${qs.toString()}`,
      { method: "GET" }
    );
  },
};

export const reportsApi = {
  get(websiteId: number, type: ApiReportType): Promise<ApiReportResponse> {
    return apiRequest<ApiReportResponse>(
      `/websites/${websiteId}/reports?type=${encodeURIComponent(type)}`,
      { method: "GET" }
    );
  },
};
