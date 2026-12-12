"""Pronunciation-aware syllable segmentation and stress analysis for BLOOM_WORDS."""

import re
from typing import Any

_VOWELS = set("aeiouy")

# Curated dictionary mapping lowercase English words -> (syllables, stressed_index)
# Covers irregular pronunciations, silent letters, and common academic vocabulary.
_VERIFIED_PATTERNS: dict[str, tuple[list[str], int]] = {
    "beautiful": (["beau", "ti", "ful"], 0),
    "beauty": (["beau", "ty"], 0),
    "beautifully": (["beau", "ti", "ful", "ly"], 0),
    "colonel": (["colo", "nel"], 0),
    "wednesday": (["wednes", "day"], 0),
    "february": (["feb", "ru", "ar", "y"], 0),
    "rhythm": (["rhythm"], 0),
    "choir": (["choir"], 0),
    "queue": (["queue"], 0),
    "pharaoh": (["phar", "aoh"], 0),
    "psychology": (["psy", "chol", "o", "gy"], 1),
    "knowledge": (["knowl", "edge"], 0),
    "subtle": (["sub", "tle"], 0),
    "island": (["is", "land"], 0),
    "knight": (["knight"], 0),
    "foreign": (["for", "eign"], 0),
    "receive": (["re", "ceive"], 1),
    "definitely": (["def", "i", "nite", "ly"], 0),
    "necessary": (["nec", "es", "sar", "y"], 0),
    "separate": (["sep", "a", "rate"], 0),
    "because": (["be", "cause"], 1),
    "people": (["peo", "ple"], 0),
    "water": (["wa", "ter"], 0),
    "enough": (["e", "nough"], 1),
    "through": (["through"], 0),
    "thought": (["thought"], 0),
    "though": (["though"], 0),
    "tongue": (["tongue"], 0),
    "bologna": (["bo", "lo", "gna"], 1),
    "entrepreneur": (["en", "tre", "pre", "neur"], 3),
    "onomatopoeia": (["on", "o", "mat", "o", "poe", "ia"], 4),
    "photosynthesis": (["pho", "to", "syn", "the", "sis"], 2),
    "comprehension": (["com", "pre", "hen", "sion"], 2),
    "ecosystem": (["ec", "o", "sys", "tem"], 0),
    "dyslexia": (["dys", "lex", "i", "a"], 1),
    "chlorophyll": (["chlo", "ro", "phyll"], 0),
    "metamorphosis": (["met", "a", "mor", "pho", "sis"], 2),
    "biodiversity": (["bi", "o", "di", "ver", "si", "ty"], 3),
    "evaporation": (["e", "vap", "o", "ra", "tion"], 3),
    "condensation": (["con", "den", "sa", "tion"], 2),
    "precipitation": (["pre", "cip", "i", "ta", "tion"], 3),
    "respiration": (["res", "pi", "ra", "tion"], 2),
    "mitochondria": (["mi", "to", "chon", "dri", "a"], 2),
    "pronunciation": (["pro", "nun", "ci", "a", "tion"], 3),
    "vocabulary": (["vo", "cab", "u", "lar", "y"], 1),
    "algorithm": (["al", "go", "rithm"], 0),
    "accessibility": (["ac", "ces", "si", "bil", "i", "ty"], 3),
}

_COMMON_SUFFIX_RE = re.compile(
    r"(tion|sion|ment|ness|able|ible|less|ful|ing|ies|ous)$",
    re.IGNORECASE,
)


def _split_single_english_word(token: str) -> list[str]:
    cleaned = re.sub(r"[^a-zA-Z'-]", "", token)
    if not cleaned:
        return []
    lower = cleaned.lower()
    if lower in _VERIFIED_PATTERNS:
        return list(_VERIFIED_PATTERNS[lower][0])
    if len(cleaned) <= 3:
        return [cleaned]

    suffix_part: str | None = None
    stem = cleaned
    suffix_match = _COMMON_SUFFIX_RE.search(cleaned)
    if suffix_match and suffix_match.start() >= 2:
        stem = cleaned[: suffix_match.start()]
        suffix_part = cleaned[suffix_match.start() :]

    parts: list[str] = []
    current = ""
    i = 0
    while i < len(stem):
        ch = stem[i]
        current += ch
        is_vowel = ch.lower() in _VOWELS
        next_is_vowel = i + 1 < len(stem) and stem[i + 1].lower() in _VOWELS
        if is_vowel and not next_is_vowel and i + 2 < len(stem):
            remaining = stem[i + 1 :]
            if any(c.lower() in _VOWELS for c in remaining):
                if (
                    i + 2 < len(stem)
                    and stem[i + 1].lower() not in _VOWELS
                    and stem[i + 2].lower() not in _VOWELS
                ):
                    current += stem[i + 1]
                    i += 1
                parts.append(current)
                current = ""
        i += 1
    if current:
        if (
            parts
            and len(current) == 2
            and current.lower().endswith("e")
            and current[0].lower() not in _VOWELS
            and not current.lower().endswith("le")
            and suffix_part is None
        ):
            parts[-1] += current
        else:
            parts.append(current)

    if suffix_part:
        parts.append(suffix_part)

    merged: list[str] = []
    for piece in parts:
        has_vowel = any(c.lower() in _VOWELS for c in piece)
        if not has_vowel and merged:
            merged[-1] += piece
        else:
            merged.append(piece)

    return merged or [cleaned]


