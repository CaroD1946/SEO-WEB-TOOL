"""FastAPI entrypoint for the Python SEO Engine."""

from __future__ import annotations

import html as html_lib
import os
from typing import Optional

import httpx
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field, field_validator

from app.security.ssrf import SSRFError
from app.services.crawler import crawl_site
from app.services.onpage_analyzer import analyze_html, analyze_url
from app.services.serp_provider import (
    check_serp_rank,
    google_suggest_keywords,
    suggest_keywords,
)
from app.services.technical_checks import run_technical_checks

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


class InternalContentAuditRequest(BaseModel):
    input_type: str = Field(default="url")
    target_url: Optional[str] = None
    url: Optional[str] = None
    html_content: Optional[str] = None
    html: Optional[str] = None
    raw_text: Optional[str] = None
    target_keyword: Optional[str] = None


class InternalTechnicalAuditRequest(BaseModel):
    base_url: Optional[str] = None
    url: Optional[str] = None
    max_depth: int = Field(default=2, ge=0, le=3)
    max_pages: int = Field(default=50, ge=1, le=200)
    respect_robots: bool = Field(default=True)
    include_technical: bool = Field(default=True)


class PublicSeoCheckRequest(BaseModel):
    url: str = Field(..., min_length=1)
    target_keyword: Optional[str] = None

    @field_validator("url")
    @classmethod
    def _validate_url_non_blank(cls, v: str) -> str:
        return _require_non_blank(v)


def _verify_internal_secret(x_internal_secret: Optional[str]) -> None:
    expected = os.environ.get("INTERNAL_ENGINE_SECRET", "").strip()
    if expected and x_internal_secret != expected:
        raise HTTPException(status_code=401, detail="Invalid internal engine secret")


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


@app.post("/internal/content-audit")
async def internal_content_audit(
    payload: InternalContentAuditRequest,
    x_internal_secret: Optional[str] = Header(default=None),
) -> dict:
    _verify_internal_secret(x_internal_secret)
    target_url = (payload.target_url or payload.url or "").strip() or "https://example.com"
    raw_html = payload.html_content if payload.html_content is not None else payload.html

    if payload.input_type == "text" or (raw_html is None and payload.raw_text is not None):
        escaped = html_lib.escape(payload.raw_text or "")
        wrapped = f"<html><head><title>Draft Content</title></head><body><p>{escaped}</p></body></html>"
        return analyze_html(wrapped, url=target_url, target_keyword=payload.target_keyword)

    if raw_html is not None:
        return analyze_html(raw_html, url=target_url, target_keyword=payload.target_keyword)

    if not (payload.target_url or payload.url):
        raise HTTPException(status_code=422, detail="target_url or html_content is required")

    try:
        return await analyze_url(target_url, target_keyword=payload.target_keyword)
    except SSRFError as exc:
        raise HTTPException(status_code=400, detail=f"Blocked unsafe URL: {exc}") from exc
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"Upstream fetch failed: {exc}") from exc


@app.post("/internal/technical-audit")
async def internal_technical_audit(
    payload: InternalTechnicalAuditRequest,
    x_internal_secret: Optional[str] = Header(default=None),
) -> dict:
    _verify_internal_secret(x_internal_secret)
    start_url = (payload.base_url or payload.url or "").strip()
    if not start_url:
        raise HTTPException(status_code=422, detail="base_url is required")

    try:
        return await crawl_site(
            start_url,
            max_depth=payload.max_depth,
            max_pages=min(payload.max_pages, 100),
            respect_robots=payload.respect_robots,
            include_technical=payload.include_technical,
        )
    except SSRFError as exc:
        raise HTTPException(status_code=400, detail=f"Blocked unsafe URL: {exc}") from exc
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"Crawl failed: {exc}") from exc


@app.post("/keywords/google-suggest")
async def keywords_google_suggest(payload: KeywordSuggestRequest) -> dict:
    try:
        return await google_suggest_keywords(
            payload.keyword,
            limit=payload.limit,
            language=payload.language,
            country=payload.country,
        )
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"Google Suggest error: {exc}") from exc


@app.post("/internal/google-suggest")
async def internal_google_suggest(
    payload: KeywordSuggestRequest,
    x_internal_secret: Optional[str] = Header(default=None),
) -> dict:
    _verify_internal_secret(x_internal_secret)
    try:
        return await google_suggest_keywords(
            payload.keyword,
            limit=payload.limit,
            language=payload.language,
            country=payload.country,
        )
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"Google Suggest error: {exc}") from exc


@app.post("/internal/serp-check")
async def internal_serp_check(
    payload: SerpCheckRequest,
    x_internal_secret: Optional[str] = Header(default=None),
) -> dict:
    _verify_internal_secret(x_internal_secret)
    try:
        return await check_serp_rank(
            payload.keyword,
            payload.domain,
            language=payload.language,
            country=payload.country,
            mode="live",
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"SERP provider error: {exc}") from exc


@app.post("/internal/public-seo-check")
async def internal_public_seo_check(
    payload: PublicSeoCheckRequest,
    x_internal_secret: Optional[str] = Header(default=None),
) -> dict:
    _verify_internal_secret(x_internal_secret)
    try:
        onpage = await analyze_url(payload.url, target_keyword=payload.target_keyword)
        page_summary = [
            {
                "url": onpage.get("url") or payload.url,
                "final_url": onpage.get("url") or payload.url,
                "status_code": onpage.get("http_status"),
                "redirects": onpage.get("redirects") or [],
                "canonical": onpage.get("canonical"),
                "meta_robots": onpage.get("meta_robots"),
            }
        ]
        technical = await run_technical_checks(onpage.get("url") or payload.url, pages=page_summary)
        return {
            "onpage": onpage,
            "technical": technical,
        }
    except SSRFError as exc:
        raise HTTPException(status_code=400, detail=f"Blocked unsafe URL: {exc}") from exc
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"Upstream fetch failed: {exc}") from exc

