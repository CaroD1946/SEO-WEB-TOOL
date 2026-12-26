import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Plus,
  LayoutGrid,
  List,
  Pencil,
  Trash2,
  Eye,
  CheckCircle2,
  Globe,
  Search,
  LogIn,
  LogOut,
  RefreshCw,
  Database,
} from "lucide-react";
import { useDemo } from "@/context/DemoContext";
import type { SeoProject } from "@/types/seo";
import type { ApiUser, ApiWebsite } from "@/types/api";
import {
  ApiError,
  authApi,
  getActiveApiWebsiteId,
  getAuthToken,
  setActiveApiWebsiteId,
  websitesApi,
} from "@/services/api";
import { LoginPage } from "@/pages/LoginPage";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { cn } from "@/utils/cn";

const projectSchema = z.object({
  name: z
    .string()
    .min(2, "Tên website tối thiểu 2 ký tự")
    .max(150, "Tên tối đa 150 ký tự"),
  domain: z
    .string()
    .min(3, "Vui lòng nhập URL hoặc domain hợp lệ")
    .regex(
      /^(https?:\/\/)?[a-zA-Z0-9.-]+(\.[a-zA-Z]{2,}|:\d+)(\/.*)?$/,
      "Định dạng URL/domain chưa hợp lệ (vd: https://example.vn)"
    ),
  description: z.string().max(1000, "Mô tả tối đa 1000 ký tự"),
});

type ProjectFormValues = z.infer<typeof projectSchema>;

