"""Keyword suggestion and SERP rank provider adapter (sandbox / live)."""

from __future__ import annotations

import asyncio
import hashlib
import os
from typing import Any, Optional
from urllib.parse import urlparse

import httpx

OUTSIDE_TOP_100 = "Ngoài Top 100"
SERPER_SEARCH_URL = "https://google.serper.dev/search"
GOOGLE_SUGGEST_URL = "https://suggestqueries.google.com/complete/search"


def get_provider_mode() -> str:
    mode = os.getenv("SERP_PROVIDER_MODE", "sandbox").strip().lower()
    if not mode:
        return "sandbox"
    if mode not in {"sandbox", "live"}:
        raise RuntimeError(
            f"Invalid SERP_PROVIDER_MODE='{mode}'. Expected 'sandbox' or 'live'."
        )
    return mode


def _get_live_config() -> tuple[str, str]:
    api_key = os.getenv("SERP_API_KEY", "").strip()
    api_url = os.getenv("SERP_API_URL", "").strip() or SERPER_SEARCH_URL
    if not api_key:
        raise RuntimeError(
            "SERP_PROVIDER_MODE=live requires SERP_API_KEY (Serper.dev or compatible SERP API)."
        )
    parsed = urlparse(api_url)
    if parsed.scheme.lower() not in {"http", "https"} or not parsed.netloc:
        raise RuntimeError("SERP_API_URL must be a valid HTTP/HTTPS URL.")
    return api_key, api_url


def _classify_intent(keyword: str) -> str:
    lower = keyword.lower()
    if any(k in lower for k in ("mua", "giá", "báo giá", "thuê", "đăng ký", "buy", "price", "pricing", "order")):
        return "transactional"
    if any(k in lower for k in ("tốt nhất", "review", "so sánh", "top ", "dịch vụ", "công cụ", "best", "vs ", "tool")):
        return "commercial"
    if any(k in lower for k in ("đăng nhập", "login", "trang chủ", "official")):
        return "navigational"
    return "informational"


def _normalize_host(raw: str) -> str:
    cleaned = raw.strip().lower().removeprefix("https://").removeprefix("http://")
    host = cleaned.split("/", 1)[0].split(":", 1)[0]
    return host.removeprefix("www.")


def _domain_matches(candidate_url: str, target_domain: str) -> bool:
    host = _normalize_host(urlparse(candidate_url).netloc or candidate_url)
    target = _normalize_host(target_domain)
    if not host or not target:
        return False
    return host == target or host.endswith(f".{target}")


def _deterministic_int(seed: str, low: int, high: int) -> int:
    digest = hashlib.sha256(seed.encode("utf-8")).hexdigest()
    span = high - low + 1
    return low + (int(digest[:8], 16) % span)


def _sandbox_suggest(keyword: str, limit: int, language: str, country: str) -> dict[str, Any]:
    base = keyword.strip()
    templates = [
        f"{base}",
        f"{base} là gì",
        f"hướng dẫn {base}",
        f"công cụ {base}",
        f"dịch vụ {base}",
        f"{base} miễn phí",
        f"cách tối ưu {base}",
        f"báo giá {base}",
        f"{base} cho người mới",
        f"top {base} tốt nhất",
        f"kinh nghiệm {base}",
        f"{base} 2026",
    ]
    suggestions: list[dict[str, Any]] = []
    for idx, term in enumerate(templates[: max(1, min(limit, len(templates)))]):
        volume = _deterministic_int(f"vol:{term}:{country}", 200, 18000)
        difficulty = _deterministic_int(f"kd:{term}:{country}", 10, 88)
        intent = "informational" if idx in (1, 2, 6, 8, 10) else "commercial" if idx in (3, 4, 7, 9) else "transactional"
        suggestions.append(
            {
                "keyword": term,
                "volume": volume,
                "difficulty": difficulty,
                "intent": intent,
                "cpc_usd": round(_deterministic_int(f"cpc:{term}", 15, 350) / 100, 2),
            }
        )

    return {
        "mode": "sandbox",
        "seed_keyword": base,
        "language": language,
        "country": country,
        "total": len(suggestions),
        "suggestions": suggestions,
    }


