import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  DEFAULT_SETTINGS,
  INITIAL_ACTIVITIES,
  INITIAL_NOTIFICATIONS,
  INITIAL_OVERVIEW_ISSUES,
  INITIAL_PROJECTS,
} from "@/mock/projects";
import { INITIAL_RANKINGS } from "@/mock/rankings";
import { INITIAL_INDEX_RECORDS } from "@/mock/indexing";
import { INITIAL_PAGESPEED_DATA } from "@/mock/pagespeed";
import { INITIAL_TECHNICAL_ISSUES } from "@/mock/technical-audit";
import { INITIAL_COMPETITORS } from "@/mock/competitors";
import {
  api,
  getAuthToken,
  setApiBaseUrl,
  setAuthToken,
  setUnauthorizedHandler,
  type ApiGscAnalytics,
  type ApiUser,
} from "@/services/api";
import {
  buildLivePageSpeedProjectData,
  mapIndexCheck,
  mapJobToActivity,
  mapKeyword,
  mapPageSpeedReport,
  mapTechnicalIssues,
  mapWebsiteToProject,
} from "@/services/mappers";
import type {
  ActivityItem,
  CompetitorProfile,
  DemoSettings,
  IndexedUrlRecord,
  NotificationItem,
  OverviewIssue,
  PageSpeedProjectData,
  SeoProject,
  TechnicalIssueItem,
  ThemeMode,
  TrackedKeyword,
} from "@/types/seo";

const STORAGE_KEY = "seo_platform_demo_state_v1";

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: "success" | "info" | "warning" | "error";
}

interface PersistedState {
  theme: ThemeMode;
  projects: SeoProject[];
  activeProjectId: string;
  rankings: TrackedKeyword[];
  indexRecords: IndexedUrlRecord[];
  pagespeedMap: Record<string, PageSpeedProjectData>;
  technicalIssues: TechnicalIssueItem[];
  overviewIssues: OverviewIssue[];
  competitors: CompetitorProfile[];
  activities: ActivityItem[];
  notifications: NotificationItem[];
  settings: DemoSettings;
}

function getInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (parsed && Array.isArray(parsed.projects) && parsed.projects.length > 0) {
        return {
          theme: parsed.theme === "dark" ? "dark" : "light",
          projects: parsed.projects,
          activeProjectId: parsed.activeProjectId || parsed.projects[0].id,
          rankings: parsed.rankings || INITIAL_RANKINGS,
          indexRecords: parsed.indexRecords || INITIAL_INDEX_RECORDS,
          pagespeedMap: parsed.pagespeedMap || INITIAL_PAGESPEED_DATA,
          technicalIssues: parsed.technicalIssues || INITIAL_TECHNICAL_ISSUES,
          overviewIssues: parsed.overviewIssues || INITIAL_OVERVIEW_ISSUES,
          competitors: parsed.competitors || INITIAL_COMPETITORS,
          activities: parsed.activities || INITIAL_ACTIVITIES,
          notifications: parsed.notifications || INITIAL_NOTIFICATIONS,
          settings: parsed.settings || DEFAULT_SETTINGS,
        };
      }
    }
  } catch {
    // Fallback to clean mock state
  }

  return {
    theme: "light",
    projects: INITIAL_PROJECTS,
    activeProjectId: INITIAL_PROJECTS[0].id,
    rankings: INITIAL_RANKINGS,
    indexRecords: INITIAL_INDEX_RECORDS,
    pagespeedMap: INITIAL_PAGESPEED_DATA,
    technicalIssues: INITIAL_TECHNICAL_ISSUES,
    overviewIssues: INITIAL_OVERVIEW_ISSUES,
    competitors: INITIAL_COMPETITORS,
    activities: INITIAL_ACTIVITIES,
    notifications: INITIAL_NOTIFICATIONS,
    settings: DEFAULT_SETTINGS,
  };
}

const EMPTY_LIVE_PROJECT: SeoProject = {
  id: "0",
  name: "Public Live Tools",
  domain: "Public Mode (Chưa đăng nhập)",
  description: "Chạy kiểm tra trực tiếp không cần đăng nhập hoặc đăng nhập để lưu dự án vào PostgreSQL.",
  seoScore: 0,
  organicClicks: 0,
  organicImpressions: 0,
  avgPosition: 0,
  totalKeywords: 0,
  indexedPages: 0,
  totalPages: 0,
  crawledUrls: 0,
  lastAudit: "Chưa kiểm tra",
  status: "Healthy",
  isDemoData: false,
};

