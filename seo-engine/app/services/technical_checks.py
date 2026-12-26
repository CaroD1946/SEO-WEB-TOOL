"""Technical SEO parser: robots.txt, sitemap.xml (lxml), HTTPS, redirects, canonical, noindex."""

from __future__ import annotations

from typing import Any, Optional
from urllib.parse import urlparse
from urllib.robotparser import RobotFileParser

import httpx
from lxml import etree

from app.security.ssrf import Resolver, SSRFError, safe_fetch

USER_AGENT = "SEO-Web-Tool-Bot/1.0"


def parse_robots_txt(robots_text: Optional[str], target_url: str) -> dict[str, Any]:
    """Parse robots.txt content using urllib.robotparser."""
    if robots_text is None:
        return {
            "exists": False,
            "allows_root": True,
            "allows_target": True,
            "sitemaps": [],
            "disallow_rules_count": 0,
        }

    rp = RobotFileParser()
    lines = robots_text.splitlines()
    rp.parse(lines)

    sitemaps: list[str] = []
    disallow_count = 0
    for line in lines:
        stripped = line.strip()
        lower = stripped.lower()
        if lower.startswith("sitemap:"):
            val = stripped.split(":", 1)[1].strip()
            if val:
                sitemaps.append(val)
        elif lower.startswith("disallow:"):
            val = stripped.split(":", 1)[1].strip()
            if val:
                disallow_count += 1

    parsed = urlparse(target_url)
    root_url = f"{parsed.scheme}://{parsed.netloc}/"
    return {
        "exists": True,
        "allows_root": rp.can_fetch(USER_AGENT, root_url),
        "allows_target": rp.can_fetch(USER_AGENT, target_url),
        "sitemaps": sitemaps,
        "disallow_rules_count": disallow_count,
    }


def parse_sitemap_xml(xml_content: Optional[str]) -> dict[str, Any]:
    """Parse sitemap.xml or sitemap index using lxml."""
    if not xml_content:
        return {
            "exists": False,
            "valid_xml": False,
            "type": None,
            "url_count": 0,
            "sample_urls": [],
            "error": None,
        }

    try:
        parser = etree.XMLParser(resolve_entities=False, no_network=True, recover=False)
        cleaned_xml = xml_content.lstrip("\ufeff").strip()
        root = etree.fromstring(cleaned_xml.encode("utf-8"), parser=parser)
    except (etree.XMLSyntaxError, ValueError) as exc:
        return {
            "exists": True,
            "valid_xml": False,
            "type": None,
            "url_count": 0,
            "sample_urls": [],
            "error": str(exc),
        }

    root_tag = etree.QName(root).localname.lower() if isinstance(root.tag, str) else ""
    locs: list[str] = []
    for elem in root.iter():
        if isinstance(elem.tag, str) and etree.QName(elem).localname.lower() == "loc" and elem.text:
            locs.append(elem.text.strip())

    sitemap_type = (
        "sitemapindex"
        if root_tag == "sitemapindex"
        else "urlset"
        if root_tag == "urlset"
        else root_tag or "unknown"
    )
    return {
        "exists": True,
        "valid_xml": True,
        "type": sitemap_type,
        "url_count": len(locs),
        "sample_urls": locs[:20],
        "error": None,
    }


