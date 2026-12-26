import React, { useEffect, useMemo, useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  FolderKanban,
  TrendingUp,
  DatabaseZap,
  Gauge,
  SearchCheck,
  FileSearch2,
  Wrench,
  Swords,
  FileBarChart2,
  Settings,
  ChevronLeft,
  ChevronRight,
  Bell,
  Sun,
  Moon,
  Search,
  ChevronDown,
  FlaskConical,
  Menu,
  X,
  RotateCcw,
  User,
  Globe,
  Check,
  Radio,
  LogIn,
  LogOut,
} from "lucide-react";
import { useDemo } from "@/context/DemoContext";
import { ToastContainer } from "@/components/ui/ToastContainer";
import { AuthModal } from "@/components/auth/AuthModal";
import { cn } from "@/utils/cn";

export const NAV_GROUPS = [
  {
    label: "Giám sát & Quản lý",
    items: [
      { path: "/", label: "Overview", icon: LayoutDashboard },
      { path: "/projects", label: "My Projects", icon: FolderKanban },
      { path: "/rank-tracker", label: "Rank Tracker", icon: TrendingUp },
      { path: "/index-checker", label: "Index Checker", icon: DatabaseZap },
    ],
  },
  {
    label: "Phân tích & Tối ưu",
    items: [
      { path: "/pagespeed", label: "PageSpeed Analyzer", icon: Gauge },
      { path: "/keyword-research", label: "Keyword Research", icon: SearchCheck },
      { path: "/content-audit", label: "Content Audit", icon: FileSearch2 },
      { path: "/technical-audit", label: "Technical SEO Audit", icon: Wrench },
    ],
  },
  {
    label: "Báo cáo & Hệ thống",
    items: [
      { path: "/competitors", label: "Competitor Analysis", icon: Swords },
      { path: "/reports", label: "SEO Reports", icon: FileBarChart2 },
      { path: "/settings", label: "Settings", icon: Settings },
    ],
  },
] as const;

