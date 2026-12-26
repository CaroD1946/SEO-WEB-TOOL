import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { LogIn, LogOut, ShieldCheck, UserPlus } from "lucide-react";
import { useDemo } from "@/context/DemoContext";
import { ApiError, authApi, getAuthToken } from "@/services/api";
import type { ApiUser } from "@/types/api";
import { cn } from "@/utils/cn";

const loginSchema = z.object({
  email: z.string().email("Email không hợp lệ"),
  password: z.string().min(6, "Mật khẩu tối thiểu 6 ký tự"),
});

const registerSchema = z
  .object({
    name: z.string().min(2, "Họ tên tối thiểu 2 ký tự").max(120),
    email: z.string().email("Email không hợp lệ"),
    password: z.string().min(8, "Mật khẩu tối thiểu 8 ký tự"),
    password_confirmation: z.string().min(8, "Vui lòng xác nhận mật khẩu"),
  })
  .refine((data) => data.password === data.password_confirmation, {
    message: "Mật khẩu xác nhận không khớp",
    path: ["password_confirmation"],
  });

type LoginValues = z.infer<typeof loginSchema>;
type RegisterValues = z.infer<typeof registerSchema>;

interface LoginPageProps {
  onAuthSuccess?: (user: ApiUser) => void;
  embedded?: boolean;
}

