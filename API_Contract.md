# API CONTRACT – SEO MANAGEMENT & INTELLIGENCE PLATFORM

Tài liệu quy ước cấu trúc Request/Response JSON dùng chung giữa **Thành viên 1 (Frontend React)**, **Thành viên 2 (Laravel Backend)** và **Thành viên 3 (Python SEO Engine)**.

- **Base URL (Local):** `http://localhost:8000/api`
- **Authentication:** `Authorization: Bearer <sanctum_token>` (trừ `/auth/register`, `/auth/login`)
- **Content-Type:** `application/json`
- **Chuẩn phản hồi lỗi:**
  - `401 Unauthorized`: Thiếu hoặc sai Bearer Token.
  - `403 Forbidden`: Truy cập website không thuộc quyền sở hữu của user (chống IDOR).
  - `422 Unprocessable Entity`: Lỗi validation dữ liệu hoặc URL vi phạm kiểm tra an toàn **SSRF** (IP private/loopback/link-local).
  - `429 Too Many Requests`: Vượt hạn mức quota API (ví dụ GSC URL Inspection 2.000 lượt/ngày/site).

---

## 1. Authentication (Laravel Sanctum)

### `POST /api/auth/register`
- **Request:** `{ "name": "Nguyen Minh Tuan", "email": "tuan@example.com", "password": "Password123!", "password_confirmation": "Password123!" }`
- **Response `201`:** `{ "user": { "id": 1, "name": "...", "email": "...", "role": "user" }, "token": "1|abc..." }`

### `POST /api/auth/login`
- **Request:** `{ "email": "tuan@example.com", "password": "Password123!" }`
- **Response `200`:** `{ "user": { ... }, "token": "2|xyz..." }`

### `GET /api/auth/me` & `POST /api/auth/logout`
- Trả thông tin user đang đăng nhập (`200`) hoặc thu hồi token hiện tại (`200`).

---

## 2. Quản lý Website (`My Projects`)

### `GET /api/websites`
- **Response `200`:**
```json
{
  "data": [
    {
      "id": 1,
      "name": "ZKar Auto Commerce",
      "domain": "zkarauto.vn",
      "base_url": "https://zkarauto.vn",
      "description": "Website phụ kiện ô tô",
      "gsc_property_url": "sc-domain:zkarauto.vn",
      "gsc_verified": false,
      "latest_seo_score": 84,
      "total_pages": 120,
      "indexed_pages": 98,
      "last_audit_at": "2026-12-26T10:00:00Z"
    }
  ]
}
```

