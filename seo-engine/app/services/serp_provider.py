"""Keyword suggestion and SERP rank provider adapter (sandbox / live)."""

from __future__ import annotations

import hashlib
import os
from typing import Any, Optional

from urllib.parse import urlparse

import httpx

OUTSIDE_TOP_100 = "Ngoài Top 100"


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
    api_url = os.getenv("SERP_API_URL", "").strip()
    if not api_key or not api_url:
        raise RuntimeError(
            "SERP_PROVIDER_MODE=live requires SERP_API_KEY and SERP_API_URL environment variables."
        )
    if urlparse(api_url).scheme.lower() not in {"http", "https"} or not urlparse(api_url).netloc:
        raise RuntimeError("SERP_API_URL must be a valid HTTP/HTTPS URL.")
    return api_key, api_url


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


async def suggest_keywords(
    keyword: str,
    *,
    limit: int = 10,
    language: str = "vi",
    country: str = "vn",
    mode: Optional[str] = None,
) -> dict[str, Any]:
    """Return keyword suggestions with volume and difficulty (sandbox or live API)."""
    active_mode = (mode or get_provider_mode()).strip().lower()
    if active_mode == "sandbox":
        return _sandbox_suggest(keyword, limit, language, country)

    api_key, api_url = _get_live_config()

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
) -> dict[str, Any]:
    """Return domain rank (1-100 or 'Ngoài Top 100') for a keyword."""
    active_mode = (mode or get_provider_mode()).strip().lower()
    if active_mode == "sandbox":
        return _sandbox_serp_check(keyword, domain, language, country)

    api_key, api_url = _get_live_config()

    clean_domain = domain.strip().lower().removeprefix("https://").removeprefix("http://").strip("/")
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.get(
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
        position: int | str = raw_pos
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
