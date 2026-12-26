# Test Report – Python SEO Engine & QA Checklist (Member 3)

- **Người phụ trách:** Thành viên 3 (Python SEO, 5 trang FE & QA)
- **Ngày cập nhật:** 2026-12-26
- **Môi trường:** Python 3.11.9, pytest 9.2.0, FastAPI, httpx, BeautifulSoup4, lxml, Node.js (Vite + React 19 + TS)

## 1. Kết quả Pytest (`seo-engine/`)

- **Lệnh:** `python -m pytest seo-engine/tests/test_seo_engine.py -q`
- **Kết quả:** **32 passed, 0 failed** (1.36s)
- **Cảnh báo:** 1 (`StarletteDeprecationWarning` từ `fastapi.testclient` dùng `httpx`)
- **Phạm vi:** `/health`, SSRF (localhost, 127.0.0.1, private IP, CGNAT `100.64.0.1`, `198.18.0.1`, IPv6 `[::1]`/`[::ffff:127.0.0.1]`/`[fe80::1]`, `0.0.0.0`, control chars, `file://`/`ftp://`/`gopher://`, DNS private, redirect metadata), blank input HTTP 422, `onpage_analyzer` (13 tiêu chí, `X-Robots-Tag`, canonical scheme, `c++`, HTML rỗng), `crawler` (BFS, loop/redirect loop, robots.txt, 404/500/timeout, `max_depth=1`, port `:443`), `technical_checks` (BOM sitemap, schema robots), `serp_provider` (`sandbox`/`live`/invalid mode HTTP 503).

## 2. Trạng thái 5 trang Frontend phụ trách (Member 3)

| # | Trang | File | Nâng cấp đã thực hiện | Trạng thái build |
|---|---|---|---|---|
| 1 | Rank Tracker | `src/pages/RankTrackerPage.tsx` | Sort (có mũi tên ↑/↓), filter + nút `Xóa lọc`, pagination, biểu đồ 14 ngày (`buildRankHistory`), Add Keyword chọn Intent + chống trùng + trim validation (persist `localStorage`) | PASS (`tsc` + `vite build` 9.55s) |
| 2 | Keyword Research | `src/pages/KeywordResearchPage.tsx` | Empty state rõ ràng, chuyển đổi chế độ **Bảng / Nhóm theo Intent**, search/filter + empty state khi lọc rỗng, truyền đúng `intent`/volume/KD sang Rank Tracker | PASS (`tsc` + `vite build` 9.55s) |
| 3 | Competitor Analysis | `src/pages/CompetitorAnalysisPage.tsx` | Thêm **Bảng so sánh tổng quan** (đối thủ vs dự án, badge trạng thái `Đang vượt trội` / `Cạnh tranh sát` / `Cần cải thiện`, lọc domain & trạng thái), chống trùng domain, lọc Shared/Gap, `+ Track` sinh lịch sử 14 ngày | PASS (`tsc` + `vite build` 9.55s) |
| 4 | SEO Reports | `src/pages/ReportsPage.tsx` | Đếm thêm đối thủ trong Overview report, CSV UTF-8 BOM gắn ngày xuất, Print & Download PDF (đặt/khôi phục `document.title` khi in để lưu tên file PDF chuẩn) | PASS (`tsc` + `vite build` 9.55s) |
| 5 | Settings | `src/pages/SettingsPage.tsx` | Reset Demo có Modal xác nhận, xóa khóa `localStorage` demo (`seo_platform_demo*`/`seo_demo_*`/`seo-demo-*`), đồng bộ lại input form về `DEFAULT_SETTINGS` (sửa lỗi giữ giá trị cũ) | PASS (`tsc` + `vite build` 9.55s) |

## 3. Checklist QA 11 trang Frontend (1440px & 390px)

> Quy ước: `[CẦN CHỤP TAY]` = cần mở trình duyệt thực tế, kiểm tra bố cục/overflow/modal và chụp ảnh nghiệm thu ở 2 kích thước màn hình `1440px` (Desktop) và `390px` (Mobile).

| # | File `src/pages/` | Route | 1440px | 390px | Hạng mục kiểm tra chính | Chụp ảnh tay |
|---|---|---|---|---|---|---|
| 1 | `OverviewPage.tsx` | `/` | [Chưa test tay] | [Chưa test tay] | Gauge SEO, KPI strip, biểu đồ 7d/30d/90d/12m, modal lỗi | `[CẦN CHỤP TAY]` |
| 2 | `ProjectsPage.tsx` | `/projects` | [Chưa test tay] | [Chưa test tay] | Card/Table toggle, CRUD project, đổi Active Project | `[CẦN CHỤP TAY]` |
| 3 | `RankTrackerPage.tsx` | `/rank-tracker` | [Đã rà code] | [Đã rà code] | Biểu đồ 14 ngày, sort/filter/xóa lọc, phân trang, modal Add Keyword + persist F5 | `[CẦN CHỤP TAY]` |
| 4 | `IndexCheckerPage.tsx` | `/index-checker` | [Chưa test tay] | [Chưa test tay] | Single/Bulk URL check, lọc 8 trạng thái, Export CSV | `[CẦN CHỤP TAY]` |
| 5 | `PageSpeedPage.tsx` | `/pagespeed` | [Chưa test tay] | [Chưa test tay] | Switch Mobile/Desktop, 4 gauge Lighthouse, 5 CWV | `[CẦN CHỤP TAY]` |
| 6 | `KeywordResearchPage.tsx` | `/keyword-research` | [Đã rà code] | [Đã rà code] | Empty state từ khóa lạ, toggle Bảng / Nhóm theo Intent, CSV, Add to Tracker | `[CẦN CHỤP TAY]` |
| 7 | `ContentAuditPage.tsx` | `/content-audit` | [Chưa test tay] | [Chưa test tay] | Chấm điểm HTML mẫu, copy khuyến nghị | `[CẦN CHỤP TAY]` |
| 8 | `TechnicalAuditPage.tsx` | `/technical-audit` | [Chưa test tay] | [Chưa test tay] | Tiến trình audit mô phỏng, lọc 10 nhóm lỗi | `[CẦN CHỤP TAY]` |
| 9 | `CompetitorAnalysisPage.tsx` | `/competitors` | [Đã rà code] | [Đã rà code] | Bảng so sánh tổng quan + badge trạng thái + filter, chart, `+ Track` 14 ngày | `[CẦN CHỤP TAY]` |
| 10 | `ReportsPage.tsx` | `/reports` | [Đã rà code] | [Đã rà code] | Đổi 5 mẫu báo cáo, Export CSV mở Excel đúng tiếng Việt, Print / Save as PDF | `[CẦN CHỤP TAY]` |
| 11 | `SettingsPage.tsx` | `/settings` | [Đã rà code] | [Đã rà code] | Lưu hồ sơ, Light/Dark mode, Modal Reset Demo khôi phục input & xóa `localStorage` | `[CẦN CHỤP TAY]` |

## 4. Giới hạn còn lại (phụ thuộc môi trường thật)

- Chưa có Git repo (`.git` không tồn tại do tải từ bản zip); cần kiểm tra branch trước khi commit/push.
- Chưa chạy E2E UI trên trình duyệt thực (1440px/390px) và chưa tích hợp trực tiếp Backend Laravel/DB thật.
- `seo-engine` dùng `SERP_PROVIDER_MODE=sandbox` mặc định; DNS rebinding TOCTOU nên chặn bổ sung bằng egress proxy khi deploy public.