interface DemoContextValue extends PersistedState {
  activeProject: SeoProject;
  toasts: ToastMessage[];
  isLiveMode: boolean;
  authUser: ApiUser | null;
  gscConnected: boolean;
  gscAnalytics: ApiGscAnalytics | null;
  liveQuotaRemaining: number | null;
  liveLoading: boolean;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  loginLive: (payload: { email: string; password: string; apiBaseUrl?: string }) => Promise<void>;
  registerLive: (payload: {
    name: string;
    email: string;
    password: string;
    password_confirmation: string;
    apiBaseUrl?: string;
  }) => Promise<void>;
  logoutLive: () => Promise<void>;
  refreshLiveProjectData: (projectId?: string) => Promise<void>;
  addToast: (title: string, description?: string, variant?: ToastMessage["variant"]) => void;
  dismissToast: (id: string) => void;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
  setActiveProjectId: (id: string) => void;
  addProject: (data: { name: string; domain: string; description: string }) => SeoProject;
  addProjectAsync: (data: { name: string; domain: string; description: string }) => Promise<SeoProject>;
  updateProject: (id: string, data: { name: string; domain: string; description: string }) => void;
  updateProjectAsync: (id: string, data: { name: string; domain: string; description: string }) => Promise<void>;
  deleteProject: (id: string) => void;
  deleteProjectAsync: (id: string) => Promise<void>;
  addKeyword: (kw: TrackedKeyword) => void;
  addKeywordAsync: (payload: {
    keyword: string;
    country: string;
    device: "Desktop" | "Mobile";
    searchIntent?: string;
    searchVolume?: number;
    difficulty?: number;
    currentPosition?: number;
  }) => Promise<TrackedKeyword>;
  deleteKeyword: (id: string) => void;
  deleteKeywordAsync: (id: string) => Promise<void>;
  addIndexRecords: (records: IndexedUrlRecord[]) => void;
  deleteIndexRecord: (id: string) => void;
  updatePageSpeedDevice: (
    projectId: string,
    device: "mobile" | "desktop",
    updater: (prev: PageSpeedProjectData["mobile"]) => PageSpeedProjectData["mobile"]
  ) => void;
  addTechnicalIssues: (items: TechnicalIssueItem[]) => void;
  addCompetitor: (comp: CompetitorProfile) => void;
  deleteCompetitor: (id: string) => void;
  markAllNotificationsRead: () => void;
  updateSettings: (updater: (prev: DemoSettings) => DemoSettings) => void;
  resetDemoData: () => void;
}

