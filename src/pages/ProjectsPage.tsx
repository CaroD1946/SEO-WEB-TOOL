import { useState } from "react";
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
} from "lucide-react";
import { useDemo } from "@/context/DemoContext";
import type { SeoProject } from "@/types/seo";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { cn } from "@/utils/cn";

const projectSchema = z.object({
  name: z.string().min(2, "Tên website tối thiểu 2 ký tự").max(60, "Tên tối đa 60 ký tự"),
  domain: z
    .string()
    .min(3, "Vui lòng nhập domain hợp lệ")
    .regex(/^(https?:\/\/)?[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(\/.*)?$/, "Định dạng domain chưa hợp lệ (vd: example.vn)"),
  description: z.string().max(240, "Mô tả tối đa 240 ký tự"),
});

type ProjectFormValues = z.infer<typeof projectSchema>;

export function ProjectsPage() {
  const {
    projects,
    activeProject,
    setActiveProjectId,
    addProjectAsync,
    updateProjectAsync,
    deleteProjectAsync,
    isLiveMode,
    setAuthModalOpen,
    addToast,
  } = useDemo();

  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<SeoProject | null>(null);
  const [viewing, setViewing] = useState<SeoProject | null>(null);
  const [deleting, setDeleting] = useState<SeoProject | null>(null);
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProjectFormValues>({
    resolver: zodResolver(projectSchema),
  });

  const filtered = isLiveMode
    ? projects.filter(
        (p) =>
          p.id !== "0" &&
          (p.name.toLowerCase().includes(search.toLowerCase()) ||
            p.domain.toLowerCase().includes(search.toLowerCase()))
      )
    : [];

  const openAdd = () => {
    if (!isLiveMode) {
      setAuthModalOpen(true);
      return;
    }
    setEditing(null);
    reset({ name: "", domain: "", description: "" });
    setFormOpen(true);
  };

  const openEdit = (proj: SeoProject) => {
    setEditing(proj);
    reset({ name: proj.name, domain: proj.domain, description: proj.description });
    setFormOpen(true);
  };

  const onSubmit = async (values: ProjectFormValues) => {
    setSaving(true);
    try {
      if (editing) {
        await updateProjectAsync(editing.id, {
          name: values.name,
          domain: values.domain,
          description: values.description || "",
        });
        addToast(
          "Đã cập nhật Project",
          isLiveMode ? `${values.domain} đã được lưu vào PostgreSQL.` : `${values.domain} đã được lưu vào trạng thái Demo.`
        );
      } else {
        const created = await addProjectAsync({
          name: values.name,
          domain: values.domain,
          description: values.description || "",
        });
        addToast(
          "Đã thêm Project mới",
          isLiveMode ? `${created.domain} đã lưu vào PostgreSQL.` : `${created.domain} đã được tạo và kích hoạt (Mock Data).`
        );
      }
      setFormOpen(false);
    } catch (err) {
      addToast(
        "Không thể lưu Project",
        err instanceof Error ? err.message : "Vui lòng kiểm tra domain hợp lệ.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    if (!isLiveMode && projects.length <= 1) {
      addToast("Không thể xóa", "Phải giữ lại ít nhất 1 website mẫu trong phiên Demo.", "warning");
      setDeleting(null);
      return;
    }
    try {
      await deleteProjectAsync(deleting.id);
      addToast("Đã xóa Project", `${deleting.domain} đã bị xóa.`, "info");
    } catch (err) {
      addToast("Lỗi xóa Project", err instanceof Error ? err.message : "Không thể xóa.", "error");
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            My Projects
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {isLiveMode ? `${filtered.length} website trong PostgreSQL` : "Đăng nhập để lưu và quản lý danh sách website"} • Dự án hiện tại:{" "}
            <strong className="text-indigo-600 dark:text-indigo-400">{activeProject.domain}</strong>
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

      <DemoBanner
        message="Đăng nhập tài khoản để tạo, lưu trữ và theo dõi nhiều website trong cơ sở dữ liệu PostgreSQL."
        liveMessage="Đang quản lý danh sách website lưu trong PostgreSQL."
      />

      {!isLiveMode ? (
        <div className="rounded-md border border-dashed border-slate-300 bg-white py-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <Globe className="mx-auto h-9 w-9 text-indigo-500" />
          <p className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-100">
            Đăng nhập để lưu &amp; quản lý nhiều website
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Nếu chỉ cần kiểm tra nhanh không cần lưu lịch sử, bạn có thể dùng ngay Google SEO Checker, PageSpeed, Rank Tracker hoặc Keyword Research.
          </p>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="mt-3 rounded-md bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
          >
            Đăng nhập ngay →
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-md border border-slate-200 bg-white py-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <Globe className="mx-auto h-9 w-9 text-slate-300 dark:text-slate-600" />
          <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-200">
            Không tìm thấy website nào khớp "{search}"
          </p>
          <button
            type="button"
            onClick={() => setSearch("")}
            className="mt-2 text-xs font-medium text-indigo-600 hover:underline"
          >
            Xóa bộ lọc tìm kiếm
          </button>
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
                  const isActive = p.id === activeProject.id;
                  return (
                    <tr key={p.id} className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-slate-900 dark:text-white">{p.name}</span>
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
                      <td className="px-4 py-3 text-right tabular-nums">{p.totalPages}</td>
                      <td className="px-4 py-3 text-right font-medium text-emerald-600 tabular-nums">
                        {p.indexedPages}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">{p.lastAudit}</td>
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
            const isActive = p.id === activeProject.id;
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
                    <p className="text-[10px] text-slate-500 uppercase">SEO Score</p>
                    <p className="mt-0.5 text-sm font-semibold">{p.seoScore}/100</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase">Pages</p>
                    <p className="mt-0.5 text-sm font-semibold">{p.totalPages}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase">Indexed</p>
                    <p className="mt-0.5 text-sm font-semibold text-emerald-600">{p.indexedPages}</p>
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

      {/* Add / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => !saving && setFormOpen(false)}
        title={
          editing
            ? isLiveMode
              ? "Chỉnh sửa Website"
              : "Chỉnh sửa Project (Mock)"
            : isLiveMode
              ? "Thêm Website Mới"
              : "Thêm Website Mới (Mock)"
        }
        subtitle={
          isLiveMode
            ? "Lưu trực tiếp vào PostgreSQL kèm kiểm tra chống SSRF."
            : "Lưu vào Mock State trình duyệt — không xác minh DNS hay kết nối máy chủ thật."
        }
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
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
              Domain *
            </label>
            <input
              {...register("domain")}
              placeholder="Ví dụ: techshop.vn"
              className="mt-1 w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
            />
            {errors.domain && (
              <p className="mt-1 text-xs text-rose-600">{errors.domain.message}</p>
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
              <p className="mt-1 text-xs text-rose-600">{errors.description.message}</p>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={saving}
              onClick={() => setFormOpen(false)}
              className="rounded-md border border-slate-200 px-3.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:text-slate-300"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? "Đang lưu..." : editing ? "Lưu thay đổi" : isLiveMode ? "Tạo Project" : "Tạo Project Demo"}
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
            <p className="text-xs text-slate-600 dark:text-slate-400">{viewing.description}</p>
            <div className="grid grid-cols-2 gap-3 rounded-md border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-800">
              <div>
                <span className="text-slate-500">SEO Score:</span>{" "}
                <strong className="text-indigo-600">{viewing.seoScore}/100</strong>
              </div>
              <div>
                <span className="text-slate-500">Organic Clicks (Mock):</span>{" "}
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
        subtitle="Thao tác chỉ xóa khỏi dữ liệu Demo cục bộ"
      >
        <div className="space-y-4 text-sm">
          <p className="text-slate-600 dark:text-slate-300">
            Bạn có chắc chắn muốn xóa website <strong>{deleting?.domain}</strong> khỏi danh sách Demo?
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
              className="rounded-md bg-rose-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-rose-700"
            >
              Xác nhận xóa
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
