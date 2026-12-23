import React, { createContext, useContext, useEffect, useState } from "react";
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

interface DemoContextValue extends PersistedState {
  activeProject: SeoProject;
  toasts: ToastMessage[];
  addToast: (title: string, description?: string, variant?: ToastMessage["variant"]) => void;
  dismissToast: (id: string) => void;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
  setActiveProjectId: (id: string) => void;
  addProject: (data: { name: string; domain: string; description: string }) => SeoProject;
  updateProject: (id: string, data: { name: string; domain: string; description: string }) => void;
  deleteProject: (id: string) => void;
  addKeyword: (kw: TrackedKeyword) => void;
  deleteKeyword: (id: string) => void;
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

  const addToast = (
    title: string,
    description?: string,
    variant: ToastMessage["variant"] = "success"
  ) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, title, description, variant }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const activeProject =
    state.projects.find((p) => p.id === state.activeProjectId) || state.projects[0];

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

  const updateProject = (
    id: string,
    data: { name: string; domain: string; description: string }
  ) => {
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

  const deleteProject = (id: string) => {
    setState((prev) => {
      if (prev.projects.length <= 1) return prev;
      const remaining = prev.projects.filter((p) => p.id !== id);
      return {
        ...prev,
        projects: remaining,
        activeProjectId:
          prev.activeProjectId === id ? remaining[0].id : prev.activeProjectId,
      };
    });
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

  const deleteKeyword = (id: string) => {
    setState((prev) => {
      const target = prev.rankings.find((k) => k.id === id);
      return {
        ...prev,
        rankings: prev.rankings.filter((k) => k.id !== id),
        projects: target
          ? prev.projects.map((p) =>
              p.id === target.projectId
                ? { ...p, totalKeywords: Math.max(0, p.totalKeywords - 1) }
                : p
            )
          : prev.projects,
      };
    });
  };

  const addIndexRecords = (records: IndexedUrlRecord[]) => {
    setState((prev) => ({
      ...prev,
      indexRecords: [...records, ...prev.indexRecords],
    }));
  };

  const deleteIndexRecord = (id: string) => {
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
    setState((prev) => {
      const existing =
        prev.pagespeedMap[projectId] || INITIAL_PAGESPEED_DATA["proj-zkar"];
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
        activeProject,
        toasts,
        addToast,
        dismissToast,
        toggleTheme,
        setTheme,
        setActiveProjectId,
        addProject,
        updateProject,
        deleteProject,
        addKeyword,
        deleteKeyword,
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