export const NAV_ITEMS = NAV_GROUPS.flatMap((g) => [...g.items]);

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const {
    theme,
    toggleTheme,
    projects,
    activeProject,
    setActiveProjectId,
    rankings,
    notifications,
    markAllNotificationsRead,
    settings,
    resetDemoData,
    addToast,
    isLiveMode,
    authUser,
    setAuthModalOpen,
    logoutLive,
  } = useDemo();

  const [collapsed, setCollapsed] = useState(settings.sidebarCompactDefault);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [projectMenuOpen, setProjectMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();

  const projRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (projRef.current && !projRef.current.contains(target)) setProjectMenuOpen(false);
      if (notifRef.current && !notifRef.current.contains(target)) setNotifOpen(false);
      if (userRef.current && !userRef.current.contains(target)) setUserMenuOpen(false);
      if (searchRef.current && !searchRef.current.contains(target)) setSearchFocused(false);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const currentNav = NAV_ITEMS.find((n) => n.path === location.pathname) || NAV_ITEMS[0];
  const unreadCount = notifications.filter((n) => !n.read).length;

  const searchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return { pages: [], keywords: [] };
    const matchedPages = NAV_ITEMS.filter((n) =>
      n.label.toLowerCase().includes(q)
    ).slice(0, 4);
    const matchedKeywords = rankings
      .filter(
        (k) =>
          k.projectId === activeProject.id &&
          k.keyword.toLowerCase().includes(q)
      )
      .slice(0, 4);
    return { pages: matchedPages, keywords: matchedKeywords };
  }, [globalSearch, rankings, activeProject.id]);

  return (
    <div className="flex min-h-screen bg-[#F7F8FC] text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Mobile Sidebar Backdrop */}
      {mobileOpen && (
        <div
          className="no-print fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Flat Enterprise Sidebar */}
      <aside
        className={cn(
          "no-print fixed inset-y-0 left-0 z-50 flex flex-col border-r border-slate-800 bg-[#0F172A] text-slate-300 transition-all duration-150 lg:static",
          collapsed ? "w-[68px]" : "w-60",
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        {/* Brand */}
        <div className="flex h-14 items-center justify-between border-b border-slate-800/90 px-3.5">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-indigo-600 text-white">
              <TrendingUp className="h-4 w-4" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold tracking-tight text-white">
                  SEO Intelligence
                </p>
                <p className="truncate text-[10px] font-medium text-slate-400">
                  {isLiveMode ? "Workspace Live API" : "Workspace Demo"}
                </p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            aria-label="Đóng menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Grouped Flat Navigation */}
        <nav className="flex-1 divide-y divide-slate-800/80 overflow-y-auto py-2" aria-label="Menu chính">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="py-2">
              {!collapsed && (
                <p className="px-4 pb-1.5 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                  {group.label}
                </p>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      end={item.path === "/"}
                      title={collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        cn(
                          "group relative flex items-center gap-3 border-l-2 py-2 pr-3 pl-3.5 text-[13px] font-medium transition-colors",
                          isActive
                            ? "border-indigo-500 bg-indigo-500/12 text-white"
                            : "border-transparent text-slate-400 hover:bg-slate-800/50 hover:text-slate-100",
                          collapsed && "justify-center px-2"
                        )
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                      {collapsed && (
                        <span className="pointer-events-none absolute left-full z-50 ml-2 hidden rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-medium whitespace-nowrap text-white shadow-md group-hover:block">
                          {item.label}
                        </span>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Collapse Toggle */}
        <div className="hidden border-t border-slate-800 p-2 lg:block">
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="flex w-full items-center justify-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
            title={collapsed ? "Mở rộng Sidebar" : "Thu gọn Sidebar"}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <>
                <ChevronLeft className="h-4 w-4" />
                <span>Thu gọn</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Flat Thin Header */}
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900 lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
              aria-label="Mở menu điều hướng"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="hidden items-center gap-1.5 text-xs sm:flex">
              <span className="text-slate-400 dark:text-slate-500">Platform</span>
              <span className="text-slate-300 dark:text-slate-700">/</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {currentNav.label}
              </span>
            </div>

            <span className="hidden h-4 w-px bg-slate-200 sm:inline-block dark:bg-slate-800" />

            {/* Flat Project Selector */}
            <div className="relative" ref={projRef}>
              <button
                type="button"
                onClick={() => setProjectMenuOpen((o) => !o)}
                className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50/70 px-2.5 py-1 text-xs font-medium text-slate-800 transition-colors hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:border-slate-600"
              >
                <Globe className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                <span className="max-w-[130px] truncate sm:max-w-[180px]">
                  {activeProject.domain}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {projectMenuOpen && (
                <div className="absolute left-0 z-50 mt-1.5 w-72 overflow-hidden rounded-md border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900">
                  <div className="border-b border-slate-100 px-3 py-2 text-[10px] font-semibold tracking-wider text-slate-400 uppercase dark:border-slate-800">
                    {isLiveMode ? `Website PostgreSQL (${projects.length})` : `Website mẫu (${projects.length})`}
                  </div>
                  <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                    {projects.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setActiveProjectId(p.id);
                          setProjectMenuOpen(false);
                          addToast(
                            "Đã chuyển dự án",
                            isLiveMode ? `Đang tải dữ liệu thật cho ${p.domain}` : `Đang xem dữ liệu mẫu cho ${p.domain}`,
                            "info"
                          );
                        }}
                        className={cn(
                          "flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors",
                          p.id === activeProject.id
                            ? "bg-indigo-50/70 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300"
                            : "text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/60"
                        )}
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{p.domain}</p>
                          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {p.name} • SEO {p.seoScore}/100
                          </p>
                        </div>
                        {p.id === activeProject.id && (
                          <Check className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
                        )}
                      </button>
                    ))}
                  </div>
                  <div className="border-t border-slate-100 p-1.5 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        setProjectMenuOpen(false);
                        navigate("/projects");
                      }}
                      className="w-full rounded px-2.5 py-1.5 text-center text-xs font-medium text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/40"
                    >
                      Quản lý tất cả Website →
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Mode Badge */}
            {isLiveMode ? (
              <button
                type="button"
                onClick={() => void logoutLive()}
                className="hidden shrink-0 items-center gap-1.5 rounded border border-emerald-200 bg-emerald-50/80 px-2.5 py-1 text-[11px] font-semibold tracking-wide whitespace-nowrap text-emerald-700 hover:bg-emerald-100 lg:inline-flex dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                title="Đang kết nối Backend Laravel thật. Nhấn để ngắt kết nối."
              >
                <Radio className="h-3 w-3 shrink-0" />
                <span>LIVE API – CONNECTED</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="hidden shrink-0 items-center gap-1.5 rounded border border-indigo-200 bg-indigo-50/70 px-2.5 py-1 text-[11px] font-semibold tracking-wide whitespace-nowrap text-indigo-700 hover:bg-indigo-100 lg:inline-flex dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
                title="Đang chạy Mock Data. Nhấn để đăng nhập kết nối Laravel Backend."
              >
                <FlaskConical className="h-3 w-3 shrink-0" />
                <span>DEMO MODE – MOCK DATA</span>
              </button>
            )}

            {/* Global Search */}
            <div className="relative hidden xl:block" ref={searchRef}>
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={globalSearch}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setGlobalSearch(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder="Tìm trang, từ khóa..."
                className="w-52 rounded-md border border-slate-200 bg-slate-50/70 py-1 pr-2.5 pl-8 text-xs text-slate-800 outline-none transition-all focus:w-64 focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
              />
              {searchFocused && globalSearch.trim().length > 0 && (
                <div className="absolute right-0 z-50 mt-1.5 w-72 rounded-md border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                  {searchResults.pages.length === 0 && searchResults.keywords.length === 0 ? (
                    <p className="px-2 py-3 text-center text-xs text-slate-500">
                      Không tìm thấy kết quả phù hợp.
                    </p>
                  ) : (
                    <>
                      {searchResults.pages.length > 0 && (
                        <div className="mb-1">
                          <p className="px-2 py-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                            Chức năng
                          </p>
                          {searchResults.pages.map((p) => (
                            <button
                              key={p.path}
                              type="button"
                              onClick={() => {
                                navigate(p.path);
                                setGlobalSearch("");
                                setSearchFocused(false);
                              }}
                              className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                            >
                              <p.icon className="h-3.5 w-3.5 text-indigo-500" />
                              {p.label}
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.keywords.length > 0 && (
                        <div>
                          <p className="px-2 py-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                            Từ khóa ({activeProject.domain})
                          </p>
                          {searchResults.keywords.map((k) => (
                            <button
                              key={k.id}
                              type="button"
                              onClick={() => {
                                navigate("/rank-tracker");
                                setGlobalSearch("");
                                setSearchFocused(false);
                              }}
                              className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                            >
                              <span className="truncate">{k.keyword}</span>
                              <span className="ml-2 font-semibold text-indigo-600 dark:text-indigo-400">
                                #{k.position}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            <span className="hidden h-4 w-px bg-slate-200 sm:inline-block dark:bg-slate-800" />

            {/* Theme Switcher */}
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-md border border-slate-200 p-1.5 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label={theme === "light" ? "Chuyển sang Dark Mode" : "Chuyển sang Light Mode"}
              title={theme === "light" ? "Bật Dark Mode" : "Bật Light Mode"}
            >
              {theme === "light" ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4 text-amber-400" />
              )}
            </button>

            {/* Notifications */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative rounded-md border border-slate-200 p-1.5 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                aria-label="Thông báo"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-rose-600 text-[9px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 z-50 mt-1.5 w-80 overflow-hidden rounded-md border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900">
                  <div className="flex items-center justify-between border-b border-slate-100 px-3.5 py-2 dark:border-slate-800">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Thông báo (Mock)
                    </span>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      Đánh dấu đã đọc
                    </button>
                  </div>
                  <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        className={cn(
                          "px-3.5 py-2.5 text-xs",
                          !n.read && "bg-indigo-50/40 dark:bg-indigo-950/20"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-medium text-slate-800 dark:text-slate-100">
                            {n.title}
                          </p>
                          <span className="text-[10px] text-slate-400">{n.time}</span>
                        </div>
                        <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                          {n.message}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile */}
            <div className="relative" ref={userRef}>
              <button
                type="button"
                onClick={() => setUserMenuOpen((o) => !o)}
                className="flex items-center gap-2 rounded-md border border-slate-200 py-1 pr-2 pl-1.5 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                <div className="flex h-6 w-6 items-center justify-center rounded bg-indigo-600 text-[11px] font-semibold text-white">
                  {(authUser?.name || settings.profileName).slice(0, 2).toUpperCase()}
                </div>
                <span className="hidden max-w-[110px] truncate text-xs font-medium text-slate-800 sm:inline dark:text-slate-100">
                  {authUser ? authUser.name : settings.profileName.split("(")[0].trim()}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 z-50 mt-1.5 w-60 overflow-hidden rounded-md border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                  <div className="border-b border-slate-100 px-2.5 py-2 dark:border-slate-800">
                    <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {authUser ? authUser.name : settings.profileName}
                    </p>
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {authUser ? authUser.email : settings.profileEmail}
                    </p>
                  </div>
                  {isLiveMode ? (
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        void logoutLive();
                      }}
                      className="mt-1 flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-xs font-medium text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-950/40"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Ngắt Live API (Về Demo Mode)
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        setAuthModalOpen(true);
                      }}
                      className="mt-1 flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-xs font-medium text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/40"
                    >
                      <LogIn className="h-3.5 w-3.5" />
                      Đăng nhập Live Backend API
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      navigate("/settings");
                    }}
                    className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <User className="h-3.5 w-3.5 text-slate-400" />
                    Hồ sơ &amp; Cài đặt
                  </button>
                  {!isLiveMode && (
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        resetDemoData();
                      }}
                      className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset Demo Data
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Mobile / Tablet Mode Strip */}
        {isLiveMode ? (
          <div className="no-print flex items-center justify-center gap-1.5 border-b border-emerald-200 bg-emerald-50/80 px-3 py-1 text-[11px] font-medium text-emerald-800 lg:hidden dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">
            <Radio className="h-3 w-3" />
            <span>LIVE API MODE – Kết nối Backend thật</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="no-print flex items-center justify-center gap-1.5 border-b border-indigo-200 bg-indigo-50/80 px-3 py-1 text-[11px] font-medium text-indigo-800 lg:hidden dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-200"
          >
            <FlaskConical className="h-3 w-3" />
            <span>DEMO MODE – Nhấn để kết nối Live API</span>
          </button>
        )}

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-5 lg:p-7">
          {children}
        </main>
      </div>

      <ToastContainer />
      <AuthModal />
    </div>
  );
}
