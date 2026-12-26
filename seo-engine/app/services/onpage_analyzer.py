"""On-page SEO analyzer using BeautifulSoup + lxml and SSRF-safe httpx."""

from __future__ import annotations

import re
from collections import Counter
from typing import Any, Optional
from urllib.parse import urlparse

import httpx
from bs4 import BeautifulSoup

from app.security.ssrf import Resolver, SSRFError, safe_fetch

SEVERITIES = ("critical", "high", "medium", "low")
SEVERITY_PENALTIES = {"critical": 20, "high": 12, "medium": 6, "low": 3}

WORD_RE = re.compile(r"[^\W\d_]+", re.UNICODE)
STOPWORDS = {
    "the", "and", "for", "that", "this", "with", "from", "are", "was", "were",
    "have", "has", "had", "not", "but", "you", "your", "all", "can", "will",
    "one", "our", "out", "use", "using", "into", "about", "more", "than",
    "của", "và", "các", "cho", "là", "trong", "với", "một", "những", "được",
    "có", "không", "này", "khi", "để", "từ", "về", "như", "đã", "trên",
}


def _issue(code: str, severity: str, message: str, recommendation: str) -> dict[str, str]:
    return {
        "code": code,
        "severity": severity,
        "message": message,
        "recommendation": recommendation,
    }


def _extract_visible_text(soup: BeautifulSoup) -> str:
    clone = BeautifulSoup(str(soup), "lxml")
    for tag in clone.find_all(["nav", "footer", "script", "style", "noscript", "svg", "iframe"]):
        tag.decompose()
    body = clone.body or clone
    return body.get_text(separator=" ", strip=True)


def _compute_keyword_density(text: str, target_keyword: Optional[str]) -> dict[str, Any]:
    tokens = [w.lower() for w in WORD_RE.findall(text)]
    total = len(tokens)
    meaningful = [t for t in tokens if len(t) >= 3 and t not in STOPWORDS]
    top_keywords = [
        {"keyword": kw, "count": cnt, "density_percent": round((cnt / total) * 100, 2) if total else 0.0}
        for kw, cnt in Counter(meaningful).most_common(10)
    ]

    result: dict[str, Any] = {
        "target_keyword": target_keyword,
        "target_count": 0,
        "target_density_percent": 0.0,
        "top_keywords": top_keywords,
    }

    if target_keyword and target_keyword.strip():
        kw = target_keyword.strip().lower()
        pattern = re.compile(r"(?:^|\W)" + re.escape(kw) + r"(?=\W|$)", re.IGNORECASE | re.UNICODE)
        occurrences = len(pattern.findall(text))
        kw_words = max(1, len(WORD_RE.findall(kw)))
        density = ((occurrences * kw_words) / total) * 100 if total else 0.0
        result["target_count"] = occurrences
        result["target_density_percent"] = round(density, 2)

    return result


