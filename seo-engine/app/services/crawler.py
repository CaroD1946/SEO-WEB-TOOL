"""Async BFS website crawler with SSRF guard, robots.txt support, and broken link detection."""

from __future__ import annotations

import asyncio
from collections import deque
from typing import Any, Optional
from urllib.parse import urldefrag, urljoin, urlparse
from urllib.robotparser import RobotFileParser

import httpx
from bs4 import BeautifulSoup

from app.security.ssrf import RedirectLimitError, Resolver, SSRFError, safe_fetch, validate_url
from app.services.technical_checks import run_technical_checks

USER_AGENT = "SEO-Web-Tool-Bot/1.0"


def normalize_url(url: str) -> str:
    clean, _ = urldefrag(url.strip())
    parsed = urlparse(clean)
    scheme = parsed.scheme.lower()
    host = (parsed.hostname or "").lower()
    if ":" in host and not host.startswith("["):
        host = f"[{host}]"
    port = parsed.port
    default_port = (scheme == "http" and port == 80) or (scheme == "https" and port == 443)
    netloc = f"{host}:{port}" if port and not default_port else host
    path = parsed.path or "/"
    if len(path) > 1 and path.endswith("/"):
        path = path.rstrip("/")
    query = f"?{parsed.query}" if parsed.query else ""
    return f"{scheme}://{netloc}{path}{query}"


def _is_internal(candidate: str, base_netloc: str) -> bool:
    parsed = urlparse(candidate)
    return parsed.scheme.lower() in {"http", "https"} and parsed.netloc.lower() == base_netloc


def _extract_links(html: str, current_url: str) -> list[str]:
    soup = BeautifulSoup(html or "", "lxml")
    links: list[str] = []
    for a in soup.find_all("a", href=True):
        href = (a.get("href") or "").strip()
        if not href or href.startswith(("#", "mailto:", "tel:", "javascript:")):
            continue
        absolute = urljoin(current_url, href)
        if urlparse(absolute).scheme.lower() in {"http", "https"}:
            links.append(normalize_url(absolute))
    return links


async def _load_robots_parser(
    client: httpx.AsyncClient,
    origin: str,
    *,
    resolver: Optional[Resolver],
    timeout: float,
) -> tuple[RobotFileParser, Optional[str], Optional[int]]:
    robots_url = f"{origin}/robots.txt"
    rp = RobotFileParser()
    rp.set_url(robots_url)
    try:
        resp, _ = await safe_fetch(
            client,
            robots_url,
            resolver=resolver,
            timeout=timeout,
            headers={"User-Agent": USER_AGENT},
        )
        if resp.status_code == 200:
            rp.parse(resp.text.splitlines())
            return rp, resp.text, resp.status_code
        rp.allow_all = True
        return rp, None, resp.status_code
    except (SSRFError, httpx.HTTPError):
        rp.allow_all = True
        return rp, None, None