const DemoContext = createContext<DemoContextValue | null>(null);

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedState>(() => getInitialState());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [authUser, setAuthUser] = useState<ApiUser | null>(null);
  const [gscConnected, setGscConnected] = useState(false);
  const [gscAnalytics, setGscAnalytics] = useState<ApiGscAnalytics | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveProjects, setLiveProjects] = useState<SeoProject[]>([]);
  const [liveActiveId, setLiveActiveId] = useState<string>("");
  const [liveRankings, setLiveRankings] = useState<TrackedKeyword[]>([]);
  const [liveIndexRecords, setLiveIndexRecords] = useState<IndexedUrlRecord[]>([]);
  const [liveQuotaRemaining, setLiveQuotaRemaining] = useState<number | null>(null);
  const [livePagespeedMap, setLivePagespeedMap] = useState<Record<string, PageSpeedProjectData>>({});
  const [liveTechnicalIssues, setLiveTechnicalIssues] = useState<TechnicalIssueItem[]>([]);
  const [liveOverviewIssues, setLiveOverviewIssues] = useState<OverviewIssue[]>([]);
  const [liveActivities, setLiveActivities] = useState<ActivityItem[]>([]);

  const isLiveMode = authUser !== null;

  const addToast = useCallback(
    (title: string, description?: string, variant: ToastMessage["variant"] = "success") => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, title, description, variant }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setAuthToken(null);
      setAuthUser(null);
      setGscConnected(false);
      addToast("Phiên đăng nhập hết hạn", "Vui lòng đăng nhập lại để đồng bộ dữ liệu dự án.", "warning");
    });
    return () => setUnauthorizedHandler(null);
  }, [addToast]);

  const loadSiteDetails = useCallback(async (siteId: string, baseUrl: string) => {
    if (!siteId || siteId === "0") return;
    setLiveLoading(true);
    try {
      const [overviewRes, kwRes, idxRes, mobRes, deskRes, techRes] = await Promise.all([
        api.overview.get(siteId, "30d"),
        api.keywords.list(siteId),
        api.indexChecks.list(siteId),
        api.pagespeed.get(siteId, "mobile"),
        api.pagespeed.get(siteId, "desktop"),
        api.technicalAudit.get(siteId),
      ]);

      const mappedKeywords = kwRes.data.map((k) => mapKeyword(k));
      setLiveRankings(mappedKeywords);

      const mappedIndexes = idxRes.data.map(mapIndexCheck);
      setLiveIndexRecords(mappedIndexes);
      setLiveQuotaRemaining(idxRes.summary.daily_quota_remaining);

      const mobList = mobRes.history?.length ? mobRes.history : mobRes.latest ? [mobRes.latest] : [];
      const deskList = deskRes.history?.length ? deskRes.history : deskRes.latest ? [deskRes.latest] : [];
      const psData = buildLivePageSpeedProjectData(siteId, baseUrl, mobList, deskList);
      setLivePagespeedMap((prev) => ({ ...prev, [siteId]: psData }));

      const { technical, overview } = mapTechnicalIssues(
        siteId,
        techRes.crawled_pages,
        techRes.broken_links
      );
      setLiveTechnicalIssues(technical);
      setLiveOverviewIssues(overview);

      setLiveActivities((overviewRes.recent_jobs || []).map((j) => mapJobToActivity(siteId, j)));
      setGscAnalytics(overviewRes.gsc_analytics ?? null);

      setLiveProjects((prev) =>
        prev.map((p) =>
          p.id === siteId
            ? mapWebsiteToProject(overviewRes.website, {
                totalKeywords: overviewRes.kpis.total_keywords,
                avgPosition: overviewRes.kpis.average_position,
                indexedPages: overviewRes.kpis.indexed_pages,
                crawledUrls: overviewRes.kpis.total_crawled_urls,
                organicClicks: overviewRes.kpis.organic_clicks ?? 0,
                organicImpressions: overviewRes.kpis.organic_impressions ?? 0,
              })
            : p
        )
      );
    } catch (err) {
      addToast(
        "Lỗi tải dữ liệu Live API",
        err instanceof Error ? err.message : "Không thể tải chi tiết dự án.",
        "error"
      );
    } finally {
      setLiveLoading(false);
    }
  }, [addToast]);

  const bootstrapLiveSession = useCallback(async () => {
    const token = getAuthToken();
    if (!token) return;
    try {
      const meRes = await api.auth.me();
      setAuthUser(meRes.user);
      setGscConnected(meRes.gsc_connected);

      const websitesRes = await api.websites.list();
      const mapped = websitesRes.data.map((w) => mapWebsiteToProject(w));
      setLiveProjects(mapped);
      if (websitesRes.data.length > 0) {
        const first = websitesRes.data[0];
        const firstId = String(first.id);
        setLiveActiveId(firstId);
        await loadSiteDetails(firstId, first.base_url);
      } else {
        setLiveActiveId("");
      }
    } catch {
      setAuthToken(null);
      setAuthUser(null);
    }
  }, [loadSiteDetails]);

  useEffect(() => {
    void bootstrapLiveSession();
  }, [bootstrapLiveSession]);

  const refreshLiveProjectData = useCallback(
    async (projectId?: string) => {
      if (!isLiveMode) return;
      const websitesRes = await api.websites.list();
      const mapped = websitesRes.data.map((w) => mapWebsiteToProject(w));
      setLiveProjects(mapped);
      const targetId = projectId || liveActiveId || (websitesRes.data[0] ? String(websitesRes.data[0].id) : "");
      const site = websitesRes.data.find((w) => String(w.id) === targetId);
      if (site) {
        setLiveActiveId(String(site.id));
        await loadSiteDetails(String(site.id), site.base_url);
      }
    },
    [isLiveMode, liveActiveId, loadSiteDetails]
  );

  const loginLive = async (payload: { email: string; password: string; apiBaseUrl?: string }) => {
    if (payload.apiBaseUrl) setApiBaseUrl(payload.apiBaseUrl);
    const res = await api.auth.login({ email: payload.email, password: payload.password });
    setAuthToken(res.token);
    await bootstrapLiveSession();
    addToast("Đã kết nối Live API", `Đăng nhập thành công (${res.user.email}).`);
  };

  const registerLive = async (payload: {
    name: string;
    email: string;
    password: string;
    password_confirmation: string;
    apiBaseUrl?: string;
  }) => {
    if (payload.apiBaseUrl) setApiBaseUrl(payload.apiBaseUrl);
    const res = await api.auth.register({
      name: payload.name,
      email: payload.email,
      password: payload.password,
      password_confirmation: payload.password_confirmation,
    });
    setAuthToken(res.token);
    await bootstrapLiveSession();
    addToast("Đăng ký & kết nối thành công", `Chào mừng ${res.user.name}.`);
  };

  const logoutLive = async () => {
    try {
      await api.auth.logout();
    } catch {
      // Ignore network errors on logout
    }
    setAuthToken(null);
    setAuthUser(null);
    setGscConnected(false);
    setGscAnalytics(null);
    setLiveProjects([]);
    setLiveActiveId("");
    addToast("Đã đăng xuất", "Đang ở chế độ Public Live Tools.", "info");
  };

  useEffect(() => {
    const root = document.documentElement;
    if (state.theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [state.theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const currentProjects = isLiveMode
    ? liveProjects.length > 0
      ? liveProjects
      : [EMPTY_LIVE_PROJECT]
    : [EMPTY_LIVE_PROJECT];
  const activeProject = isLiveMode
    ? currentProjects.find((p) => p.id === liveActiveId) || currentProjects[0]
    : EMPTY_LIVE_PROJECT;

  const toggleTheme = () => {
    setState((prev) => ({
      ...prev,
      theme: prev.theme === "light" ? "dark" : "light",
    }));
  };

  const setTheme = (theme: ThemeMode) => {
    setState((prev) => ({ ...prev, theme }));
  };

  const setActiveProjectId = (id: string) => {
    if (isLiveMode) {
      setLiveActiveId(id);
      const found = liveProjects.find((p) => p.id === id);
      if (found && found.id !== "0") {
        void loadSiteDetails(found.id, `https://${found.domain}`);
      }
      return;
    }
    setState((prev) => ({ ...prev, activeProjectId: id }));
  };

  const addProject = (data: { name: string; domain: string; description: string }) => {
    const cleanDomain = data.domain
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/\/.*$/, "");
    const newProj: SeoProject = {
      id: `proj-${Date.now()}`,
      name: data.name.trim(),
      domain: cleanDomain,
      description: data.description.trim() || "Website mẫu mới được thêm trong phiên Demo.",
      seoScore: 79,
      organicClicks: 4850,
      organicImpressions: 76400,
      avgPosition: 14.2,
      totalKeywords: 0,
      indexedPages: 84,
      totalPages: 100,
      crawledUrls: 100,
      lastAudit: "Vừa tạo (Mock Data)",
      status: "Needs Attention",
      isDemoData: true,
    };

    setState((prev) => ({
      ...prev,
      projects: [newProj, ...prev.projects],
      activeProjectId: newProj.id,
      pagespeedMap: {
        ...prev.pagespeedMap,
        [newProj.id]: {
          ...INITIAL_PAGESPEED_DATA["proj-zkar"],
          projectId: newProj.id,
          sampleUrl: `https://${cleanDomain}/`,
        },
      },
      activities: [
        {
          id: `act-${Date.now()}`,
          projectId: newProj.id,
          type: "Website Audit Completed",
          message: `Đã thêm dự án mẫu ${cleanDomain} vào phiên Demo.`,
          timestamp: "Vừa xong (Demo)",
          status: "info",
        },
        ...prev.activities,
      ],
    }));
    return newProj;
  };

  const addProjectAsync = async (data: { name: string; domain: string; description: string }) => {
    if (!isLiveMode) return addProject(data);
    const raw = data.domain.trim();
    const baseUrl = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    const res = await api.websites.create({
      name: data.name.trim(),
      base_url: baseUrl,
      description: data.description.trim() || undefined,
    });
    const mapped = mapWebsiteToProject(res.data);
    setLiveProjects((prev) => [mapped, ...prev.filter((p) => p.id !== "0")]);
    setLiveActiveId(mapped.id);
    await loadSiteDetails(mapped.id, res.data.base_url);
    return mapped;
  };

  const updateProject = (id: string, data: { name: string; domain: string; description: string }) => {
    const cleanDomain = data.domain
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/\/.*$/, "");
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === id
          ? {
              ...p,
              name: data.name.trim(),
              domain: cleanDomain,
              description: data.description.trim(),
            }
          : p
      ),
    }));
  };

  const updateProjectAsync = async (
    id: string,
    data: { name: string; domain: string; description: string }
  ) => {
    if (!isLiveMode) {
      updateProject(id, data);
      return;
    }
    const raw = data.domain.trim();
    const baseUrl = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    const res = await api.websites.update(id, {
      name: data.name.trim(),
      base_url: baseUrl,
      description: data.description.trim() || undefined,
    });
    const mapped = mapWebsiteToProject(res.data);
    setLiveProjects((prev) => prev.map((p) => (p.id === id ? mapped : p)));
  };

  const deleteProject = (id: string) => {
    setState((prev) => {
      if (prev.projects.length <= 1) return prev;
      const remaining = prev.projects.filter((p) => p.id !== id);
      return {
        ...prev,
        projects: remaining,
        activeProjectId: prev.activeProjectId === id ? remaining[0].id : prev.activeProjectId,
      };
    });
  };

  const deleteProjectAsync = async (id: string) => {
    if (!isLiveMode) {
      deleteProject(id);
      return;
    }
    await api.websites.delete(id);
    await refreshLiveProjectData();
  };

  const addKeyword = (kw: TrackedKeyword) => {
    setState((prev) => ({
      ...prev,
      rankings: [kw, ...prev.rankings],
      projects: prev.projects.map((p) =>
        p.id === kw.projectId ? { ...p, totalKeywords: p.totalKeywords + 1 } : p
      ),
      activities: [
        {
          id: `act-${Date.now()}`,
          projectId: kw.projectId,
          type: "Keyword Position Changed",
          message: `Đã thêm từ khóa "${kw.keyword}" (Vị trí giả lập #${kw.position}).`,
          timestamp: "Vừa xong (Demo)",
          status: "info",
        },
        ...prev.activities,
      ],
    }));
  };

  const addKeywordAsync = async (payload: {
    keyword: string;
    country: string;
    device: "Desktop" | "Mobile";
    searchIntent?: string;
    searchVolume?: number;
    difficulty?: number;
    currentPosition?: number;
  }): Promise<TrackedKeyword> => {
    const res = await api.keywords.create(activeProject.id, {
      keyword: payload.keyword,
      country: payload.country,
      device: payload.device === "Mobile" ? "mobile" : "desktop",
      search_intent: (payload.searchIntent || "informational").toLowerCase(),
      search_volume: payload.searchVolume ?? 0,
      keyword_difficulty: payload.difficulty ?? 0,
      current_position: payload.currentPosition ?? 15,
    });
    const mapped = mapKeyword(res.data);
    setLiveRankings((prev) => [mapped, ...prev]);
    return mapped;
  };

  const deleteKeyword = (id: string) => {
    setState((prev) => {
      const target = prev.rankings.find((k) => k.id === id);
      return {
        ...prev,
        rankings: prev.rankings.filter((k) => k.id !== id),
        projects: target
          ? prev.projects.map((p) =>
              p.id === target.projectId ? { ...p, totalKeywords: Math.max(0, p.totalKeywords - 1) } : p
            )
          : prev.projects,
      };
    });
  };

  const deleteKeywordAsync = async (id: string) => {
    if (!isLiveMode) {
      deleteKeyword(id);
      return;
    }
    await api.keywords.delete(id);
    setLiveRankings((prev) => prev.filter((k) => k.id !== id));
  };

  const addIndexRecords = (records: IndexedUrlRecord[]) => {
    if (isLiveMode) {
      setLiveIndexRecords((prev) => [...records, ...prev]);
      return;
    }
    setState((prev) => ({
      ...prev,
      indexRecords: [...records, ...prev.indexRecords],
    }));
  };

  const deleteIndexRecord = (id: string) => {
    if (isLiveMode) {
      setLiveIndexRecords((prev) => prev.filter((r) => r.id !== id));
      return;
    }
    setState((prev) => ({
      ...prev,
      indexRecords: prev.indexRecords.filter((r) => r.id !== id),
    }));
  };

  const updatePageSpeedDevice = (
    projectId: string,
    device: "mobile" | "desktop",
    updater: (prev: PageSpeedProjectData["mobile"]) => PageSpeedProjectData["mobile"]
  ) => {
    if (isLiveMode) {
      setLivePagespeedMap((prev) => {
        const existing = prev[projectId] || {
          projectId,
          sampleUrl: `https://${activeProject.domain}/`,
          mobile: mapPageSpeedReport({
            id: 0,
            website_id: Number(projectId),
            target_url: `https://${activeProject.domain}/`,
            strategy: "mobile",
            performance_score: 0,
            accessibility_score: 0,
            best_practices_score: 0,
            seo_score: 0,
            lcp_ms: null,
            inp_ms: null,
            cls: null,
            fcp_ms: null,
            ttfb_ms: null,
            opportunities: [],
            measured_at: new Date().toISOString(),
          }),
          desktop: mapPageSpeedReport({
            id: 0,
            website_id: Number(projectId),
            target_url: `https://${activeProject.domain}/`,
            strategy: "desktop",
            performance_score: 0,
            accessibility_score: 0,
            best_practices_score: 0,
            seo_score: 0,
            lcp_ms: null,
            inp_ms: null,
            cls: null,
            fcp_ms: null,
            ttfb_ms: null,
            opportunities: [],
            measured_at: new Date().toISOString(),
          }),
        };
        return {
          ...prev,
          [projectId]: {
            ...existing,
            [device]: updater(existing[device]),
          },
        };
      });
      return;
    }
    setState((prev) => {
      const existing = prev.pagespeedMap[projectId] || INITIAL_PAGESPEED_DATA["proj-zkar"];
      return {
        ...prev,
        pagespeedMap: {
          ...prev.pagespeedMap,
          [projectId]: {
            ...existing,
            [device]: updater(existing[device]),
          },
        },
      };
    });
  };

  const addTechnicalIssues = (items: TechnicalIssueItem[]) => {
    setState((prev) => ({
      ...prev,
      technicalIssues: [...items, ...prev.technicalIssues],
    }));
  };

  const addCompetitor = (comp: CompetitorProfile) => {
    setState((prev) => ({
      ...prev,
      competitors: [comp, ...prev.competitors],
    }));
  };

  const deleteCompetitor = (id: string) => {
    setState((prev) => ({
      ...prev,
      competitors: prev.competitors.filter((c) => c.id !== id),
    }));
  };

  const markAllNotificationsRead = () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  };

  const updateSettings = (updater: (prev: DemoSettings) => DemoSettings) => {
    setState((prev) => ({
      ...prev,
      settings: updater(prev.settings),
    }));
  };

  const resetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState((prev) => ({
      theme: prev.theme,
      projects: INITIAL_PROJECTS,
      activeProjectId: INITIAL_PROJECTS[0].id,
      rankings: INITIAL_RANKINGS,
      indexRecords: INITIAL_INDEX_RECORDS,
      pagespeedMap: INITIAL_PAGESPEED_DATA,
      technicalIssues: INITIAL_TECHNICAL_ISSUES,
      overviewIssues: INITIAL_OVERVIEW_ISSUES,
      competitors: INITIAL_COMPETITORS,
      activities: INITIAL_ACTIVITIES,
      notifications: INITIAL_NOTIFICATIONS,
      settings: DEFAULT_SETTINGS,
    }));
    addToast("Đã khôi phục dữ liệu Demo", "Toàn bộ bảng và chỉ số đã trở về trạng thái ban đầu.", "info");
  };

  return (
    <DemoContext.Provider
      value={{
        ...state,
        projects: currentProjects,
        activeProjectId: activeProject.id,
        activeProject,
        rankings: isLiveMode ? liveRankings : [],
        indexRecords: isLiveMode ? liveIndexRecords : [],
        pagespeedMap: isLiveMode ? livePagespeedMap : {},
        technicalIssues: isLiveMode ? liveTechnicalIssues : [],
        overviewIssues: isLiveMode ? liveOverviewIssues : [],
        activities: isLiveMode ? liveActivities : [],
        competitors: [],
        toasts,
        isLiveMode,
        authUser,
        gscConnected,
        gscAnalytics,
        liveQuotaRemaining,
        liveLoading,
        authModalOpen,
        setAuthModalOpen,
        loginLive,
        registerLive,
        logoutLive,
        refreshLiveProjectData,
        addToast,
        dismissToast,
        toggleTheme,
        setTheme,
        setActiveProjectId,
        addProject,
        addProjectAsync,
        updateProject,
        updateProjectAsync,
        deleteProject,
        deleteProjectAsync,
        addKeyword,
        addKeywordAsync,
        deleteKeyword,
        deleteKeywordAsync,
        addIndexRecords,
        deleteIndexRecord,
        updatePageSpeedDevice,
        addTechnicalIssues,
        addCompetitor,
        deleteCompetitor,
        markAllNotificationsRead,
        updateSettings,
        resetDemoData,
      }}
    >
      {children}
    </DemoContext.Provider>
  );
}

export function useDemo() {
  const ctx = useContext(DemoContext);
  if (!ctx) throw new Error("useDemo must be used inside DemoProvider");
  return ctx;
}
