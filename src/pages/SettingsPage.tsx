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
    resetDemoData,
    addToast,
  } = useDemo();

  const [profileName, setProfileName] = useState(settings.profileName);
  const [profileEmail, setProfileEmail] = useState(settings.profileEmail);
  const [profileRole, setProfileRole] = useState(settings.profileRole);
  const [defaultCountry, setDefaultCountry] = useState(settings.defaultCountry);
  const [defaultDevice, setDefaultDevice] = useState(settings.defaultDevice);
  const [language, setLanguage] = useState(settings.language);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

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
    addToast("Đã lưu cài đặt Demo", "Thông tin hồ sơ và tùy chọn hiển thị đã lưu vào localStorage.");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
          Settings
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Quản lý hồ sơ thực tập sinh, giao diện Sáng/Tối, thông báo và khôi phục dữ liệu mẫu
        </p>
      </div>

      <DemoBanner message="Trang cài đặt lưu cấu hình Demo vào trình duyệt (localStorage). Không lưu API Key thật và không kết nối máy chủ Backend." />

      {/* Unified Flat Two-Column Settings Workspace */}
      <section className="grid grid-cols-1 divide-y divide-slate-200 rounded-md border border-slate-200 bg-white xl:grid-cols-12 xl:divide-x xl:divide-y-0 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
        {/* Left: Profile & General */}
        <div className="xl:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Profile &amp; General Preferences
            </h2>
            <Badge variant="demo">Local Demo State</Badge>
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
                Vai trò trình bày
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
                  <option value="vi">Tiếng Việt (Chính)</option>
                  <option value="en">English (SEO Terms)</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-100 pt-4 dark:border-slate-800">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
              >
                <Save className="h-3.5 w-3.5" /> Lưu cấu hình
              </button>
            </div>
          </form>
        </div>

        {/* Right: Appearance, Notifications, Demo Reset */}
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
              Notification Preferences (Mock)
            </h2>
            <div className="divide-y divide-slate-100 rounded-md border border-slate-200 text-xs dark:divide-slate-800 dark:border-slate-800">
              <ToggleRow
                label="Cảnh báo khi từ khóa tụt hạng mạnh (Mock)"
                checked={settings.notifications.rankDropAlert}
                onChange={(val) =>
                  updateSettings((p) => ({
                    ...p,
                    notifications: { ...p.notifications, rankDropAlert: val },
                  }))
                }
              />
              <ToggleRow
                label="Cảnh báo lỗi Crawl 4xx/5xx mới (Mock)"
                checked={settings.notifications.crawlErrorAlert}
                onChange={(val) =>
                  updateSettings((p) => ({
                    ...p,
                    notifications: { ...p.notifications, crawlErrorAlert: val },
                  }))
                }
              />
              <ToggleRow
                label="Tóm tắt báo cáo tuần mô phỏng"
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
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-rose-700 dark:text-rose-400">
              <ShieldCheck className="h-4 w-4" />
              Demo Data Management
            </div>
            <p className="mb-3 text-xs text-slate-600 dark:text-slate-400">
              Xóa toàn bộ thay đổi đã thêm/sửa trong phiên trình diễn và đưa Mock Data về trạng thái gốc ban đầu.
            </p>
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-rose-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-rose-700"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset Demo Data
            </button>
          </div>
        </div>
      </section>

      <Modal
        open={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        title="Xác nhận Reset Demo Data"
        subtitle="Khôi phục toàn bộ Mock Data về trạng thái mặc định"
      >
        <div className="space-y-4 text-sm">
          <p className="text-slate-600 dark:text-slate-300">
            Mọi dữ liệu mẫu đã thêm hoặc chỉnh sửa trong bộ nhớ trình duyệt (localStorage) sẽ được đặt lại như ban đầu. Tiếp tục?
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmResetOpen(false)}
              className="rounded-md border border-slate-200 px-3.5 py-1.5 text-xs font-medium dark:border-slate-700"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={() => {
                resetDemoData();
                setConfirmResetOpen(false);
              }}
              className="rounded-md bg-rose-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-rose-700"
            >
              Xác nhận Reset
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