def _sandbox_serp_check(keyword: str, domain: str, language: str, country: str) -> dict[str, Any]:
    clean_kw = keyword.strip()
    clean_domain = domain.strip().lower().removeprefix("https://").removeprefix("http://").strip("/")
    roll = _deterministic_int(f"rank:{clean_kw}:{clean_domain}:{country}", 1, 120)

    if roll <= 100:
        position: int | str = roll
        in_top_100 = True
        matched_url = f"https://{clean_domain}/{clean_kw.lower().replace(' ', '-')}"
    else:
        position = OUTSIDE_TOP_100
        in_top_100 = False
        matched_url = None

    top_results = [
        {
            "position": i,
            "domain": clean_domain if (in_top_100 and position == i) else f"competitor-{i}.example.com",
            "title": f"{clean_kw} - Kết quả Top {i}",
            "url": matched_url if (in_top_100 and position == i) else f"https://competitor-{i}.example.com/post",
        }
        for i in range(1, 11)
    ]

    return {
        "mode": "sandbox",
        "keyword": clean_kw,
        "domain": clean_domain,
        "language": language,
        "country": country,
        "position": position,
        "in_top_100": in_top_100,
        "matched_url": matched_url,
        "volume": _deterministic_int(f"vol:{clean_kw}:{country}", 200, 18000),
        "difficulty": _deterministic_int(f"kd:{clean_kw}:{country}", 10, 88),
        "top_results": top_results,
    }


async def google_suggest_keywords(
    keyword: str,
    *,
    limit: int = 20,
    language: str = "vi",
    country: str = "vn",
    client: Optional[httpx.AsyncClient] = None,
) -> dict[str, Any]:
    """Fetch real keyword suggestions directly from Google Autocomplete (no fake volume/CPC)."""
    base = keyword.strip()
    lang = (language or "vi").strip().lower()
    gl = (country or "vn").strip().lower()
    queries = (
        [base, f"{base} là gì", f"cách {base}", f"dịch vụ {base}", f"công cụ {base}"]
        if lang == "vi"
        else [base, f"what is {base}", f"how to {base}", f"best {base}", f"{base} tools"]
    )

    async def _fetch_one(http_client: httpx.AsyncClient, q: str) -> list[str]:
        resp = await http_client.get(
            GOOGLE_SUGGEST_URL,
            params={"client": "firefox", "hl": lang, "gl": gl, "q": q},
        )
        resp.raise_for_status()
        data = resp.json()
        if isinstance(data, list) and len(data) >= 2 and isinstance(data[1], list):
            return [str(item).strip() for item in data[1] if str(item).strip()]
        return []

    async def _run(http_client: httpx.AsyncClient) -> list[list[str]]:
        return await asyncio.gather(*(_fetch_one(http_client, q) for q in queries))

    if client is not None:
        batches = await _run(client)
    else:
        async with httpx.AsyncClient(timeout=10.0, headers={"User-Agent": "Mozilla/5.0"}) as owned_client:
            batches = await _run(owned_client)

    seen: set[str] = set()
    suggestions: list[dict[str, Any]] = []
    max_items = max(1, min(limit, 50))
    for batch in batches:
        for term in batch:
            key = term.lower()
            if key in seen:
                continue
            seen.add(key)
            suggestions.append(
                {
                    "keyword": term,
                    "intent": _classify_intent(term),
                    "volume": None,
                    "difficulty": None,
                    "cpc_usd": None,
                    "source": "google_suggest",
                }
            )
            if len(suggestions) >= max_items:
                break
        if len(suggestions) >= max_items:
            break

    return {
        "mode": "live",
        "source": "google_suggest",
        "metrics_available": False,
        "seed_keyword": base,
        "language": lang,
        "country": gl,
        "total": len(suggestions),
        "suggestions": suggestions,
    }


