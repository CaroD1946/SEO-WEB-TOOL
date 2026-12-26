import React, { useState } from "react";
import { Loader2, Server, LogIn, UserPlus, Sparkles } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { useDemo } from "@/context/DemoContext";
import { getApiBaseUrl } from "@/services/api";
import { cn } from "@/utils/cn";

export function AuthModal() {
  const { authModalOpen, setAuthModalOpen, loginLive, registerLive } = useDemo();
  const [tab, setTab] = useState<"login" | "register">("login");
  const [apiUrl, setApiUrl] = useState(() => getApiBaseUrl());
  const [name, setName] = useState("");
  const [email, setEmail] = useState("test@example.com");
  const [password, setPassword] = useState("Password123!");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (tab === "login") {
        await loginLive({ email: email.trim(), password, apiBaseUrl: apiUrl });
      } else {
        await registerLive({
          name: name.trim(),
          email: email.trim(),
          password,
          password_confirmation: passwordConfirmation,
          apiBaseUrl: apiUrl,
        });
      }
      setAuthModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đăng nhập thất bại.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={authModalOpen}
      onClose={() => !submitting && setAuthModalOpen(false)}
      title="Đăng nhập tài khoản (Lưu dự án & GSC)"
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
          Đăng nhập để lưu dự án vào PostgreSQL, theo dõi lịch sử từ khóa và kết nối Google Search Console. Bạn vẫn có thể đóng cửa sổ này để dùng ngay Public Tools mà không cần đăng nhập.
        </div>

        <div>
          <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
            <Server className="h-3.5 w-3.5 text-indigo-500" />
            Backend API URL
          </label>
          <input
            type="url"
            value={apiUrl}
            onChange={(e) => setApiUrl(e.target.value)}
            placeholder="http://localhost:8000/api"
            required
            className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900"
          />
        </div>

        <div className="flex border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              setTab("login");
              setError(null);
            }}
            className={cn(
              "inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-medium",
              tab === "login"
                ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
                : "border-transparent text-slate-500 hover:text-slate-800"
            )}
          >
            <LogIn className="h-3.5 w-3.5" /> Đăng nhập
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("register");
              setError(null);
            }}
            className={cn(
              "inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-medium",
              tab === "register"
                ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
                : "border-transparent text-slate-500 hover:text-slate-800"
            )}
          >
            <UserPlus className="h-3.5 w-3.5" /> Đăng ký tài khoản mới
          </button>
        </div>

        {tab === "register" && (
          <div>
            <label className="mb-1 block text-xs font-medium">Họ tên</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="Ví dụ: Sinh viên thực tập"
              className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-medium">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium">Mật khẩu</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
            className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
          />
        </div>

        {tab === "register" && (
          <div>
            <label className="mb-1 block text-xs font-medium">Xác nhận mật khẩu</label>
            <input
              type="password"
              value={passwordConfirmation}
              onChange={(e) => setPasswordConfirmation(e.target.value)}
              required
              minLength={8}
              className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        )}

        {error && (
          <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
          {tab === "login" ? (
            <button
              type="button"
              onClick={() => {
                setEmail("test@example.com");
                setPassword("Password123!");
                setError(null);
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
            >
              <Sparkles className="h-3 w-3" /> Điền tài khoản seeded
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAuthModalOpen(false)}
              disabled={submitting}
              className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              Dùng Public Tools
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {tab === "login" ? "Đăng nhập & Kết nối" : "Đăng ký & Kết nối"}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