async def _crawl_with_client(
    client: httpx.AsyncClient,
    start_url: str,
    *,
    max_depth: int,
    max_pages: int,
    timeout: float,
    concurrency: int,
    respect_robots: bool,
    include_technical: bool,
    resolver: Optional[Resolver],
) -> dict[str, Any]:
    validated_start = validate_url(start_url, resolver=resolver)
    normalized_start = normalize_url(validated_start)
    parsed_start = urlparse(normalized_start)
    origin = f"{parsed_start.scheme}://{parsed_start.netloc}"
    base_netloc = parsed_start.netloc.lower()

    robots_parser, robots_text, robots_status = await _load_robots_parser(
        client, origin, resolver=resolver, timeout=timeout
    )

    visited_urls: set[str] = {normalized_start}
    queue: deque[tuple[str, int]] = deque([(normalized_start, 0)])
    pages: list[dict[str, Any]] = []
    broken_links: list[dict[str, Any]] = []
    blocked_by_robots: list[str] = []
    blocked_by_ssrf: list[dict[str, str]] = []
    semaphore = asyncio.Semaphore(max(1, concurrency))

    async def fetch_one(target_url: str, depth: int) -> tuple[dict[str, Any], list[str]]:
        async with semaphore:
            if respect_robots and not robots_parser.can_fetch(USER_AGENT, target_url):
                blocked_by_robots.append(target_url)
                return {
                    "url": target_url,
                    "depth": depth,
                    "status_code": None,
                    "skipped": "robots.txt",
                    "links_found": 0,
                    "redirects": [],
                }, []

            try:
                resp, redirects = await safe_fetch(
                    client,
                    target_url,
                    resolver=resolver,
                    timeout=timeout,
                    headers={"User-Agent": USER_AGENT},
                )
            except RedirectLimitError as exc:
                broken_links.append({"url": target_url, "status_code": None, "reason": "redirect_loop", "depth": depth})
                return {
                    "url": target_url,
                    "depth": depth,
                    "status_code": None,
                    "error": str(exc),
                    "links_found": 0,
                    "redirects": [],
                }, []
            except SSRFError as exc:
                blocked_by_ssrf.append({"url": target_url, "reason": str(exc)})
                return {
                    "url": target_url,
                    "depth": depth,
                    "status_code": None,
                    "error": f"SSRF blocked: {exc}",
                    "links_found": 0,
                    "redirects": [],
                }, []
            except httpx.TimeoutException:
                broken_links.append({"url": target_url, "status_code": None, "reason": "timeout", "depth": depth})
                return {
                    "url": target_url,
                    "depth": depth,
                    "status_code": None,
                    "error": "timeout",
                    "links_found": 0,
                    "redirects": [],
                }, []
            except httpx.HTTPError as exc:
                broken_links.append({"url": target_url, "status_code": None, "reason": str(exc), "depth": depth})
                return {
                    "url": target_url,
                    "depth": depth,
                    "status_code": None,
                    "error": str(exc),
                    "links_found": 0,
                    "redirects": [],
                }, []

            content_type = (resp.headers.get("content-type") or "").lower()
            is_html = "text/html" in content_type or not content_type
            discovered: list[str] = []
            soup = BeautifulSoup(resp.text, "lxml") if is_html and resp.text else None
            canonical = None
            meta_robots = None
            title = ""

            if soup is not None:
                title_tag = soup.find("title")
                title = title_tag.get_text(strip=True) if title_tag else ""
                c_tag = soup.find(
                    "link",
                    attrs={"rel": lambda v: v and "canonical" in (v if isinstance(v, list) else [v])},
                )
                canonical = (c_tag.get("href") or "").strip() if c_tag else None
                r_tag = soup.find("meta", attrs={"name": lambda v: v and v.lower() == "robots"})
                meta_robots = (r_tag.get("content") or "").strip().lower() if r_tag else None
                discovered = _extract_links(resp.text, str(resp.url))

            if resp.status_code >= 400:
                broken_links.append(
                    {
                        "url": target_url,
                        "status_code": resp.status_code,
                        "reason": f"HTTP {resp.status_code}",
                        "depth": depth,
                    }
                )

            page_record: dict[str, Any] = {
                "url": target_url,
                "final_url": str(resp.url),
                "depth": depth,
                "status_code": resp.status_code,
                "title": title,
                "canonical": canonical,
                "meta_robots": meta_robots,
                "redirects": redirects,
                "links_found": len(discovered),
            }
            return page_record, discovered

    while queue and len(pages) < max_pages:
        batch: list[tuple[str, int]] = []
        remaining = max_pages - len(pages)
        while queue and len(batch) < min(concurrency, remaining):
            batch.append(queue.popleft())

        results = await asyncio.gather(*(fetch_one(u, d) for u, d in batch))
        for (_, depth), (record, discovered) in zip(batch, results):
            pages.append(record)
            if depth >= max_depth:
                continue
            for link in discovered:
                if not _is_internal(link, base_netloc):
                    continue
                if link in visited_urls:
                    continue
                if len(visited_urls) >= max_pages * 3:
                    continue
                visited_urls.add(link)
                queue.append((link, depth + 1))

    result: dict[str, Any] = {
        "start_url": normalized_start,
        "max_depth": max_depth,
        "max_pages": max_pages,
        "pages_crawled": len(pages),
        "pages_skipped_robots": len(blocked_by_robots),
        "visited_count": len(visited_urls),
        "broken_links_count": len(broken_links),
        "broken_links": broken_links,
        "blocked_by_robots": blocked_by_robots,
        "blocked_by_ssrf": blocked_by_ssrf,
        "pages": pages,
    }

    if include_technical:
        result["technical_checks"] = await run_technical_checks(
            normalized_start,
            pages=pages,
            client=client,
            resolver=resolver,
            timeout=timeout,
            robots_text=robots_text,
            robots_status=robots_status,
        )

    return result


async def crawl_site(
    start_url: str,
    *,
    max_depth: int = 2,
    max_pages: int = 50,
    timeout: float = 10.0,
    concurrency: int = 5,
    respect_robots: bool = True,
    include_technical: bool = True,
    client: Optional[httpx.AsyncClient] = None,
    resolver: Optional[Resolver] = None,
) -> dict[str, Any]:
    """Crawl a website via BFS starting from start_url."""
    max_depth = max(0, min(3, max_depth))
    max_pages = max(1, min(100, max_pages))

    if client is not None:
        return await _crawl_with_client(
            client,
            start_url,
            max_depth=max_depth,
            max_pages=max_pages,
            timeout=timeout,
            concurrency=concurrency,
            respect_robots=respect_robots,
            include_technical=include_technical,
            resolver=resolver,
        )

    async with httpx.AsyncClient() as owned_client:
        return await _crawl_with_client(
            owned_client,
            start_url,
            max_depth=max_depth,
            max_pages=max_pages,
            timeout=timeout,
            concurrency=concurrency,
            respect_robots=respect_robots,
            include_technical=include_technical,
            resolver=resolver,
        )
