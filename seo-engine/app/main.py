"""FastAPI entrypoint for the Python SEO Engine."""

from __future__ import annotations

from typing import Optional

import httpx
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field, field_validator

from app.security.ssrf import SSRFError
from app.services.crawler import crawl_site
from app.services.onpage_analyzer import analyze_html, analyze_url
from app.services.serp_provider import check_serp_rank, suggest_keywords

app = FastAPI(title="SEO Web Tool - Python SEO Engine", version="0.1.0")


def _require_non_blank(value: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise ValueError("Field must not be empty or whitespace")
    return cleaned


class OnpageRequest(BaseModel):
    url: str = Field(..., min_length=1, description="Target HTTP/HTTPS URL")
    target_keyword: Optional[str] = Field(default=None, description="Optional focus keyword")
    html: Optional[str] = Field(default=None, description="Optional pre-fetched HTML content")

    @field_validator("url")
    @classmethod
    def _validate_url_non_blank(cls, v: str) -> str:
        return _require_non_blank(v)


class CrawlRequest(BaseModel):
    url: str = Field(..., min_length=1, description="Starting HTTP/HTTPS URL")
    max_depth: int = Field(default=2, ge=0, le=3)
    max_pages: int = Field(default=50, ge=1, le=100)
    respect_robots: bool = Field(default=True)
    include_technical: bool = Field(default=True)

    @field_validator("url")
    @classmethod
    def _validate_url_non_blank(cls, v: str) -> str:
        return _require_non_blank(v)


class KeywordSuggestRequest(BaseModel):
    keyword: str = Field(..., min_length=1)
    limit: int = Field(default=10, ge=1, le=50)
    language: str = Field(default="vi")
    country: str = Field(default="vn")

    @field_validator("keyword")
    @classmethod
    def _validate_keyword_non_blank(cls, v: str) -> str:
        return _require_non_blank(v)


class SerpCheckRequest(BaseModel):
    keyword: str = Field(..., min_length=1)
    domain: str = Field(..., min_length=1)
    language: str = Field(default="vi")
    country: str = Field(default="vn")

    @field_validator("keyword", "domain")
    @classmethod
    def _validate_fields_non_blank(cls, v: str) -> str:
        return _require_non_blank(v)


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/analyze/onpage")
async def analyze_onpage(payload: OnpageRequest) -> dict:
    if payload.html is not None:
        return analyze_html(
            payload.html,
            url=payload.url,
            target_keyword=payload.target_keyword,
        )
    try:
        return await analyze_url(payload.url, target_keyword=payload.target_keyword)
    except SSRFError as exc:
        raise HTTPException(status_code=400, detail=f"Blocked unsafe URL: {exc}") from exc
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"Upstream fetch failed: {exc}") from exc


@app.post("/crawl")
async def crawl(payload: CrawlRequest) -> dict:
    try:
        return await crawl_site(
            payload.url,
            max_depth=payload.max_depth,
            max_pages=payload.max_pages,
            respect_robots=payload.respect_robots,
            include_technical=payload.include_technical,
        )
    except SSRFError as exc:
        raise HTTPException(status_code=400, detail=f"Blocked unsafe URL: {exc}") from exc
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"Crawl failed: {exc}") from exc


@app.post("/keywords/suggest")
async def keywords_suggest(payload: KeywordSuggestRequest) -> dict:
    try:
        return await suggest_keywords(
            payload.keyword,
            limit=payload.limit,
            language=payload.language,
            country=payload.country,
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"SERP provider error: {exc}") from exc


@app.post("/serp/check")
async def serp_check(payload: SerpCheckRequest) -> dict:
    try:
        return await check_serp_rank(
            payload.keyword,
            payload.domain,
            language=payload.language,
            country=payload.country,
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"SERP provider error: {exc}") from exc

