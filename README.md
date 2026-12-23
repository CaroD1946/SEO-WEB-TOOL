# SEO Management & Intelligence Platform – Frontend Demo

Phiên bản **Demo Frontend** phục vụ trình bày với người hướng dẫn thực tập IT. Toàn bộ số liệu sử dụng **Mock Data** cục bộ (`src/mock/`) và lưu trạng thái tương tác tạm trên trình duyệt (`localStorage`), **không** xây dựng Backend, **không** kết nối Database và **không** gọi Google API thật.

## 1. Công nghệ sử dụng

- **React 19 + TypeScript + Vite**
- **Tailwind CSS v4** (hỗ trợ Light Mode & Dark Mode)
- **Apache ECharts** (Line, Area, Bar, Donut, Gauge charts)
- **React Router DOM** (11 trang điều hướng)
- **React Hook Form + Zod** (Validation form thêm/sửa Project và Keyword)
- **Lucide React** (Bộ icon đồng bộ)

## 2. Hướng dẫn cài đặt và chạy Demo trên máy tính

Yêu cầu: **Node.js >= 18** (khuyến nghị LTS).

```bash
# 1. Cài đặt thư viện
npm install

# 2. Chạy môi trường Demo (Development Server)
npm run dev

# 3. Kiểm tra build production (tùy chọn)
npm run build
```

Sau khi chạy `npm run dev`, mở trình duyệt tại địa chỉ được Vite hiển thị (mặc định `http://localhost:5173`).

## 3. Danh sách 11 trang đã hoàn thành

1. **Overview (`/`)** – SEO Health Gauge, 6 chỉ số KPI, biểu đồ hiệu suất lọc theo `7d / 30d / 90d / 12m`, tóm tắt lỗi SEO + Modal chi tiết, bảng từ khóa và nhật ký hoạt động mẫu.
2. **My Projects (`/projects`)** – Quản lý website mẫu dạng Card/Table, Thêm/Sửa/Xóa/Xem chi tiết và chuyển đổi Active Project toàn hệ thống.
3. **Rank Tracker (`/rank-tracker`)** – Biểu đồ lịch sử thứ hạng tương tác, bảng từ khóa có Tìm kiếm, Lọc, Sắp xếp, Phân trang, Thêm từ khóa (sinh lịch sử Mock) và Xóa.
4. **Index Checker (`/index-checker`)** – Kiểm tra URL đơn lẻ và Bulk URL Input theo logic mô phỏng (8 trạng thái Index), lọc trạng thái và Export CSV.
5. **PageSpeed Analyzer (`/pagespeed`)** – Chuyển đổi Mobile / Desktop, 4 biểu đồ Gauge Lighthouse, 5 chỉ số Core Web Vitals, danh sách Opportunities và nút Run Analysis mô phỏng.
6. **Keyword Research (`/keyword-research`)** – Tra cứu trên tập Mock Dataset có sẵn (hiển thị Empty State minh bạch khi chưa có từ khóa mẫu), biểu đồ xu hướng, phân nhóm Intent, thêm vào Rank Tracker và Export CSV.
7. **Content Audit (`/content-audit`)** – Phân tích trực tiếp HTML (DOMParser) và văn bản thuần bằng JavaScript trên Frontend, chấm điểm SEO Score theo trọng số và sao chép khuyến nghị.
8. **Technical SEO Audit (`/technical-audit`)** – Kiểm tra 10 nhóm lỗi kỹ thuật, biểu đồ phân bổ lỗi, nút Start Audit mô phỏng tiến trình quét và lọc chi tiết lỗi.
9. **Competitor Analysis (`/competitors`)** – So sánh đối thủ mẫu, biểu đồ cột đối chiếu, Shared Keywords và Keyword Gap (thêm nhanh sang Rank Tracker).
10. **SEO Reports (`/reports`)** – 5 mẫu báo cáo tổng hợp trực tiếp từ Mock State, lọc ngày, xem trước, Export CSV, In và Lưu PDF trực tiếp bằng trình duyệt.
11. **Settings (`/settings`)** – Hồ sơ demo, chuyển đổi Light/Dark Mode, tùy chọn thông báo và nút **Reset Demo Data**.

## 4. Các phần đang mô phỏng (Chưa có Backend / API)

- Số liệu Organic Clicks, Impressions, thứ hạng từ khóa (Rank Tracker) và lưu lượng đối thủ là **Mock Data** (`src/mock/`).
- Index Checker không gọi Google Search Console URL Inspection API.
- PageSpeed Analyzer không gọi Google PageSpeed Insights API v5.
- Keyword Research không gọi Google Ads API hoặc DataForSEO.
- Dữ liệu thêm/sửa/xóa chỉ lưu trong `localStorage` của trình duyệt.
