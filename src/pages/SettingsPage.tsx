import { useState } from "react";
import { RotateCcw, Save, Sun, Moon, ShieldCheck } from "lucide-react";
import { useDemo } from "@/context/DemoContext";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { DemoBanner } from "@/components/ui/DemoBanner";

export function SettingsPage() {
  const {
    theme,
    setTheme,
    settings,
    updateSettings,
    authUser,
    isLiveMode,
    setAuthModalOpen,
    addToast,
  } = useDemo();

  const [profileName, setProfileName] = useState(authUser?.name || settings.profileName);
  const [profileEmail, setProfileEmail] = useState(authUser?.email || settings.profileEmail);
  const [profileRole, setProfileRole] = useState(authUser?.role || settings.profileRole);
  const [defaultCountry, setDefaultCountry] = useState(settings.defaultCountry);
  const [defaultDevice, setDefaultDevice] = useState(settings.defaultDevice);
  const [language, setLanguage] = useState(settings.language);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings((prev) => ({
      ...prev,
      profileName: profileName.trim() || prev.profileName,
      profileEmail: profileEmail.trim() || prev.profileEmail,
      profileRole: profileRole.trim() || prev.profileRole,
      defaultCountry,
      defaultDevice,
      language,
    }));
    addToast("Đã lưu cài đặt", "Tùy chọn hiển thị và khu vực tìm kiếm đã được lưu.");
  };

  const handleClearCache = () => {
    try {
      localStorage.removeItem("seo_platform_demo_state_v1");
    } catch {
      // Ignore storage error
    }
    setConfirmClearOpen(false);
    addToast("Đã xóa bộ nhớ đệm trình duyệt", "Tùy chọn giao diện cục bộ đã được làm sạch.", "info");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
          Settings
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Quản lý tài khoản, giao diện Sáng/Tối và tùy chọn quốc gia/thiết bị mặc định
        </p>
      </div>

      <DemoBanner
        message="Tùy chọn giao diện được lưu trên trình duyệt. Đăng nhập để đồng bộ dự án và Google Search Console."
        liveMessage={`Đang đăng nhập tài khoản ${authUser?.email || ""} trên Laravel Backend.`}
      />

      {/* Unified Flat Two-Column Settings Workspace */}
      <section className="grid grid-cols-1 divide-y divide-slate-200 rounded-md border border-slate-200 bg-white xl:grid-cols-12 xl:divide-x xl:divide-y-0 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
        {/* Left: Profile & General */}
        <div className="xl:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Profile &amp; Search Preferences
            </h2>
            <Badge variant={isLiveMode ? "success" : "info"}>
              {isLiveMode ? "Live Account" : "Browser Preferences"}
            </Badge>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4 p-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Họ tên hiển thị
                </label>
                <input
                  type="text"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Email
                </label>
                <input
                  type="email"
                  value={profileEmail}
                  onChange={(e) => setProfileEmail(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Vai trò
              </label>
              <input
                type="text"
                value={profileRole}
                onChange={(e) => setProfileRole(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Quốc gia mặc định
                </label>
                <select
                  value={defaultCountry}
                  onChange={(e) => setDefaultCountry(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="VN (Việt Nam)">VN (Việt Nam)</option>
                  <option value="US (Hoa Kỳ)">US (Hoa Kỳ)</option>
                  <option value="SG (Singapore)">SG (Singapore)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Thiết bị mặc định
                </label>
                <select
                  value={defaultDevice}
                  onChange={(e) => setDefaultDevice(e.target.value as "Desktop" | "Mobile")}
                  className="mt-1 w-full rounded-md border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="Mobile">Mobile</option>
                  <option value="Desktop">Desktop</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Language
                </label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as "vi" | "en")}
                  className="mt-1 w-full rounded-md border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="vi">Tiếng Việt</option>
                  <option value="en">English</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
              {!isLiveMode ? (
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  Đăng nhập tài khoản Laravel →
                </button>
              ) : (
                <span className="text-xs text-emerald-600">Đã kết nối phiên Live API</span>
              )}
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
              >
                <Save className="h-3.5 w-3.5" /> Lưu cấu hình
              </button>
            </div>
          </form>
        </div>

        {/* Right: Appearance, Notifications, Cache */}
        <div className="divide-y divide-slate-200 xl:col-span-5 dark:divide-slate-800">
          <div className="p-5">
            <h2 className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
              Appearance (Giao diện)
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setTheme("light")}
                className={`flex items-center justify-center gap-2 rounded-md border p-2.5 text-xs font-medium transition-colors ${
                  theme === "light"
                    ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                    : "border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                }`}
              >
                <Sun className="h-4 w-4" /> Light Mode
              </button>
              <button
                type="button"
                onClick={() => setTheme("dark")}
                className={`flex items-center justify-center gap-2 rounded-md border p-2.5 text-xs font-medium transition-colors ${
                  theme === "dark"
                    ? "border-indigo-500 bg-indigo-950/60 text-indigo-300"
                    : "border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                }`}
              >
                <Moon className="h-4 w-4" /> Dark Mode
              </button>
            </div>
          </div>

          <div className="p-5">
            <h2 className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
              Notification Preferences
            </h2>
            <div className="divide-y divide-slate-100 rounded-md border border-slate-200 text-xs dark:divide-slate-800 dark:border-slate-800">
              <ToggleRow
                label="Cảnh báo khi từ khóa tụt hạng mạnh"
                checked={settings.notifications.rankDropAlert}
                onChange={(val) =>
                  updateSettings((p) => ({
                    ...p,
                    notifications: { ...p.notifications, rankDropAlert: val },
                  }))
                }
              />
              <ToggleRow
                label="Cảnh báo lỗi Crawl 4xx/5xx mới"
                checked={settings.notifications.crawlErrorAlert}
                onChange={(val) =>
                  updateSettings((p) => ({
                    ...p,
                    notifications: { ...p.notifications, crawlErrorAlert: val },
                  }))
                }
              />
              <ToggleRow
                label="Tổng hợp báo cáo định kỳ"
                checked={settings.notifications.weeklySummaryMock}
                onChange={(val) =>
                  updateSettings((p) => ({
                    ...p,
                    notifications: { ...p.notifications, weeklySummaryMock: val },
                  }))
                }
              />
            </div>
          </div>

          <div className="p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
              <ShieldCheck className="h-4 w-4 text-indigo-500" />
              Browser Cache Management
            </div>
            <p className="mb-3 text-xs text-slate-600 dark:text-slate-400">
              Xóa bộ nhớ đệm tùy chọn lưu trên trình duyệt (không ảnh hưởng dữ liệu dự án trong PostgreSQL).
            </p>
            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Xóa cache trình duyệt
            </button>
          </div>
        </div>
      </section>

      <Modal
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        title="Xác nhận xóa cache trình duyệt"
        subtitle="Chỉ đặt lại tùy chọn giao diện cục bộ"
      >
        <div className="space-y-4 text-sm">
          <p className="text-slate-600 dark:text-slate-300">
            Dữ liệu trong PostgreSQL vẫn được giữ nguyên. Tiếp tục xóa cache cục bộ trên trình duyệt?
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmClearOpen(false)}
              className="rounded-md border border-slate-200 px-3.5 py-1.5 text-xs font-medium dark:border-slate-700"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={handleClearCache}
              className="rounded-md bg-rose-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-rose-700"
            >
              Xác nhận
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40">
      <span className="font-medium text-slate-700 dark:text-slate-200">{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-indigo-600"
      />
    </label>
  );
}
