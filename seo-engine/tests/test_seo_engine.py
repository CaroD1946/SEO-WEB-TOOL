"""Pytest suite for Python SEO Engine (Task 23)."""

from __future__ import annotations

import asyncio
import ipaddress
import sys
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.main import app
from app.security.ssrf import SSRFError, safe_fetch, validate_url
from app.services.crawler import crawl_site
from app.services.onpage_analyzer import analyze_html
from app.services.serp_provider import OUTSIDE_TOP_100, check_serp_rank, suggest_keywords
from app.services.technical_checks import (
    analyze_page_technical_signals,
    parse_robots_txt,
    parse_sitemap_xml,
)

client = TestClient(app)


def _public_resolver(hostname: str, port: int | None = None):
    return [ipaddress.ip_address("93.184.216.34")]


def _private_dns_resolver(hostname: str, port: int | None = None):
    return [ipaddress.ip_address("10.0.0.5")]


def test_health_endpoint():
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok"}


@pytest.mark.parametrize(
    "bad_url",
    [
        "http://localhost",
        "http://localhost:8000/admin",
        "http://127.0.0.1",
        "http://127.0.0.1:8080/internal",
        "http://169.254.169.254/latest/meta-data/",
        "http://10.0.0.1/secret",
        "http://172.16.0.1/secret",
        "http://172.31.255.255/",
        "http://192.168.1.1/",
        "http://100.64.0.1/",
        "http://198.18.0.1/",
        "http://[::1]/",
        "http://[::ffff:127.0.0.1]/",
        "http://[fe80::1]/",
        "http://0.0.0.0/",
        "http://public.example.com/\r\nX-Injected: 1",
        "file:///etc/passwd",
        "ftp://example.com/resource",
        "gopher://127.0.0.1:6379/_INFO",
    ],
)
def test_ssrf_blocks_unsafe_urls(bad_url: str):
    with pytest.raises(SSRFError):
        validate_url(bad_url, resolver=_public_resolver)


def test_ssrf_blocks_dns_resolving_to_private_ip():
    with pytest.raises(SSRFError):
        validate_url("https://evil.example.com/", resolver=_private_dns_resolver)


def test_ssrf_blocks_redirect_to_internal_metadata():
    def handler(request: httpx.Request) -> httpx.Response:
        if str(request.url) == "https://public.example.com/start":
            return httpx.Response(302, headers={"Location": "http://169.254.169.254/latest/meta-data/"})
        return httpx.Response(200, text="should not reach")

    async def _run():
        transport = httpx.MockTransport(handler)
        async with httpx.AsyncClient(transport=transport) as http_client:
            with pytest.raises(SSRFError):
                await safe_fetch(
                    http_client,
                    "https://public.example.com/start",
                    resolver=_public_resolver,
                )

    asyncio.run(_run())


def test_api_rejects_ssrf_urls():
    r1 = client.post("/analyze/onpage", json={"url": "http://127.0.0.1"})
    assert r1.status_code == 400
    r2 = client.post("/crawl", json={"url": "http://169.254.169.254/latest/meta-data/"})
    assert r2.status_code == 400


def test_onpage_analyzer_metrics_and_severities():
    sample_html = """
    <html lang="vi">
    <head>
      <title>SEO</title>
      <meta name="robots" content="noindex, follow">
    </head>
    <body>
      <nav>navsecret navlink</nav>
      <p>Nội dung ngắn không có thẻ H1.</p>
      <img src="banner.jpg">
      <img src="logo.jpg" alt="Logo công ty">
      <footer>footersecret copyright</footer>
    </body>
    </html>
    """
    result = analyze_html(sample_html, url="http://example.com/test", target_keyword="seo technical")
    assert result["criteria_checked"] >= 10
    assert 0 <= result["seo_score"] <= 100
    assert result["word_count"] > 0
    assert result["images"]["total"] == 2
    assert result["images"]["missing_alt_count"] == 1
    top_kws = [k["keyword"] for k in result["keyword_density"]["top_keywords"]]
    assert "navsecret" not in top_kws
    assert "footersecret" not in top_kws
    assert set(result["issues_summary"].keys()) == {"critical", "high", "medium", "low"}
    codes = {i["code"] for i in result["issues"]}
    assert "MISSING_H1" in codes
    assert "META_NOINDEX" in codes
    assert "NO_HTTPS" in codes
    assert "MISSING_META_DESCRIPTION" in codes
    assert "MISSING_CANONICAL" in codes
    assert "IMAGES_MISSING_ALT" in codes