def analyze_page_technical_signals(pages: list[dict[str, Any]]) -> dict[str, Any]:
    """Inspect crawled pages for redirect chains (301/302), canonical issues, and noindex."""
    redirect_chains: list[dict[str, Any]] = []
    canonical_issues: list[dict[str, str]] = []
    noindex_pages: list[str] = []

    for page in pages:
        url = page.get("url", "")
        final_url = page.get("final_url") or url
        redirects = page.get("redirects") or []
        if redirects:
            codes = [r.get("status_code") for r in redirects]
            has_301_or_302 = any(c in (301, 302) for c in codes)
            if has_301_or_302 or len(redirects) > 1:
                redirect_chains.append(
                    {
                        "url": url,
                        "final_url": final_url,
                        "hops": len(redirects),
                        "is_chain": len(redirects) > 1,
                        "status_codes": codes,
                        "steps": redirects,
                    }
                )

        canonical = page.get("canonical")
        if page.get("status_code") == 200:
            if not canonical:
                canonical_issues.append({"url": url, "issue": "missing_canonical"})
            else:
                cp = urlparse(canonical)
                up = urlparse(final_url)
                if cp.scheme and cp.netloc and up.netloc and cp.netloc.lower() != up.netloc.lower():
                    canonical_issues.append(
                        {
                            "url": url,
                            "issue": f"cross_domain_canonical:{canonical}",
                        }
                    )
                elif cp.scheme and cp.scheme.lower() != up.scheme.lower():
                    canonical_issues.append(
                        {
                            "url": url,
                            "issue": f"scheme_mismatch_canonical:{canonical}",
                        }
                    )

        meta_robots = (page.get("meta_robots") or "").lower()
        if "noindex" in meta_robots:
            noindex_pages.append(url)

    return {
        "redirect_chains": redirect_chains,
        "canonical_issues": canonical_issues,
        "noindex_pages": noindex_pages,
    }


async def run_technical_checks(
    start_url: str,
    *,
    pages: Optional[list[dict[str, Any]]] = None,
    client: Optional[httpx.AsyncClient] = None,
    resolver: Optional[Resolver] = None,
    timeout: float = 10.0,
    robots_text: Optional[str] = None,
    robots_status: Optional[int] = None,
) -> dict[str, Any]:
    """Run site-level technical SEO checks (robots, sitemap, HTTPS, redirects, canonical, noindex)."""
    parsed = urlparse(start_url)
    origin = f"{parsed.scheme}://{parsed.netloc}"
    https_enabled = parsed.scheme.lower() == "https"

    async def _execute(http_client: httpx.AsyncClient) -> dict[str, Any]:
        nonlocal robots_text, robots_status
        if robots_text is None and robots_status is None:
            try:
                r_resp, _ = await safe_fetch(
                    http_client,
                    f"{origin}/robots.txt",
                    resolver=resolver,
                    timeout=timeout,
                    headers={"User-Agent": USER_AGENT},
                )
                robots_status = r_resp.status_code
                robots_text = r_resp.text if r_resp.status_code == 200 else None
            except (SSRFError, httpx.HTTPError):
                robots_status = None
                robots_text = None

        robots_info = parse_robots_txt(robots_text, start_url)
        robots_info["status_code"] = robots_status

        sitemap_url = robots_info["sitemaps"][0] if robots_info["sitemaps"] else f"{origin}/sitemap.xml"
        sitemap_status: Optional[int] = None
        sitemap_xml: Optional[str] = None
        sitemap_error: Optional[str] = None
        try:
            s_resp, _ = await safe_fetch(
                http_client,
                sitemap_url,
                resolver=resolver,
                timeout=timeout,
                headers={"User-Agent": USER_AGENT},
            )
            sitemap_status = s_resp.status_code
            sitemap_xml = s_resp.text if s_resp.status_code == 200 else None
        except SSRFError as exc:
            sitemap_status = None
            sitemap_xml = None
            sitemap_error = f"SSRF blocked: {exc}"
        except httpx.HTTPError as exc:
            sitemap_status = None
            sitemap_xml = None
            sitemap_error = str(exc)

        sitemap_info = parse_sitemap_xml(sitemap_xml)
        sitemap_info["url"] = sitemap_url
        sitemap_info["status_code"] = sitemap_status
        if sitemap_error and not sitemap_info.get("error"):
            sitemap_info["error"] = sitemap_error

        page_signals = analyze_page_technical_signals(pages or [])

        return {
            "https": https_enabled,
            "robots_txt": robots_info,
            "sitemap_xml": sitemap_info,
            **page_signals,
        }

    if client is not None:
        return await _execute(client)
    async with httpx.AsyncClient() as owned_client:
        return await _execute(owned_client)