### `POST /api/websites` | `PUT /api/websites/{id}` | `DELETE /api/websites/{id}`
- **Request (`POST/PUT`):** `{ "name": "ZKar Auto", "base_url": "https://zkarauto.vn", "description": "..." }`
- **Kiểm tra an toàn:** Bắt buộc `http://` hoặc `https://`, phân giải DNS và từ chối (`422`) nếu trỏ tới IP nội bộ (`127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `::1`).

---

## 3. Cơ chế Job bất đồng bộ & Polling

Mọi tác vụ nặng (PageSpeed, Content Audit URL, Technical Crawler) đều trả về **`202 Accepted`** ngay lập tức:
```json
{
  "job_id": "9d8a12b4-5c32-4e11-9876-1234567890ab",
  "job_type": "pagespeed",
  "status": "pending",
  "progress_pct": 0
}
```

### `GET /api/jobs/{jobId}`
- **Response `200`:**
```json
{
  "job_id": "9d8a12b4-5c32-4e11-9876-1234567890ab",
  "job_type": "pagespeed",
  "status": "done",
  "progress_pct": 100,
  "error_log": null,
  "started_at": "2026-12-26T10:01:00Z",
  "finished_at": "2026-12-26T10:01:14Z"
}
```
- `status`: `pending` | `running` | `done` | `failed`.

---

## 4. PageSpeed Analyzer (Google PSI API v5)

### `POST /api/websites/{id}/pagespeed`
- **Request:** `{ "target_url": "https://zkarauto.vn/", "strategy": "mobile" }` (`mobile` | `desktop`)
- **Response `202`:** Trả `job_id` (đẩy qua Redis Queue, có cache Redis TTL 6 giờ).

### `GET /api/websites/{id}/pagespeed?strategy=mobile`
- **Response `200`:**
```json
{
  "data": {
    "target_url": "https://zkarauto.vn/",
    "strategy": "mobile",
    "perf_score": 76,
    "accessibility_score": 88,
    "best_practices_score": 92,
    "seo_score": 91,
    "lcp_ms": 2700,
    "inp_ms": 180,
    "cls": 0.06,
    "fcp_ms": 1900,
    "ttfb_ms": 680,
    "opportunities": [
      { "id": "uses-optimized-images", "title": "Optimize Images", "savings_ms": 1150 }
    ],
    "created_at": "2026-12-26T10:01:14Z"
  }
}
```

---

## 5. Content SEO Audit & Technical Crawler

### `POST /api/websites/{id}/content-audit`
- **Request:** `{ "target_url": "https://zkarauto.vn/phu-kien-o-to", "target_keyword": "phụ kiện ô tô" }`
- **Response `202`:** Trả `job_id`.

### `POST /api/websites/{id}/technical-audit`
- **Request:** `{ "max_depth": 2, "max_pages": 100 }`
- **Response `202`:** Trả `job_id`.

### `GET /api/websites/{id}/technical-audit?severity=critical&check_group=Broken%20Links`
- **Response `200`:** Danh sách `crawled_pages` và `broken_links` đã lưu.

---

## 6. Google Search Console & Index Checker

### `GET /api/auth/gsc/redirect` & `GET /api/auth/gsc/callback`
- Điều hướng OAuth 2.0 với scope `https://www.googleapis.com/auth/webmasters.readonly`, lưu token mã hóa vào `oauth_connections`.

### `POST /api/websites/{id}/index-checks`
- **Request:** `{ "urls": ["https://zkarauto.vn/", "https://zkarauto.vn/phu-kien-o-to"] }`
- **Response `200`:** Kết quả từ `urlInspection.index.inspect` (kiểm tra Quota Guard 2.000 lượt/ngày/site trước khi gọi Google).

---

## 7. Keyword Research, Rank Tracker & Overview/Reports

- `GET /api/websites/{id}/keywords` | `POST /api/websites/{id}/keywords` | `DELETE /api/keywords/{keywordId}`
- `GET /api/keywords/{keywordId}/rankings` (trả mảng lịch sử `{ checked_date, position, ranked_url }`)
- `GET /api/websites/{id}/overview?range=30d` (tổng hợp KPI + chart series)
- `GET /api/websites/{id}/reports?type=overview` (trả dữ liệu tổng hợp báo cáo)

---

## 8. Hợp đồng nội bộ Laravel ↔ Python SEO Engine (`seo-engine`)

Header nội bộ bắt buộc: `X-Internal-Secret: <INTERNAL_ENGINE_SECRET>`

### `POST http://127.0.0.1:8001/internal/onpage-audit`
- **Request:** `{ "target_url": "https://zkarauto.vn/phu-kien-o-to", "target_keyword": "phụ kiện ô tô" }`
- **Response `200`:**
```json
{
  "url": "https://zkarauto.vn/phu-kien-o-to",
  "http_status": 200,
  "title": "...",
  "meta_description": "...",
  "h1": "...",
  "canonical_url": "...",
  "word_count": 780,
  "seo_score": 84,
  "issues": [
    { "code": "MISSING_ALT", "severity": "warning", "message": "1 ảnh thiếu thuộc tính alt" }
  ]
}
```

### `POST http://127.0.0.1:8001/internal/crawl`
- **Request:** `{ "base_url": "https://zkarauto.vn", "max_depth": 2, "max_pages": 100 }`
- **Response `200`:** Trả `pages[]`, `broken_links[]`, `technical_checks` (`robots_txt`, `sitemap_xml`, `redirects`).
