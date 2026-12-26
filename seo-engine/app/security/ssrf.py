"""SSRF guard: validates URLs, resolved IPs, DNS timeouts, and redirect targets."""

from __future__ import annotations

import asyncio
import ipaddress
import socket
from typing import Callable, Optional
from urllib.parse import urljoin, urlparse

import httpx

ALLOWED_SCHEMES = {"http", "https"}
BLOCKED_HOSTNAMES = {
    "localhost",
    "localhost.localdomain",
    "metadata.google.internal",
    "metadata.goog",
}

IPAddress = ipaddress.IPv4Address | ipaddress.IPv6Address
Resolver = Callable[[str, int | None], list[IPAddress]]


class SSRFError(ValueError):
    """Raised when a URL resolves to a forbidden or unsafe destination."""


class RedirectLimitError(ValueError):
    """Raised when a redirect loop or maximum redirect count is reached."""


def _is_forbidden_ip(ip: IPAddress) -> bool:
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped is not None:
        ip = ip.ipv4_mapped
    return (
        not ip.is_global
        or ip.is_private
        or ip.is_loopback
        or ip.is_link_local
        or ip.is_multicast
        or ip.is_reserved
        or ip.is_unspecified
    )


def default_resolver(hostname: str, port: int | None = None) -> list[IPAddress]:
    try:
        infos = socket.getaddrinfo(hostname, port or 0, proto=socket.IPPROTO_TCP)
    except socket.gaierror as exc:
        raise SSRFError(f"DNS resolution failed for host '{hostname}': {exc}") from exc

    ips: list[IPAddress] = []
    for info in infos:
        addr = info[4][0].split("%", 1)[0]
        ips.append(ipaddress.ip_address(addr))
    if not ips:
        raise SSRFError(f"No IP addresses resolved for host '{hostname}'")
    return ips


def validate_url(
    url: str,
    resolver: Optional[Resolver] = None,
    allow_dns_check: bool = True,
) -> str:
    """Validate URL scheme, control chars, hostname, literal IP, and DNS-resolved IPs."""
    if not url or not isinstance(url, str):
        raise SSRFError("URL must be a non-empty string")

    raw = url.strip()
    if any(ord(ch) < 32 or ord(ch) == 127 for ch in raw):
        raise SSRFError("URL contains forbidden control characters")

    parsed = urlparse(raw)
    if parsed.scheme.lower() not in ALLOWED_SCHEMES:
        raise SSRFError(f"Blocked URL scheme: '{parsed.scheme}'")

    hostname = (parsed.hostname or "").strip().lower().rstrip(".")
    if not hostname:
        raise SSRFError("URL is missing a hostname")

    if hostname in BLOCKED_HOSTNAMES or hostname.endswith(".localhost"):
        raise SSRFError(f"Blocked hostname: '{hostname}'")

    try:
        literal_ip = ipaddress.ip_address(hostname)
    except ValueError:
        literal_ip = None

    if literal_ip is not None:
        if _is_forbidden_ip(literal_ip):
            raise SSRFError(f"Blocked IP address: {literal_ip}")
        return raw

    if allow_dns_check:
        resolve_fn = resolver or default_resolver
        for ip in resolve_fn(hostname, parsed.port):
            if _is_forbidden_ip(ip):
                raise SSRFError(f"Host '{hostname}' resolves to blocked IP: {ip}")

    return raw


async def _validate_url_async(
    url: str,
    resolver: Optional[Resolver],
    timeout: float,
) -> str:
    """Run URL validation and DNS resolution off the event loop with a timeout."""
    if resolver is not None:
        return validate_url(url, resolver=resolver)
    try:
        return await asyncio.wait_for(
            asyncio.to_thread(validate_url, url, None, True),
            timeout=max(1.0, min(timeout, 5.0)),
        )
    except asyncio.TimeoutError as exc:
        raise SSRFError(f"DNS resolution timed out for URL '{url}'") from exc


async def safe_fetch(
    client: httpx.AsyncClient,
    url: str,
    *,
    max_redirects: int = 5,
    resolver: Optional[Resolver] = None,
    timeout: float = 10.0,
    headers: Optional[dict[str, str]] = None,
) -> tuple[httpx.Response, list[dict[str, str | int]]]:
    """Perform an HTTP GET while validating the initial URL, each redirect hop, and loops."""
    current_url = await _validate_url_async(url, resolver=resolver, timeout=timeout)
    redirects: list[dict[str, str | int]] = []
    seen_urls: set[str] = {current_url}

    for _ in range(max_redirects + 1):
        response = await client.get(
            current_url,
            follow_redirects=False,
            timeout=timeout,
            headers=headers,
        )
        if response.is_redirect and "location" in response.headers:
            next_url = urljoin(str(response.url), response.headers["location"])
            validated_next = await _validate_url_async(next_url, resolver=resolver, timeout=timeout)
            if validated_next in seen_urls:
                raise RedirectLimitError(f"Redirect loop detected at '{validated_next}'")
            seen_urls.add(validated_next)
            redirects.append(
                {
                    "status_code": response.status_code,
                    "from": str(response.url),
                    "to": validated_next,
                }
            )
            current_url = validated_next
            continue
        return response, redirects

    raise RedirectLimitError(f"Too many redirects (>{max_redirects}) for URL '{url}'")
