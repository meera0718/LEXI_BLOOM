"""Text utilities for paragraph alignment and preview formatting in BLOOM_SIMPLIFY."""


def split_paragraphs(text: str) -> list[str]:
    return [p.strip() for p in text.replace("\r\n", "\n").split("\n\n") if p.strip()]


def make_preview(text: str, max_len: int = 160) -> str:
    compact = " ".join(text.split())
    if len(compact) <= max_len:
        return compact
    return compact[: max_len - 3].rstrip() + "..."


__all__ = ["make_preview", "split_paragraphs"]
