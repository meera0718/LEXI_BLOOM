"""Text inspection and normalization helper functions."""

import re

_ALNUM_PATTERN = re.compile(r"[A-Za-z0-9]")


def count_meaningful_chars(text: str) -> int:
    """Count alphanumeric characters to distinguish real text from whitespace/noise."""
    return len(_ALNUM_PATTERN.findall(text))


def looks_like_binary_bytes(data: bytes) -> bool:
    """Detect binary payloads disguised as plain text."""
    if not data:
        return False
    if data.startswith((b"\xff\xfe", b"\xfe\xff")):
        try:
            decoded = data[:8192].decode("utf-16")
            if "\x00" in decoded:
                return True
            ctrl = sum(1 for ch in decoded if ord(ch) < 32 and ch not in ("\t", "\n", "\r"))
            return (ctrl / max(len(decoded), 1)) > 0.05
        except UnicodeDecodeError:
            return True
    if b"\x00" in data:
        return True
    sample = data[:8192]
    control_count = sum(
        1 for b in sample if b < 32 and b not in (9, 10, 13)  # tab, LF, CR
    )
    return (control_count / max(len(sample), 1)) > 0.05


def make_section_id(prefix: str, index: int) -> str:
    return f"{prefix}-{index}"


__all__ = ["count_meaningful_chars", "looks_like_binary_bytes", "make_section_id"]