def test_onpage_api_with_html_payload():
    filler = (
        "Website performance, crawlability, structured data, internal linking, "
        "mobile responsiveness, server headers, canonical consistency, and helpful "
        "editorial writing all contribute to sustainable organic search visibility. "
    ) * 16
    resp = client.post(
        "/analyze/onpage",
        json={
            "url": "https://example.com/guide",
            "target_keyword": "seo guide",
            "html": (
                "<html lang='en'><head>"
                "<title>Complete SEO Guide for Beginners and Developers</title>"
                "<meta name='description' content='Learn how to build a complete SEO guide covering technical audits, on-page optimization, crawling, sitemaps, and keyword research effectively.'>"
                "<link rel='canonical' href='https://example.com/guide'>"
                "<meta name='viewport' content='width=device-width, initial-scale=1'>"
                "<meta property='og:title' content='SEO Guide'>"
                "<meta property='og:description' content='Complete SEO Guide'>"
                "</head><body><h1>Complete SEO Guide</h1>"
                "<p>This seo guide explains core principles for modern teams. "
                "Follow this seo guide to audit pages reliably.</p>"
                f"<p>{filler}</p>"
                "<img src='ok.png' alt='SEO diagram'></body></html>"
            ),
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["seo_score"] >= 90
    assert data["images"]["missing_alt_count"] == 0


def test_crawler_prevents_loops_respects_robots_and_detects_404_and_technical():
    robots = "User-agent: *\nDisallow: /private\nSitemap: https://example.com/sitemap.xml\n"
    sitemap = (
        '<?xml version="1.0" encoding="UTF-8"?>'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
        "<url><loc>https://example.com/</loc></url>"
        "<url><loc>https://example.com/about</loc></url>"
        "</urlset>"
    )
    pages_map = {
        "https://example.com/": (
            200,
            "<html><head><title>Home</title><link rel='canonical' href='https://other.com/'></head>"
            "<body><a href='/about'>About</a><a href='/'>Self</a>"
            "<a href='/broken'>Broken</a><a href='/private/secret'>Private</a>"
            "<a href='/old'>Old</a><a href='/timeout'>Timeout</a></body></html>",
        ),
        "https://example.com/about": (
            200,
            "<html><head><title>About</title><meta name='robots' content='noindex'></head>"
            "<body><a href='/'>Back Home</a></body></html>",
        ),
        "https://example.com/broken": (404, "<html><body>Not found</body></html>"),
    }

    def handler(request: httpx.Request) -> httpx.Response:
        url = str(request.url)
        if url == "https://example.com/robots.txt":
            return httpx.Response(200, text=robots, headers={"content-type": "text/plain"})
        if url == "https://example.com/sitemap.xml":
            return httpx.Response(200, text=sitemap, headers={"content-type": "application/xml"})
        if url == "https://example.com/old":
            return httpx.Response(301, headers={"Location": "https://example.com/about"})
        if url == "https://example.com/timeout":
            raise httpx.ReadTimeout("request timed out", request=request)
        if url in pages_map:
            code, body = pages_map[url]
            return httpx.Response(code, text=body, headers={"content-type": "text/html"})
        return httpx.Response(404, text="missing", headers={"content-type": "text/html"})

    async def _run():
        transport = httpx.MockTransport(handler)
        async with httpx.AsyncClient(transport=transport) as http_client:
            return await crawl_site(
                "https://example.com/",
                max_depth=2,
                max_pages=20,
                respect_robots=True,
                include_technical=True,
                client=http_client,
                resolver=_public_resolver,
            )

    result = asyncio.run(_run())
    crawled_urls = [p["url"] for p in result["pages"]]
    assert len(crawled_urls) == len(set(crawled_urls))
    assert "https://example.com/private/secret" in result["blocked_by_robots"]
    broken_urls = {b["url"]: b for b in result["broken_links"]}
    assert "https://example.com/broken" in broken_urls
    assert broken_urls["https://example.com/broken"]["status_code"] == 404
    assert "https://example.com/timeout" in broken_urls
    assert broken_urls["https://example.com/timeout"]["reason"] == "timeout"

    tech = result["technical_checks"]
    assert tech["https"] is True
    assert tech["robots_txt"]["exists"] is True
    assert tech["sitemap_xml"]["valid_xml"] is True
    assert tech["sitemap_xml"]["url_count"] == 2
    assert "https://example.com/about" in tech["noindex_pages"]
    assert any(i["url"] == "https://example.com/" and "cross_domain" in i["issue"] for i in tech["canonical_issues"])
    assert any(rc["url"] == "https://example.com/old" and 301 in rc["status_codes"] for rc in tech["redirect_chains"])


def test_technical_parsers_edge_cases():
    robots = parse_robots_txt("User-agent: *\nDisallow: /admin\n", "https://example.com/admin")
    assert robots["exists"] is True
    assert robots["allows_target"] is False

    bad_xml = parse_sitemap_xml("<urlset><broken></urlset>")
    assert bad_xml["exists"] is True
    assert bad_xml["valid_xml"] is False

    signals = analyze_page_technical_signals(
        [
            {
                "url": "https://example.com/a",
                "final_url": "https://example.com/c",
                "status_code": 200,
                "canonical": None,
                "meta_robots": "noindex",
                "redirects": [
                    {"status_code": 301, "from": "https://example.com/a", "to": "https://example.com/b"},
                    {"status_code": 302, "from": "https://example.com/b", "to": "https://example.com/c"},
                ],
            }
        ]
    )
    assert signals["redirect_chains"][0]["is_chain"] is True
    assert signals["canonical_issues"][0]["issue"] == "missing_canonical"
    assert signals["noindex_pages"] == ["https://example.com/a"]


def test_serp_provider_sandbox_and_live_guard(monkeypatch):
    monkeypatch.delenv("SERP_PROVIDER_MODE", raising=False)
    sug = asyncio.run(suggest_keywords("seo technical", limit=5))
    assert sug["mode"] == "sandbox"
    assert len(sug["suggestions"]) == 5
    for item in sug["suggestions"]:
        assert {"keyword", "volume", "difficulty"} <= set(item.keys())

    rank = asyncio.run(check_serp_rank("seo technical", "example.com"))
    assert rank["mode"] == "sandbox"
    assert (isinstance(rank["position"], int) and 1 <= rank["position"] <= 100) or rank["position"] == OUTSIDE_TOP_100

    # API endpoints
    r_sug = client.post("/keywords/suggest", json={"keyword": "seo", "limit": 4})
    assert r_sug.status_code == 200 and len(r_sug.json()["suggestions"]) == 4
    r_rank = client.post("/serp/check", json={"keyword": "seo", "domain": "example.com"})
    assert r_rank.status_code == 200 and "position" in r_rank.json()

    # Live mode without API key must fail cleanly (503)
    monkeypatch.setenv("SERP_PROVIDER_MODE", "live")
    monkeypatch.delenv("SERP_API_KEY", raising=False)
    monkeypatch.delenv("SERP_API_URL", raising=False)
    r_live = client.post("/serp/check", json={"keyword": "seo", "domain": "example.com"})
    assert r_live.status_code == 503

    # Invalid SERP_PROVIDER_MODE must fail cleanly (503), not silently fall back
    monkeypatch.setenv("SERP_PROVIDER_MODE", "typo_mode")
    r_invalid = client.post("/keywords/suggest", json={"keyword": "seo"})
    assert r_invalid.status_code == 503


def test_api_rejects_blank_inputs():
    assert client.post("/analyze/onpage", json={"url": "   "}).status_code == 422
    assert client.post("/crawl", json={"url": "\t\n"}).status_code == 422
    assert client.post("/keywords/suggest", json={"keyword": "  "}).status_code == 422
    assert client.post("/serp/check", json={"keyword": "seo", "domain": "   "}).status_code == 422


def test_onpage_edge_cases():
    empty = analyze_html("", url="https://example.com/")
    assert empty["word_count"] == 0
    assert 0 <= empty["seo_score"] <= 100

    res = analyze_html(
        "<html><head><link rel='canonical' href='http://example.com/p'></head>"
        "<body><p>Learn c++ and optimize c++ code.</p></body></html>",
        url="https://example.com/p",
        target_keyword="c++",
        x_robots_tag="noindex, nofollow",
    )
    codes = {i["code"] for i in res["issues"]}
    assert "META_NOINDEX" in codes
    assert "CANONICAL_SCHEME_MISMATCH" in codes
    assert res["keyword_density"]["target_count"] == 2


def test_crawler_edge_cases_500_empty_loop_depth_and_port():
    def handler(request: httpx.Request) -> httpx.Response:
        url = str(request.url)
        if url == "https://example.com/robots.txt":
            return httpx.Response(200, text="User-agent: *\nSitemap: http://127.0.0.1/sitemap.xml\n")
        if url == "https://example.com/":
            return httpx.Response(
                200,
                text=(
                    "<html><body>"
                    "<a href='https://example.com:443/'>SelfPort</a>"
                    "<a href='/err500'>Err500</a>"
                    "<a href='/empty'>Empty</a>"
                    "<a href='/loop-a'>LoopA</a>"
                    "<a href='/d1'>D1</a>"
                    "</body></html>"
                ),
                headers={"content-type": "text/html"},
            )
        if url == "https://example.com/err500":
            return httpx.Response(500, text="Server error", headers={"content-type": "text/html"})
        if url == "https://example.com/empty":
            return httpx.Response(200, text="", headers={"content-type": "text/html"})
        if url == "https://example.com/loop-a":
            return httpx.Response(302, headers={"Location": "https://example.com/loop-b"})
        if url == "https://example.com/loop-b":
            return httpx.Response(302, headers={"Location": "https://example.com/loop-a"})
        if url == "https://example.com/d1":
            return httpx.Response(200, text="<a href='/d2'>D2</a>", headers={"content-type": "text/html"})
        if url == "https://example.com/d2":
            return httpx.Response(200, text="<p>too deep</p>", headers={"content-type": "text/html"})
        return httpx.Response(404, text="not found")

    async def _run():
        transport = httpx.MockTransport(handler)
        async with httpx.AsyncClient(transport=transport) as http_client:
            return await crawl_site(
                "https://example.com:443/",
                max_depth=1,
                max_pages=20,
                respect_robots=True,
                include_technical=True,
                client=http_client,
                resolver=_public_resolver,
            )

    result = asyncio.run(_run())
    crawled_urls = [p["url"] for p in result["pages"]]
    assert crawled_urls.count("https://example.com/") == 1
    assert "https://example.com/d1" in crawled_urls
    assert "https://example.com/d2" not in crawled_urls
    broken = {b["url"]: b for b in result["broken_links"]}
    assert broken["https://example.com/err500"]["status_code"] == 500
    assert broken["https://example.com/loop-a"]["reason"] == "redirect_loop"
    assert result["blocked_by_ssrf"] == []
    assert result["pages_skipped_robots"] == 0
    assert "SSRF blocked" in (result["technical_checks"]["sitemap_xml"]["error"] or "")


def test_technical_bom_sitemap_and_missing_robots_schema():
    missing_robots = parse_robots_txt(None, "https://example.com/page")
    assert missing_robots["exists"] is False
    assert missing_robots["allows_target"] is True

    bom_xml = (
        "\ufeff<?xml version='1.0' encoding='UTF-8'?>"
        "<urlset xmlns='http://www.sitemaps.org/schemas/sitemap/0.9'>"
        "<url><loc>https://example.com/a</loc></url></urlset>"
    )
    parsed = parse_sitemap_xml(bom_xml)
    assert parsed["valid_xml"] is True
    assert parsed["url_count"] == 1


def test_internal_content_audit_enforces_secret_and_handles_laravel_payload(monkeypatch):
    monkeypatch.setenv("INTERNAL_ENGINE_SECRET", "top-secret-123")
    client = TestClient(app)

    unauthorized = client.post(
        "/internal/content-audit",
        json={"input_type": "html", "html_content": "<h1>Hi</h1>", "target_url": "https://example.com"},
    )
    assert unauthorized.status_code == 401

    authorized = client.post(
        "/internal/content-audit",
        headers={"X-Internal-Secret": "top-secret-123"},
        json={
            "input_type": "html",
            "target_url": "https://example.com/post",
            "html_content": "<html><head><title>Laravel SEO Integration Guide</title><meta name='description' content='Detailed guide covering Laravel and Python integration cleanly.'></head><body><h1>SEO Integration</h1><p>Content text here.</p></body></html>",
            "target_keyword": "seo",
        },
    )
    assert authorized.status_code == 200
    body = authorized.json()
    assert body["url"] == "https://example.com/post"
    assert isinstance(body["seo_score"], int)
    assert body["title"]["text"] == "Laravel SEO Integration Guide"
    assert body["headings"]["h1"] == ["SEO Integration"]


def test_internal_technical_audit_validates_secret_and_blocks_ssrf(monkeypatch):
    monkeypatch.setenv("INTERNAL_ENGINE_SECRET", "top-secret-123")
    client = TestClient(app)

    res = client.post(
        "/internal/technical-audit",
        headers={"X-Internal-Secret": "top-secret-123"},
        json={"base_url": "http://127.0.0.1:8000", "max_pages": 10},
    )
    assert res.status_code == 400
    assert "Blocked unsafe URL" in res.json()["detail"]


def test_google_suggest_and_serper_live_integration(monkeypatch):
    from app.services.serp_provider import google_suggest_keywords

    def suggest_handler(request: httpx.Request) -> httpx.Response:
        q = request.url.params.get("q", "")
        return httpx.Response(200, json=[q, [q, f"{q} là gì", f"dịch vụ {q}"]])

    async def run_suggest():
        async with httpx.AsyncClient(transport=httpx.MockTransport(suggest_handler)) as c:
            return await google_suggest_keywords("seo website", limit=10, language="vi", country="vn", client=c)

    sug = asyncio.run(run_suggest())
    assert sug["source"] == "google_suggest"
    assert sug["metrics_available"] is False
    assert any(item["keyword"] == "seo website là gì" for item in sug["suggestions"])

    monkeypatch.setenv("SERP_PROVIDER_MODE", "live")
    monkeypatch.setenv("SERP_API_KEY", "serper-test-key")
    monkeypatch.delenv("SERP_API_URL", raising=False)

    def serper_handler(request: httpx.Request) -> httpx.Response:
        assert request.headers.get("X-API-KEY") == "serper-test-key"
        return httpx.Response(
            200,
            json={
                "organic": [
                    {"position": 1, "title": "Competitor", "link": "https://other.com/a", "snippet": "..."},
                    {"position": 4, "title": "Target Site", "link": "https://www.carodlibrary.id.vn/seo", "snippet": "Match"},
                ],
                "relatedSearches": [{"query": "seo audit"}],
            },
        )

    async def run_serp():
        async with httpx.AsyncClient(transport=httpx.MockTransport(serper_handler)) as c:
            return await check_serp_rank("seo web", "carodlibrary.id.vn", client=c)

    rank = asyncio.run(run_serp())
    assert rank["mode"] == "live"
    assert rank["provider"] == "serper.dev"
    assert rank["position"] == 4
    assert rank["in_top_100"] is True
    assert rank["matched_url"] == "https://www.carodlibrary.id.vn/seo"
    assert rank["related_searches"] == ["seo audit"]