export function LoginPage({ onAuthSuccess, embedded = false }: LoginPageProps) {
  const { addToast } = useDemo();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [currentUser, setCurrentUser] = useState<ApiUser | null>(null);
  const [checkingSession, setCheckingSession] = useState<boolean>(!!getAuthToken());
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  const registerForm = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
  });

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setCheckingSession(false);
      return;
    }
    authApi
      .me()
      .then((res) => setCurrentUser(res.user))
      .catch(() => setCurrentUser(null))
      .finally(() => setCheckingSession(false));
  }, []);

  const handleLogin = async (values: LoginValues) => {
    setServerError(null);
    setSubmitting(true);
    try {
      const res = await authApi.login(values.email, values.password);
      setCurrentUser(res.user);
      addToast("Đăng nhập thành công", `Xin chào ${res.user.name}`);
      if (onAuthSuccess) {
        onAuthSuccess(res.user);
      } else {
        navigate("/projects");
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError("Không thể kết nối tới máy chủ API Laravel.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (values: RegisterValues) => {
    setServerError(null);
    setSubmitting(true);
    try {
      const res = await authApi.register(values);
      setCurrentUser(res.user);
      addToast("Đăng ký thành công", `Tài khoản ${res.user.email} đã được tạo.`);
      if (onAuthSuccess) {
        onAuthSuccess(res.user);
      } else {
        navigate("/projects");
      }
    } catch (err) {
      if (err instanceof ApiError) {
        const firstFieldErr = err.errors
          ? Object.values(err.errors).flat()[0]
          : undefined;
        setServerError(firstFieldErr || err.message);
      } else {
        setServerError("Không thể kết nối tới máy chủ API Laravel.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    setSubmitting(true);
    try {
      await authApi.logout();
      setCurrentUser(null);
      addToast("Đã đăng xuất", "Phiên Laravel Sanctum đã được thu hồi.", "info");
    } finally {
      setSubmitting(false);
    }
  };

  const cardContent = (
    <div className="w-full max-w-md rounded-md border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-md bg-indigo-600 text-white">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-base font-semibold text-slate-900 dark:text-white">
            SEO Platform Account
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Xác thực Laravel Sanctum (Bearer Token)
          </p>
        </div>
      </div>

      {checkingSession ? (
        <div className="py-8 text-center text-xs text-slate-500">
          Đang kiểm tra phiên đăng nhập...
        </div>
      ) : currentUser ? (
        <div className="mt-5 space-y-4">
          <div className="rounded-md border border-emerald-200 bg-emerald-50/70 p-4 text-xs dark:border-emerald-900 dark:bg-emerald-950/30">
            <p className="font-medium text-emerald-800 dark:text-emerald-300">
              Đang đăng nhập với tài khoản:
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
              {currentUser.name}
            </p>
            <p className="font-mono text-slate-600 dark:text-slate-300">
              {currentUser.email}
            </p>
          </div>
          <div className="flex items-center justify-end gap-2">
            {!embedded && (
              <button
                type="button"
                onClick={() => navigate("/projects")}
                className="rounded-md bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
              >
                Vào My Projects
              </button>
            )}
            <button
              type="button"
              onClick={handleLogout}
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-60 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
            >
              <LogOut className="h-3.5 w-3.5" />
              Đăng xuất
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-2 rounded-md border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-800 dark:bg-slate-800/60">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setServerError(null);
              }}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded py-1.5 text-xs font-medium transition-colors",
                mode === "login"
                  ? "bg-white text-indigo-600 shadow-xs dark:bg-slate-900 dark:text-indigo-400"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
              )}
            >
              <LogIn className="h-3.5 w-3.5" />
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setServerError(null);
              }}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded py-1.5 text-xs font-medium transition-colors",
                mode === "register"
                  ? "bg-white text-indigo-600 shadow-xs dark:bg-slate-900 dark:text-indigo-400"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
              )}
            >
              <UserPlus className="h-3.5 w-3.5" />
              Đăng ký
            </button>
          </div>

          {serverError && (
            <div className="mt-4 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
              {serverError}
            </div>
          )}

          {mode === "login" ? (
            <form
              onSubmit={loginForm.handleSubmit(handleLogin)}
              className="mt-4 space-y-3.5"
            >
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                  Email *
                </label>
                <input
                  type="email"
                  {...loginForm.register("email")}
                  placeholder="tuan@example.com"
                  className="mt-1 w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                />
                {loginForm.formState.errors.email && (
                  <p className="mt-1 text-xs text-rose-600">
                    {loginForm.formState.errors.email.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                  Mật khẩu *
                </label>
                <input
                  type="password"
                  {...loginForm.register("password")}
                  placeholder="••••••••"
                  className="mt-1 w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                />
                {loginForm.formState.errors.password && (
                  <p className="mt-1 text-xs text-rose-600">
                    {loginForm.formState.errors.password.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-md bg-indigo-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-indigo-700 disabled:opacity-60"
              >
                {submitting ? "Đang đăng nhập..." : "Đăng nhập"}
              </button>
            </form>
          ) : (
            <form
              onSubmit={registerForm.handleSubmit(handleRegister)}
              className="mt-4 space-y-3.5"
            >
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                  Họ và tên *
                </label>
                <input
                  type="text"
                  {...registerForm.register("name")}
                  placeholder="Nguyen Minh Tuan"
                  className="mt-1 w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                />
                {registerForm.formState.errors.name && (
                  <p className="mt-1 text-xs text-rose-600">
                    {registerForm.formState.errors.name.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                  Email *
                </label>
                <input
                  type="email"
                  {...registerForm.register("email")}
                  placeholder="tuan@example.com"
                  className="mt-1 w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                />
                {registerForm.formState.errors.email && (
                  <p className="mt-1 text-xs text-rose-600">
                    {registerForm.formState.errors.email.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                  Mật khẩu *
                </label>
                <input
                  type="password"
                  {...registerForm.register("password")}
                  placeholder="Tối thiểu 8 ký tự"
                  className="mt-1 w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                />
                {registerForm.formState.errors.password && (
                  <p className="mt-1 text-xs text-rose-600">
                    {registerForm.formState.errors.password.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                  Xác nhận mật khẩu *
                </label>
                <input
                  type="password"
                  {...registerForm.register("password_confirmation")}
                  placeholder="Nhập lại mật khẩu"
                  className="mt-1 w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                />
                {registerForm.formState.errors.password_confirmation && (
                  <p className="mt-1 text-xs text-rose-600">
                    {registerForm.formState.errors.password_confirmation.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-md bg-indigo-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-indigo-700 disabled:opacity-60"
              >
                {submitting ? "Đang tạo tài khoản..." : "Đăng ký tài khoản"}
              </button>
            </form>
          )}
        </>
      )}
    </div>
  );

  if (embedded) {
    return cardContent;
  }

  return (
    <div className="flex min-h-[70vh] items-center justify-center py-6">
      {cardContent}
    </div>
  );
}

export default LoginPage;
