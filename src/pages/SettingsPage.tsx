import { useState } from "react";
import { RotateCcw, Save, Sun, Moon, ShieldCheck } from "lucide-react";
import { useDemo } from "@/context/DemoContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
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
    <div className="space-y-5">
      <DemoBanner message="Trang cài đặt lưu cấu hình Demo vào trình duyệt (localStorage). Không lưu API Key thật và không kết nối máy chủ Backend." />

      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
          Settings – Cài đặt Hệ thống Demo
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Quản lý hồ sơ thực tập sinh, giao diện Sáng/Tối, thông báo và khôi phục dữ liệu mẫu
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Profile & General */}
        <Card className="xl:col-span-7">
          <CardHeader>
            <CardTitle>Profile &amp; General Preferences</CardTitle>
            <Badge variant="demo">Local Demo State</Badge>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold">Họ tên hiển thị</label>
                  <input
                    type="text"
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold">Email</label>
                  <input
                    type="email"
                    value={profileEmail}
                    onChange={(e) => setProfileEmail(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold">Vai trò trình bày</label>
                <input
                  type="text"
                  value={profileRole}
                  onChange={(e) => setProfileRole(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold">Quốc gia mặc định</label>
                  <select
                    value={defaultCountry}
                    onChange={(e) => setDefaultCountry(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="VN (Việt Nam)">VN (Việt Nam)</option>
                    <option value="US (Hoa Kỳ)">US (Hoa Kỳ)</option>
                    <option value="SG (Singapore)">SG (Singapore)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold">Thiết bị mặc định</label>
                  <select
                    value={defaultDevice}
                    onChange={(e) => setDefaultDevice(e.target.value as "Desktop" | "Mobile")}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="Mobile">Mobile</option>
                    <option value="Desktop">Desktop</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold">Language (Ngôn ngữ)</label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as "vi" | "en")}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="vi">Tiếng Việt (Chính)</option>
                    <option value="en">English (SEO Terms)</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Save className="h-4 w-4" /> Lưu cấu hình
                </button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Appearance & Notifications */}
        <div className="space-y-5 xl:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle>Appearance (Giao diện)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setTheme("light")}
                  className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-xs font-semibold transition-all ${
                    theme === "light"
                      ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                      : "border-slate-200 dark:border-slate-700"
                  }`}
                >
                  <Sun className="h-4 w-4" /> Light Mode
                </button>
                <button
                  type="button"
                  onClick={() => setTheme("dark")}
                  className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-xs font-semibold transition-all ${
                    theme === "dark"
                      ? "border-indigo-500 bg-indigo-950/60 text-indigo-300"
                      : "border-slate-200 dark:border-slate-700"
                  }`}
                >
                  <Moon className="h-4 w-4" /> Dark Mode
                </button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Notification Preferences (Mock)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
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
            </CardContent>
          </Card>

          {/* Demo Data Management */}
          <Card className="border-rose-200 dark:border-rose-900/60">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-rose-700 dark:text-rose-400">
                <ShieldCheck className="h-4 w-4" />
                Demo Data Management
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <p className="text-slate-600 dark:text-slate-400">
                Xóa toàn bộ thay đổi bạn đã thêm/sửa trong phiên trình diễn (dự án mới, từ khóa mới, URL kiểm tra...) và đưa Mock Data về trạng thái gốc ban đầu.
              </p>
              <button
                type="button"
                onClick={() => setConfirmResetOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                <RotateCcw className="h-4 w-4" /> Reset Demo Data
              </button>
            </CardContent>
          </Card>
        </div>
      </div>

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
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold dark:border-slate-700"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={() => {
                resetDemoData();
                setConfirmResetOpen(false);
              }}
              className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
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
    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/50">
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