function normalizeBaseUrl(input: string): string {
  const trimmed = input.trim().replace(/\/+$/, "");
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

function mapApiWebsiteToProject(site: ApiWebsite): SeoProject {
  const statusMap: Record<ApiWebsite["status"], SeoProject["status"]> = {
    active: "Healthy",
    paused: "Needs Attention",
    archived: "Critical",
  };
  return {
    id: String(site.id),
    name: site.name,
    domain: site.domain,
    description: site.description || "",
    seoScore: site.latest_seo_score ?? 0,
    organicClicks: 0,
    organicImpressions: 0,
    avgPosition: 0,
    totalKeywords: 0,
    indexedPages: site.indexed_pages ?? 0,
    totalPages: site.total_pages ?? 0,
    crawledUrls: site.total_pages ?? 0,
    lastAudit: site.last_audit_at
      ? new Date(site.last_audit_at).toLocaleString("vi-VN")
      : "Chưa kiểm tra",
    status: statusMap[site.status] ?? "Healthy",
    isDemoData: true,
  };
}

export function ProjectsPage() {
  const {
    projects: demoProjects,
    activeProject: demoActiveProject,
    setActiveProjectId: setDemoActiveProjectId,
    addProject: addDemoProject,
    updateProject: updateDemoProject,
    deleteProject: deleteDemoProject,
    addToast,
  } = useDemo();

  const [authUser, setAuthUser] = useState<ApiUser | null>(null);
  const [apiWebsites, setApiWebsites] = useState<ApiWebsite[]>([]);
  const [activeApiId, setActiveApiIdState] = useState<number | null>(() =>
    getActiveApiWebsiteId()
  );
  const [loadingApi, setLoadingApi] = useState<boolean>(!!getAuthToken());
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [editing, setEditing] = useState<SeoProject | null>(null);
  const [viewing, setViewing] = useState<SeoProject | null>(null);
  const [deleting, setDeleting] = useState<SeoProject | null>(null);
  const navigate = useNavigate();

  const isApiMode = !!authUser;

  const loadApiSession = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setAuthUser(null);
      setApiWebsites([]);
      setLoadingApi(false);
      return;
    }
    setLoadingApi(true);
    try {
      const [meRes, websites] = await Promise.all([
        authApi.me(),
        websitesApi.list(),
      ]);
      setAuthUser(meRes.user);
      setApiWebsites(websites);
      if (websites.length > 0) {
        const storedId = getActiveApiWebsiteId();
        const valid = websites.some((w) => w.id === storedId);
        const nextId = valid ? storedId : websites[0].id;
        setActiveApiIdState(nextId);
        setActiveApiWebsiteId(nextId);
      } else {
        setActiveApiIdState(null);
        setActiveApiWebsiteId(null);
      }
    } catch {
      setAuthUser(null);
      setApiWebsites([]);
    } finally {
      setLoadingApi(false);
    }
  }, []);

  useEffect(() => {
    loadApiSession();
  }, [loadApiSession]);

  const projects: SeoProject[] = isApiMode
    ? apiWebsites.map(mapApiWebsiteToProject)
    : demoProjects;

  const activeProject: SeoProject | undefined = isApiMode
    ? projects.find((p) => Number(p.id) === activeApiId) || projects[0]
    : demoActiveProject;

  const setActiveProjectId = (id: string) => {
    if (isApiMode) {
      const numId = Number(id);
      setActiveApiIdState(numId);
      setActiveApiWebsiteId(numId);
    } else {
      setDemoActiveProjectId(id);
    }
  };

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProjectFormValues>({
    resolver: zodResolver(projectSchema),
  });

  const filtered = projects.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.domain.toLowerCase().includes(search.toLowerCase())
  );

  const openAdd = () => {
    setEditing(null);
    setFormError(null);
    reset({ name: "", domain: "", description: "" });
    setFormOpen(true);
  };

  const openEdit = (proj: SeoProject) => {
    setEditing(proj);
    setFormError(null);
    const matchingApi = isApiMode
      ? apiWebsites.find((w) => String(w.id) === proj.id)
      : null;
    reset({
      name: proj.name,
      domain: matchingApi ? matchingApi.base_url : proj.domain,
      description: proj.description,
    });
    setFormOpen(true);
  };

  const onSubmit = async (values: ProjectFormValues) => {
    setFormError(null);
    if (!isApiMode) {
      if (editing) {
        updateDemoProject(editing.id, {
          name: values.name,
          domain: values.domain,
          description: values.description || "",
        });
        addToast("Đã cập nhật Project", `${values.domain} đã được lưu vào trạng thái Demo.`);
      } else {
        const created = addDemoProject({
          name: values.name,
          domain: values.domain,
          description: values.description || "",
        });
        addToast("Đã thêm Project mới", `${created.domain} đã được tạo và kích hoạt (Mock Data).`);
      }
      setFormOpen(false);
      return;
    }

    setSubmitting(true);
    try {
      const baseUrl = normalizeBaseUrl(values.domain);
      if (editing) {
        const updated = await websitesApi.update(Number(editing.id), {
          name: values.name,
          base_url: baseUrl,
          description: values.description || "",
        });
        setApiWebsites((prev) =>
          prev.map((w) => (w.id === updated.id ? updated : w))
        );
        addToast("Đã cập nhật Website", `${updated.domain} đã lưu vào PostgreSQL.`);
      } else {
        const created = await websitesApi.create({
          name: values.name,
          base_url: baseUrl,
          description: values.description || "",
        });
        setApiWebsites((prev) => [created, ...prev]);
        setActiveApiIdState(created.id);
        setActiveApiWebsiteId(created.id);
        addToast("Đã thêm Website mới", `${created.domain} đã lưu bền vững vào PostgreSQL.`);
      }
      setFormOpen(false);
    } catch (err) {
      if (err instanceof ApiError) {
        const fieldErr = err.errors
          ? Object.values(err.errors).flat()[0]
          : undefined;
        setFormError(fieldErr || err.message);
      } else {
        setFormError("Không thể kết nối tới Laravel API.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    if (!isApiMode) {
      if (projects.length <= 1) {
        addToast("Không thể xóa", "Phải giữ lại ít nhất 1 website mẫu trong phiên Demo.", "warning");
        setDeleting(null);
        return;
      }
      deleteDemoProject(deleting.id);
      addToast("Đã xóa Project", `${deleting.domain} đã bị xóa khỏi phiên Demo.`, "info");
      setDeleting(null);
      return;
    }

    setSubmitting(true);
    try {
      const deletedId = Number(deleting.id);
      await websitesApi.remove(deletedId);
      const remaining = apiWebsites.filter((w) => w.id !== deletedId);
      setApiWebsites(remaining);
      if (activeApiId === deletedId) {
        const nextId = remaining[0]?.id ?? null;
        setActiveApiIdState(nextId);
        setActiveApiWebsiteId(nextId);
      }
      addToast("Đã xóa Website", `${deleting.domain} đã bị xóa khỏi PostgreSQL.`, "info");
      setDeleting(null);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Xóa website thất bại.";
      addToast("Không thể xóa", msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await authApi.logout();
    setAuthUser(null);
    setApiWebsites([]);
    setActiveApiWebsiteId(null);
    addToast("Đã đăng xuất", "Đã chuyển về chế độ Demo cục bộ.", "info");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            My Projects
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {projects.length} website {isApiMode ? "(PostgreSQL)" : "mẫu"} • Dự án đang kích hoạt:{" "}
            <strong className="text-indigo-600 dark:text-indigo-400">
              {activeProject?.domain || "Chưa có"}
            </strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên hoặc domain..."
              className="w-52 rounded-md border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={cn(
                "rounded p-1.5 transition-colors",
                viewMode === "table"
                  ? "bg-slate-100 text-indigo-600 dark:bg-slate-800 dark:text-indigo-400"
                  : "text-slate-400 hover:text-slate-700"
              )}
              title="Dạng bảng (Table)"
            >
              <List className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={cn(
                "rounded p-1.5 transition-colors",
                viewMode === "grid"
                  ? "bg-slate-100 text-indigo-600 dark:bg-slate-800 dark:text-indigo-400"
                  : "text-slate-400 hover:text-slate-700"
              )}
              title="Dạng lưới (Grid)"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
          </div>

          {isApiMode ? (
            <button
              type="button"
              onClick={loadApiSession}
              disabled={loadingApi}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              title="Đồng bộ lại từ Laravel API"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", loadingApi && "animate-spin")} />
              Refresh
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300"
            >
              <LogIn className="h-3.5 w-3.5" />
              Đăng nhập API
            </button>
          )}

          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Add New Project
          </button>
        </div>
      </div>

      {isApiMode && authUser ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs dark:border-emerald-900 dark:bg-emerald-950/30">
          <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
            <Database className="h-4 w-4 shrink-0" />
            <span>
              Đã kết nối <strong>Laravel API</strong> — Tài khoản:{" "}
              <strong>{authUser.name}</strong> ({authUser.email}). Mọi thay đổi được lưu bền vững vào PostgreSQL.
            </span>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-medium text-emerald-800 hover:bg-emerald-50 dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-300"
          >
            <LogOut className="h-3 w-3" />
            Đăng xuất
          </button>
        </div>
      ) : (
        <DemoBanner message="Đang ở chế độ Demo (Mock Data). Nhấn 'Đăng nhập API' ở góc trên để kết nối tài khoản Laravel Sanctum và lưu Website thật vào PostgreSQL." />
      )}

      {loadingApi ? (
        <div className="rounded-md border border-slate-200 bg-white py-12 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          Đang tải danh sách website từ Laravel API...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-md border border-slate-200 bg-white py-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <Globe className="mx-auto h-9 w-9 text-slate-300 dark:text-slate-600" />
          <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-200">
            {search
              ? `Không tìm thấy website nào khớp "${search}"`
              : "Chưa có website nào trong tài khoản của bạn"}
          </p>
          {search ? (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="mt-2 text-xs font-medium text-indigo-600 hover:underline"
            >
              Xóa bộ lọc tìm kiếm
            </button>
          ) : (
            <button
              type="button"
              onClick={openAdd}
              className="mt-3 inline-flex items-center gap-1 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Thêm Website đầu tiên
            </button>
          )}
        </div>
      ) : viewMode === "table" ? (
        <div className="overflow-hidden rounded-md border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/50">
                <tr>
                  <th className="px-5 py-2.5">Website Name</th>
                  <th className="px-4 py-2.5">Domain</th>
                  <th className="px-4 py-2.5 text-right">SEO Score</th>
                  <th className="px-4 py-2.5 text-right">Total Pages</th>
                  <th className="px-4 py-2.5 text-right">Indexed Pages</th>
                  <th className="px-4 py-2.5">Last Audit</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-5 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((p) => {
                  const isActive = activeProject?.id === p.id;
                  return (
                    <tr
                      key={p.id}
                      className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-slate-900 dark:text-white">
                            {p.name}
                          </span>
                          {isActive && <Badge variant="primary">Active</Badge>}
                        </div>
                        <p className="mt-0.5 line-clamp-1 max-w-xs text-[11px] text-slate-500">
                          {p.description}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-indigo-600 dark:text-indigo-400">
                        {p.domain}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums">
                        {p.seoScore}/100
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {p.totalPages}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-emerald-600 tabular-nums">
                        {p.indexedPages}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {p.lastAudit}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            p.status === "Healthy"
                              ? "success"
                              : p.status === "Needs Attention"
                                ? "warning"
                                : "error"
                          }
                        >
                          {p.status}
                        </Badge>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {!isActive && (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveProjectId(p.id);
                                addToast("Đã chuyển Active Project", p.domain);
                              }}
                              className="rounded border border-indigo-200 bg-indigo-50 px-2 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
                            >
                              Switch
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setViewing(p)}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
                            title="View Project"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
                            title="Edit Project"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(p)}
                            className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                            title="Delete Project"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 divide-y divide-slate-200 overflow-hidden rounded-md border border-slate-200 bg-white md:grid-cols-2 md:divide-x md:divide-y-0 xl:grid-cols-3 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {filtered.map((p) => {
            const isActive = activeProject?.id === p.id;
            return (
              <div
                key={p.id}
                className={cn(
                  "flex flex-col justify-between gap-4 p-5",
                  isActive && "bg-indigo-50/30 dark:bg-indigo-950/15"
                )}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {p.name}
                        </h3>
                        {isActive && <Badge variant="primary">Active</Badge>}
                      </div>
                      <p className="mt-0.5 truncate font-mono text-xs text-indigo-600 dark:text-indigo-400">
                        {p.domain}
                      </p>
                    </div>
                    <Badge
                      variant={
                        p.status === "Healthy"
                          ? "success"
                          : p.status === "Needs Attention"
                            ? "warning"
                            : "error"
                      }
                    >
                      {p.status}
                    </Badge>
                  </div>
                  <p className="line-clamp-2 min-h-[32px] text-xs text-slate-600 dark:text-slate-400">
                    {p.description}
                  </p>
                </div>

                <div className="grid grid-cols-3 divide-x divide-slate-200 border-y border-slate-200 py-2.5 text-center dark:divide-slate-800 dark:border-slate-800">
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase">
                      SEO Score
                    </p>
                    <p className="mt-0.5 text-sm font-semibold">
                      {p.seoScore}/100
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase">
                      Pages
                    </p>
                    <p className="mt-0.5 text-sm font-semibold">
                      {p.totalPages}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase">
                      Indexed
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-emerald-600">
                      {p.indexedPages}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveProjectId(p.id);
                      addToast("Đã kích hoạt dự án", `Đang xem ${p.domain}`);
                      navigate("/");
                    }}
                    disabled={isActive}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                      isActive
                        ? "cursor-default bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                        : "bg-indigo-600 text-white hover:bg-indigo-700"
                    )}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {isActive ? "Đang chọn" : "Switch Active"}
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setViewing(p)}
                      className="rounded p-1.5 text-slate-500 hover:bg-slate-100"
                      title="Xem"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className="rounded p-1.5 text-slate-500 hover:bg-slate-100"
                      title="Sửa"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleting(p)}
                      className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                      title="Xóa"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Auth Modal */}
      <Modal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        title="Kết nối tài khoản Laravel API"
        subtitle="Đăng nhập hoặc đăng ký tài khoản mới để lưu Website vào PostgreSQL."
      >
        <LoginPage
          embedded
          onAuthSuccess={() => {
            setAuthModalOpen(false);
            loadApiSession();
          }}
        />
      </Modal>

      {/* Add / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={
          editing
            ? isApiMode
              ? "Chỉnh sửa Website"
              : "Chỉnh sửa Project (Mock)"
            : isApiMode
              ? "Thêm Website Mới"
              : "Thêm Website Mới (Mock)"
        }
        subtitle={
          isApiMode
            ? "Gửi tới POST/PUT /api/websites (kiểm tra an toàn SSRF trên Backend)."
            : "Lưu vào Mock State trình duyệt — đăng nhập API để lưu vào PostgreSQL."
        }
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {formError && (
            <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
              {formError}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
              Website Name *
            </label>
            <input
              {...register("name")}
              placeholder="Ví dụ: Shop Công Nghệ ABC"
              className="mt-1 w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
            />
            {errors.name && (
              <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
              URL / Domain *
            </label>
            <input
              {...register("domain")}
              placeholder="Ví dụ: https://techshop.vn"
              className="mt-1 w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
            />
            {errors.domain && (
              <p className="mt-1 text-xs text-rose-600">
                {errors.domain.message}
              </p>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
              Website Description
            </label>
            <textarea
              {...register("description")}
              rows={3}
              placeholder="Mô tả ngắn gọn về lĩnh vực và mục tiêu SEO của website..."
              className="mt-1 w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-rose-600">
                {errors.description.message}
              </p>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-md border border-slate-200 px-3.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting
                ? "Đang lưu..."
                : editing
                  ? "Lưu thay đổi"
                  : isApiMode
                    ? "Tạo Website"
                    : "Tạo Project Demo"}
            </button>
          </div>
        </form>
      </Modal>

      {/* View Modal */}
      <Modal
        open={!!viewing}
        onClose={() => setViewing(null)}
        title={viewing?.name || ""}
        subtitle={viewing?.domain}
      >
        {viewing && (
          <div className="space-y-3 text-sm">
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {viewing.description}
            </p>
            <div className="grid grid-cols-2 gap-3 rounded-md border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-800">
              <div>
                <span className="text-slate-500">SEO Score:</span>{" "}
                <strong className="text-indigo-600">
                  {viewing.seoScore}/100
                </strong>
              </div>
              <div>
                <span className="text-slate-500">Organic Clicks:</span>{" "}
                <strong>{viewing.organicClicks.toLocaleString("vi-VN")}</strong>
              </div>
              <div>
                <span className="text-slate-500">Indexed Pages:</span>{" "}
                <strong>
                  {viewing.indexedPages}/{viewing.totalPages}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">Last Audit:</span>{" "}
                <strong>{viewing.lastAudit}</strong>
              </div>
            </div>
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => {
                  setActiveProjectId(viewing.id);
                  setViewing(null);
                  navigate("/");
                }}
                className="rounded-md bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
              >
                Mở trên Overview Dashboard
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Modal */}
      <Modal
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="Xác nhận xóa Project"
        subtitle={
          isApiMode
            ? "Thao tác sẽ xóa Website khỏi cơ sở dữ liệu PostgreSQL"
            : "Thao tác chỉ xóa khỏi dữ liệu Demo cục bộ"
        }
      >
        <div className="space-y-4 text-sm">
          <p className="text-slate-600 dark:text-slate-300">
            Bạn có chắc chắn muốn xóa website{" "}
            <strong>{deleting?.domain}</strong>?
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleting(null)}
              className="rounded-md border border-slate-200 px-3.5 py-1.5 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              disabled={submitting}
              className="rounded-md bg-rose-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {submitting ? "Đang xóa..." : "Xác nhận xóa"}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
