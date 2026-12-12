"""Input and source provenance validators for BLOOM_CONNECT."""

import ipaddress
import re
import socket
from urllib.parse import urlparse

from BLOOM_CONNECT.backend.config import ConnectSettings
from BLOOM_CONNECT.backend.exceptions import (
    ConnectContentTooLargeError,
    InvalidConnectInputError,
)

_CONTROL_CHARS_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_DISALLOWED_SCHEMES = {
    "chrome",
    "chrome-extension",
    "edge",
    "about",
    "file",
    "javascript",
    "data",
    "view-source",
}


def validate_source_url(url: str) -> str:
    """Validate that a webpage source URL is strictly http or https."""
    cleaned = url.strip()
    if not cleaned or len(cleaned) > 2048:
        raise InvalidConnectInputError("Source URL must be between 1 and 2048 characters.")
    parsed = urlparse(cleaned)
    scheme = (parsed.scheme or "").lower()
    if scheme in _DISALLOWED_SCHEMES or scheme not in {"http", "https"}:
        raise InvalidConnectInputError(
            "Only http:// and https:// webpage URLs can be processed by BLOOM CONNECT."
        )
    if not parsed.netloc:
        raise InvalidConnectInputError("Source URL must include a valid host.")
    return cleaned


def sanitize_web_app_url(url: str) -> str:
    cleaned = url.strip().rstrip("/")
    parsed = urlparse(cleaned)
    if parsed.scheme.lower() not in {"http", "https"} or not parsed.netloc:
        raise InvalidConnectInputError(
            "Web application URL must be a valid http:// or https:// URL."
        )
    return cleaned


def validate_extracted_text(
    text: str,
    *,
    mode: str,
    settings: ConnectSettings,
) -> str:
    cleaned = _CONTROL_CHARS_RE.sub("", text).strip()
    if len(cleaned) < 15:
        raise InvalidConnectInputError(
            "Extracted content is too short (minimum 15 characters)."
        )
    max_len = (
        settings.max_selection_chars
        if mode == "selected_text"
        else settings.max_page_chars
    )
    if len(cleaned) > max_len:
        raise ConnectContentTooLargeError(
            f"Extracted {mode} content ({len(cleaned)} chars) exceeds maximum {max_len} characters."
        )
    return cleaned


def validate_public_fetch_url(url: str) -> str:
    """Validate that a server-fetched URL targets a public http(s) host (SSRF defense)."""
    cleaned = validate_source_url(url)
    parsed = urlparse(cleaned)
    host = (parsed.hostname or "").strip().lower()
    if (
        not host
        or host == "localhost"
        or host.endswith(".local")
        or host.endswith(".internal")
        or host.endswith(".localhost")
    ):
        raise InvalidConnectInputError(
            "Localhost or internal network URLs cannot be fetched by the server. Capture that tab directly using the Chrome extension."
        )

    try:
        ip_literal = ipaddress.ip_address(host)
    except ValueError:
        ip_literal = None

    def _is_disallowed_ip(ip: ipaddress.IPv4Address | ipaddress.IPv6Address) -> bool:
        return (
            ip.is_private
            or ip.is_loopback
            or ip.is_link_local
            or ip.is_reserved
            or ip.is_multicast
            or ip.is_unspecified
        )

    if ip_literal is not None:
        if _is_disallowed_ip(ip_literal):
            raise InvalidConnectInputError(
                "Private or loopback IP addresses cannot be fetched by the server."
            )
        return cleaned

    try:
        port = parsed.port or (443 if parsed.scheme.lower() == "https" else 80)
        infos = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
    except socket.gaierror as exc:
        raise InvalidConnectInputError(
            f"Could not resolve webpage hostname '{host}'."
        ) from exc

    for _fam, _type, _proto, _canon, sockaddr in infos:
        raw_ip = sockaddr[0].split("%")[0]
        try:
            resolved_ip = ipaddress.ip_address(raw_ip)
        except ValueError:
            continue
        if _is_disallowed_ip(resolved_ip):
            raise InvalidConnectInputError(
                "Webpage resolves to a non-public address and cannot be fetched by the server."
            )

    return cleaned


__all__ = [
    "sanitize_web_app_url",
    "validate_extracted_text",
    "validate_public_fetch_url",
    "validate_source_url",
]
