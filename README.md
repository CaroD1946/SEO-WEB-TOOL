# SEO Management & Intelligence Platform

Nền tảng quản trị, kiểm tra và tối ưu SEO website toàn diện (Full-stack Real Mode) sử dụng dữ liệu thực từ **Google PageSpeed Insights v5**, **Google Search Console**, **Google Suggest**, **Serper.dev Google SERP** và **Python FastAPI Crawler**.

## 1. Kiến trúc hệ thống

- **Frontend (`/src`):** React 19 + TypeScript + Vite + Tailwind CSS v4 + Apache ECharts (Deploy trên **Vercel**).
- **Backend API (`/backend`):** Laravel 12 + Sanctum + Queue + PostgreSQL (Deploy trên **Render**).
- **SEO Processing Engine (`/seo-engine`):** Python 3.11 + FastAPI + HTTPX + BeautifulSoup4 + lxml (Deploy trên **Render**).

## 2. Các chức năng chính

1. **Google SEO Checker (`/seo-checker` & `/`):** Nhập URL + Focus Keyword để chấm điểm SEO Google (0–100), kiểm tra Lighthouse SEO checklist, Core Web Vitals, On-Page và Indexability không cần đăng nhập.
2. **PageSpeed Analyzer (`/pagespeed`):** Đo điểm Performance, Accessibility, Best Practices, SEO và 5 chỉ số Core Web Vitals (LCP, INP, CLS, FCP, TTFB) theo Mobile/Desktop qua Google PSI v5.
3. **Index Checker (`/index-checker`):** Kiểm tra khả năng lập chỉ mục (HTTP status, `robots.txt`, `meta noindex`, `canonical`, `site:` Google Search) và kết nối **Google Search Console URL Inspection API** (OAuth 2.0).
4. **Rank Tracker (`/rank-tracker`):** Kiểm tra thứ hạng Top 100 Google Search thật qua Serper.dev và lưu lịch sử biến động theo dự án vào PostgreSQL.
5. **Keyword Research (`/keyword-research`):** Gợi ý từ khóa realtime từ **Google Autocomplete / Suggest** theo quốc gia và ngôn ngữ, phân nhóm Search Intent và xuất CSV.
6. **Content Audit (`/content-audit`):** Phân tích SEO On-Page từ URL thật qua Python SEO Engine hoặc kiểm tra trực tiếp HTML/Văn bản.
7. **Technical SEO Audit (`/technical-audit`):** Crawler BFS thu thập liên kết nội bộ, phát hiện Broken Links (404/500), kiểm tra `robots.txt`, `sitemap.xml`, HTTPS, redirect chains và canonical.
8. **Competitor Analysis (`/competitors`):** So sánh đối đầu hiệu suất Lighthouse và thứ hạng từ khóa Google giữa website của bạn và đối thủ.
9. **My Projects, SEO Reports & Settings:** Quản lý nhiều website trên PostgreSQL, tổng hợp & xuất báo cáo CSV/PDF, kéo Search Analytics thật từ GSC.

## 3. Chạy phát triển cục bộ (Local Development)

```bash
# 1. Database PostgreSQL & Redis (Docker)
docker compose up -d

# 2. Backend Laravel API
cd backend
composer install
php artisan migrate --seed
php artisan serve --port=8000
php artisan queue:work

# 3. Python SEO Engine
cd ../seo-engine
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8001

# 4. Frontend React
cd ..
npm install
npm run dev
```

## 4. Kiểm thử tự động

```bash
# Frontend TypeScript & Production Build
npm run build

# Backend Laravel Feature & Unit Tests
cd backend && php artisan test

# Python SEO Engine Tests
cd seo-engine && pytest tests/test_seo_engine.py -q
```