def _resolve_stressed_index(
    syllables: list[str],
    ai_stressed_syllable: str | None,
) -> tuple[str | None, int | None]:
    if not syllables:
        return None, None
    if len(syllables) == 1:
        return syllables[0], 0
    if ai_stressed_syllable:
        target = ai_stressed_syllable.strip().lower().strip("-· ")
        for idx, syl in enumerate(syllables):
            if syl.lower() == target:
                return syl, idx
        for idx, syl in enumerate(syllables):
            if target and (target in syl.lower() or syl.lower() in target):
                return syl, idx
    return None, None


def analyze_syllables(
    word_or_phrase: str,
    language: str = "English",
    *,
    ai_syllables: list[str] | None = None,
    ai_stressed_syllable: str | None = None,
) -> dict[str, Any]:
    """
    Analyze syllables for a word or short phrase.
    Prefers verified pronunciation-dictionary patterns, then validated AI syllable splits
    matching the exact target spelling, then English orthographic heuristics.
    """
    lang_norm = (language or "English").strip()
    tokens = [tok for tok in re.split(r"\s+", word_or_phrase.strip()) if tok]

    if lang_norm.lower() not in {"english", "en", "en-us", "en-gb"}:
        return {
            "syllables": tokens,
            "syllable_count": len(tokens),
            "segmented_display": " ".join(tokens),
            "stressed_syllable": None,
            "stressed_index": None,
            "is_approximation": True,
            "method": "whitespace_token_fallback",
            "pronunciation_guidance": (
                f"Automatic English syllable splitting is disabled for {lang_norm}."
            ),
            "limitation_note": (
                f"Syllable segmentation currently targets English; "
                f"words for {lang_norm} are shown unsplit."
            ),
        }

    # 1. Exact single-word lookup in verified pronunciation dictionary
    if len(tokens) == 1:
        cleaned_single = re.sub(r"[^a-zA-Z'-]", "", tokens[0]).lower()
        if cleaned_single in _VERIFIED_PATTERNS:
            dict_syls, stress_idx = _VERIFIED_PATTERNS[cleaned_single]
            segmented = " · ".join(dict_syls)
            stressed = dict_syls[stress_idx] if 0 <= stress_idx < len(dict_syls) else None
            return {
                "syllables": list(dict_syls),
                "syllable_count": len(dict_syls),
                "segmented_display": segmented,
                "stressed_syllable": stressed,
                "stressed_index": stress_idx,
                "is_approximation": True,
                "method": "pronunciation_lexicon",
                "pronunciation_guidance": (
                    f"Read smoothly in {len(dict_syls)} beat{'s' if len(dict_syls) != 1 else ''}: "
                    f"{segmented}"
                    + (f" (primary stress on '{stressed}')." if stressed else ".")
                ),
                "limitation_note": "Verified pronunciation-dictionary segmentation.",
            }

        # 2. Validated AI-assisted syllabification (only when spelling matches exact letters)
        if ai_syllables:
            ai_clean = [re.sub(r"[^a-zA-Z'-]", "", s).lower() for s in ai_syllables if s.strip()]
            if ai_clean and "".join(ai_clean) == cleaned_single:
                segmented = " · ".join(ai_clean)
                stressed, stress_idx = _resolve_stressed_index(ai_clean, ai_stressed_syllable)
                return {
                    "syllables": ai_clean,
                    "syllable_count": len(ai_clean),
                    "segmented_display": segmented,
                    "stressed_syllable": stressed,
                    "stressed_index": stress_idx,
                    "is_approximation": True,
                    "method": "ai_validated_syllables",
                    "pronunciation_guidance": (
                        f"Read smoothly in {len(ai_clean)} beat{'s' if len(ai_clean) != 1 else ''}: "
                        f"{segmented}"
                        + (f" (primary stress on '{stressed}')." if stressed else ".")
                    ),
                    "limitation_note": (
                        "Syllable breaks combine AI pronunciation alignment with spelling validation."
                    ),
                }

    # 3. Rule-based English orthographic heuristic fallback
    all_word_syllables: list[list[str]] = []
    for tok in tokens:
        syls = _split_single_english_word(tok)
        if syls:
            all_word_syllables.append(syls)

    flat_syllables = [s for group in all_word_syllables for s in group]
    segmented_display = " ".join(" · ".join(group) for group in all_word_syllables)
    count = len(flat_syllables)
    stressed, stress_idx = (
        _resolve_stressed_index(flat_syllables, ai_stressed_syllable)
        if len(tokens) == 1
        else (None, None)
    )
    guidance = (
        f"Read smoothly in {count} beat{'s' if count != 1 else ''}: {segmented_display}"
        + (f" (primary stress on '{stressed}')." if stressed else ".")
        if flat_syllables
        else "No alphabetic syllables detected."
    )

    return {
        "syllables": flat_syllables,
        "syllable_count": count,
        "segmented_display": segmented_display,
        "stressed_syllable": stressed,
        "stressed_index": stress_idx,
        "is_approximation": True,
        "method": "rule_based_english_heuristic",
        "pronunciation_guidance": guidance,
        "limitation_note": (
            "Syllable breaks are generated using rule-based English heuristics and are "
            "labeled as an approximation; spoken pronunciation uses BLOOM VOICE TTS."
        ),
    }


__all__ = ["analyze_syllables"]