def analyze_html(
    html: str,
    *,
    url: str = "",
    target_keyword: Optional[str] = None,
    x_robots_tag: Optional[str] = None,
) -> dict[str, Any]:
    """Analyze raw HTML and return SEO metrics, score (0-100), and categorized issues."""
    soup = BeautifulSoup(html or "", "lxml")
    issues: list[dict[str, str]] = []
    criteria_checked = 0

    # 1. Title
    criteria_checked += 1
    title_tag = soup.find("title")
    title = title_tag.get_text(strip=True) if title_tag else ""
    title_len = len(title)
    if not title:
        issues.append(_issue("MISSING_TITLE", "critical", "Thiếu thẻ <title>.", "Thêm thẻ <title> dài 30-60 ký tự."))
    elif title_len < 30:
        issues.append(_issue("TITLE_TOO_SHORT", "medium", f"Title quá ngắn ({title_len} ký tự).", "Mở rộng title lên 30-60 ký tự."))
    elif title_len > 60:
        issues.append(_issue("TITLE_TOO_LONG", "low", f"Title hơi dài ({title_len} ký tự).", "Rút gọn title xuống dưới 60 ký tự."))

    # 2. Meta description
    criteria_checked += 1
    meta_desc_tag = soup.find("meta", attrs={"name": re.compile(r"^description$", re.I)})
    meta_description = (meta_desc_tag.get("content") or "").strip() if meta_desc_tag else ""
    desc_len = len(meta_description)
    if not meta_description:
        issues.append(_issue("MISSING_META_DESCRIPTION", "high", "Thiếu meta description.", "Thêm meta description dài 120-160 ký tự."))
    elif desc_len < 120:
        issues.append(_issue("META_DESCRIPTION_SHORT", "medium", f"Meta description ngắn ({desc_len} ký tự).", "Viết mô tả dài 120-160 ký tự."))
    elif desc_len > 160:
        issues.append(_issue("META_DESCRIPTION_LONG", "low", f"Meta description dài ({desc_len} ký tự).", "Rút gọn xuống dưới 160 ký tự."))

    # 3. Headings H1-H6 & H1 rule
    criteria_checked += 1
    headings: dict[str, list[str]] = {}
    heading_order: list[int] = []
    for level in range(1, 7):
        tags = soup.find_all(f"h{level}")
        headings[f"h{level}"] = [t.get_text(" ", strip=True) for t in tags]
    for tag in soup.find_all(re.compile(r"^h[1-6]$")):
        heading_order.append(int(tag.name[1]))

    h1_list = headings["h1"]
    if len(h1_list) == 0:
        issues.append(_issue("MISSING_H1", "critical", "Không tìm thấy thẻ <h1>.", "Thêm đúng 1 thẻ <h1> mô tả chủ đề chính."))
    elif len(h1_list) > 1:
        issues.append(_issue("MULTIPLE_H1", "medium", f"Có {len(h1_list)} thẻ <h1>.", "Chỉ nên giữ 1 thẻ <h1> trên mỗi trang."))

    # 4. Heading hierarchy
    criteria_checked += 1
    skipped_levels = any(
        heading_order[i] - heading_order[i - 1] > 1 for i in range(1, len(heading_order))
    )
    if skipped_levels:
        issues.append(_issue("HEADING_HIERARCHY_SKIP", "low", "Cấu trúc heading bị nhảy cấp.", "Sắp xếp tuần tự H1 -> H2 -> H3..."))

    # 5. Canonical
    criteria_checked += 1
    canonical_tag = soup.find("link", attrs={"rel": lambda v: v and "canonical" in (v if isinstance(v, list) else [v])})
    canonical = (canonical_tag.get("href") or "").strip() if canonical_tag else ""
    if not canonical:
        issues.append(_issue("MISSING_CANONICAL", "medium", "Thiếu thẻ canonical.", "Thêm <link rel=\"canonical\" href=\"...\">."))
    elif url and urlparse(canonical).scheme in {"http", "https"} and urlparse(url).netloc:
        cp = urlparse(canonical)
        up = urlparse(url)
        if cp.netloc.lower() != up.netloc.lower():
            issues.append(_issue("CANONICAL_CROSS_DOMAIN", "high", "Canonical trỏ sang domain khác.", "Kiểm tra lại URL canonical."))
        elif up.scheme and cp.scheme.lower() != up.scheme.lower():
            issues.append(_issue("CANONICAL_SCHEME_MISMATCH", "medium", "Canonical khác giao thức (HTTP/HTTPS) với trang.", "Đồng bộ HTTPS cho canonical."))

    # 6. Images alt attributes
    criteria_checked += 1
    img_tags = soup.find_all("img")
    missing_alt = []
    for img in img_tags:
        alt = img.get("alt")
        if alt is None or not str(alt).strip():
            missing_alt.append(img.get("src") or "<no-src>")
    img_total = len(img_tags)
    alt_ratio = round(((img_total - len(missing_alt)) / img_total) * 100, 1) if img_total else 100.0
    if missing_alt:
        severity = "high" if len(missing_alt) >= 3 or (img_total and len(missing_alt) / img_total > 0.5) else "medium"
        issues.append(
            _issue(
                "IMAGES_MISSING_ALT",
                severity,
                f"{len(missing_alt)}/{img_total} ảnh thiếu thuộc tính alt.",
                "Bổ sung mô tả alt ngắn gọn chứa ngữ cảnh cho tất cả ảnh nội dung.",
            )
        )

    # 7. Word count (excluding nav/footer)
    criteria_checked += 1
    visible_text = _extract_visible_text(soup)
    word_count = len(WORD_RE.findall(visible_text))
    if word_count < 100:
        issues.append(_issue("VERY_THIN_CONTENT", "high", f"Nội dung rất ít ({word_count} từ).", "Bổ sung nội dung hữu ích tối thiểu 300 từ."))
    elif word_count < 300:
        issues.append(_issue("THIN_CONTENT", "medium", f"Nội dung còn mỏng ({word_count} từ).", "Mở rộng bài viết lên >= 300 từ."))

    # 8. Keyword density & placement
    criteria_checked += 1
    keyword_density = _compute_keyword_density(visible_text, target_keyword)
    if target_keyword and target_keyword.strip():
        kw_lower = target_keyword.strip().lower()
        density = keyword_density["target_density_percent"]
        if kw_lower not in title.lower():
            issues.append(_issue("KEYWORD_MISSING_TITLE", "high", "Từ khóa mục tiêu chưa có trong <title>.", "Chèn từ khóa mục tiêu vào title."))
        if not any(kw_lower in h.lower() for h in h1_list):
            issues.append(_issue("KEYWORD_MISSING_H1", "medium", "Từ khóa mục tiêu chưa có trong <h1>.", "Đưa từ khóa mục tiêu vào H1."))
        if kw_lower not in meta_description.lower():
            issues.append(_issue("KEYWORD_MISSING_META", "low", "Từ khóa mục tiêu chưa có trong meta description.", "Thêm từ khóa vào meta description."))
        if density == 0:
            issues.append(_issue("KEYWORD_MISSING_BODY", "high", "Từ khóa mục tiêu không xuất hiện trong nội dung.", "Sử dụng từ khóa tự nhiên trong nội dung."))
        elif density > 3.5:
            issues.append(_issue("KEYWORD_STUFFING", "medium", f"Mật độ từ khóa cao ({density}%).", "Giảm mật độ từ khóa xuống khoảng 0.5% - 2.5%."))

    # 9. HTTPS
    criteria_checked += 1
    if url and urlparse(url).scheme.lower() == "http":
        issues.append(_issue("NO_HTTPS", "critical", "Trang không sử dụng HTTPS.", "Bật SSL/TLS và chuyển hướng 301 từ HTTP sang HTTPS."))

    # 10. Meta viewport
    criteria_checked += 1
    viewport_tag = soup.find("meta", attrs={"name": re.compile(r"^viewport$", re.I)})
    has_viewport = bool(viewport_tag and viewport_tag.get("content"))
    if not has_viewport:
        issues.append(_issue("MISSING_VIEWPORT", "medium", "Thiếu thẻ meta viewport.", "Thêm <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">."))

    # 11. HTML lang attribute
    criteria_checked += 1
    html_tag = soup.find("html")
    lang = (html_tag.get("lang") or "").strip() if html_tag else ""
    if not lang:
        issues.append(_issue("MISSING_LANG", "low", "Thẻ <html> thiếu thuộc tính lang.", "Thêm thuộc tính lang (ví dụ lang=\"vi\" hoặc \"en\")."))

    # 12. Meta robots / X-Robots-Tag noindex
    criteria_checked += 1
    robots_tag = soup.find("meta", attrs={"name": re.compile(r"^robots$", re.I)})
    meta_robots = (robots_tag.get("content") or "").strip().lower() if robots_tag else ""
    header_robots = (x_robots_tag or "").strip().lower()
    if "noindex" in meta_robots or "noindex" in header_robots:
        issues.append(_issue("META_NOINDEX", "critical", "Trang đang gắn chỉ thị noindex (meta hoặc X-Robots-Tag).", "Gỡ noindex nếu muốn Google lập chỉ mục."))

    # 13. Open Graph basics
    criteria_checked += 1
    og_title = soup.find("meta", attrs={"property": "og:title"})
    og_desc = soup.find("meta", attrs={"property": "og:description"})
    if not (og_title and og_desc):
        issues.append(_issue("MISSING_OPEN_GRAPH", "low", "Thiếu thẻ Open Graph (og:title/og:description).", "Thêm thẻ Open Graph để hiển thị đẹp khi chia sẻ mạng xã hội."))

    # Score calculation (0-100)
    penalty = sum(SEVERITY_PENALTIES.get(item["severity"], 0) for item in issues)
    seo_score = max(0, min(100, 100 - penalty))

    severity_counts = {sev: 0 for sev in SEVERITIES}
    for item in issues:
        severity_counts[item["severity"]] += 1

    return {
        "url": url,
        "seo_score": seo_score,
        "criteria_checked": criteria_checked,
        "title": {"text": title, "length": title_len},
        "meta_description": {"text": meta_description, "length": desc_len},
        "headings": headings,
        "canonical": canonical or None,
        "lang": lang or None,
        "has_viewport": has_viewport,
        "meta_robots": meta_robots or None,
        "images": {
            "total": img_total,
            "missing_alt_count": len(missing_alt),
            "alt_coverage_percent": alt_ratio,
            "missing_alt_srcs": missing_alt[:50],
        },
        "word_count": word_count,
        "keyword_density": keyword_density,
        "issues_summary": severity_counts,
        "issues": issues,
    }


async def analyze_url(
    url: str,
    *,
    target_keyword: Optional[str] = None,
    client: Optional[httpx.AsyncClient] = None,
    resolver: Optional[Resolver] = None,
    timeout: float = 10.0,
) -> dict[str, Any]:
    """Fetch a URL safely (with SSRF protection) and perform on-page SEO analysis."""
    headers = {"User-Agent": "SEO-Web-Tool-Bot/1.0"}
    if client is not None:
        response, redirects = await safe_fetch(
            client, url, resolver=resolver, timeout=timeout, headers=headers
        )
    else:
        async with httpx.AsyncClient() as owned_client:
            response, redirects = await safe_fetch(
                owned_client, url, resolver=resolver, timeout=timeout, headers=headers
            )

    result = analyze_html(
        response.text,
        url=str(response.url),
        target_keyword=target_keyword,
        x_robots_tag=response.headers.get("x-robots-tag"),
    )
    result["http_status"] = response.status_code
    result["redirects"] = redirects
    return result