async def suggest_keywords(
    keyword: str,
    *,
    limit: int = 10,
    language: str = "vi",
    country: str = "vn",
    mode: Optional[str] = None,
) -> dict[str, Any]:
    """Return keyword suggestions (sandbox, Serper related/autocomplete, or Google Suggest)."""
    active_mode = (mode or get_provider_mode()).strip().lower()
    if active_mode == "sandbox":
        return _sandbox_suggest(keyword, limit, language, country)

    api_key, api_url = _get_live_config()
    if "serper.dev" in api_url:
        return await google_suggest_keywords(
            keyword,
            limit=limit,
            language=language,
            country=country,
        )

    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.get(
            api_url,
            params={
                "action": "keywords_suggest",
                "q": keyword,
                "limit": limit,
                "hl": language,
                "gl": country,
                "api_key": api_key,
            },
        )
        resp.raise_for_status()
        data = resp.json()

    return {
        "mode": "live",
        "seed_keyword": keyword.strip(),
        "language": language,
        "country": country,
        "total": len(data.get("suggestions", [])),
        "suggestions": data.get("suggestions", []),
    }


async def check_serp_rank(
    keyword: str,
    domain: str,
    *,
    language: str = "vi",
    country: str = "vn",
    mode: Optional[str] = None,
    client: Optional[httpx.AsyncClient] = None,
) -> dict[str, Any]:
    """Return real or sandbox Google rank (1-100 or 'Ngoài Top 100') for a keyword."""
    active_mode = (mode or get_provider_mode()).strip().lower()
    if active_mode == "sandbox":
        return _sandbox_serp_check(keyword, domain, language, country)

    api_key, api_url = _get_live_config()
    clean_domain = _normalize_host(domain)

    if "serper.dev" in api_url:
        payload = {
            "q": keyword.strip(),
            "gl": (country or "vn").strip().lower(),
            "hl": (language or "vi").strip().lower(),
            "num": 100,
        }
        headers = {"X-API-KEY": api_key, "Content-Type": "application/json"}
        if client is not None:
            resp = await client.post(api_url, json=payload, headers=headers)
        else:
            async with httpx.AsyncClient(timeout=20.0) as owned_client:
                resp = await owned_client.post(api_url, json=payload, headers=headers)
        resp.raise_for_status()
        data = resp.json()

        organic = data.get("organic") or []
        position: int | str = OUTSIDE_TOP_100
        in_top_100 = False
        matched_url: Optional[str] = None
        top_results: list[dict[str, Any]] = []

        for idx, item in enumerate(organic, start=1):
            link = str(item.get("link") or "")
            pos = int(item.get("position") or idx)
            if not in_top_100 and link and _domain_matches(link, clean_domain):
                position = pos if 1 <= pos <= 100 else idx
                in_top_100 = True
                matched_url = link
            if len(top_results) < 10:
                top_results.append(
                    {
                        "position": pos,
                        "domain": _normalize_host(urlparse(link).netloc) if link else "",
                        "title": item.get("title") or "",
                        "url": link,
                        "snippet": item.get("snippet") or "",
                    }
                )

        return {
            "mode": "live",
            "provider": "serper.dev",
            "keyword": keyword.strip(),
            "domain": clean_domain,
            "language": language,
            "country": country,
            "position": position,
            "in_top_100": in_top_100,
            "matched_url": matched_url,
            "volume": None,
            "difficulty": None,
            "top_results": top_results,
            "related_searches": [
                str(r.get("query") or "")
                for r in (data.get("relatedSearches") or [])
                if r.get("query")
            ],
        }

    async with httpx.AsyncClient(timeout=15.0) as owned_client:
        resp = await owned_client.get(
            api_url,
            params={
                "action": "serp_check",
                "q": keyword,
                "domain": clean_domain,
                "hl": language,
                "gl": country,
                "num": 100,
                "api_key": api_key,
            },
        )
        resp.raise_for_status()
        data = resp.json()

    raw_pos = data.get("position")
    if isinstance(raw_pos, int) and 1 <= raw_pos <= 100:
        position = raw_pos
        in_top_100 = True
    else:
        position = OUTSIDE_TOP_100
        in_top_100 = False

    return {
        "mode": "live",
        "keyword": keyword.strip(),
        "domain": clean_domain,
        "language": language,
        "country": country,
        "position": position,
        "in_top_100": in_top_100,
        "matched_url": data.get("matched_url"),
        "volume": data.get("volume"),
        "difficulty": data.get("difficulty"),
        "top_results": data.get("top_results", [])[:10],
    }
