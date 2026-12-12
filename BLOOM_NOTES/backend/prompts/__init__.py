"""Prompt builders for AI-assisted structured study note generation."""

from AI_ENGINE.safety import SAFETY_SYSTEM_PREAMBLE, wrap_untrusted_source_text
from BLOOM_NOTES.backend.types import NoteDetailLevel, NoteGenerationMode

_MODE_INSTRUCTIONS: dict[NoteGenerationMode, str] = {
    NoteGenerationMode.QUICK: (
        "MODE: QUICK NOTES — Concise bullet points capturing only core takeaways in plain language."
    ),
    NoteGenerationMode.DETAILED: (
        "MODE: DETAILED NOTES — Organized sections with headings, clear explanations, examples from the source, and technical terms explained."
    ),
    NoteGenerationMode.REVISION: (
        "MODE: REVISION NOTES — Exam-focused key concepts, definitions, cause-and-effect points, and quick check takeaways."
    ),
    NoteGenerationMode.CORNELL: (
        "MODE: CORNELL NOTES — Format content_html with three clearly labeled sections: "
        "<h2>Cue Questions & Keywords</h2> (bulleted prompts), "
        "<h2>Detailed Study Notes</h2> (structured explanation), and "
        "<h2>Summary</h2> (short plain-language synthesis)."
    ),
    NoteGenerationMode.QUESTION_BASED: (
        "MODE: QUESTION-BASED NOTES — Organize notes as active-recall questions (<h3>Question...</h3>) followed by clear factual explanations grounded in the source."
    ),
    NoteGenerationMode.STEP_BY_STEP: (
        "MODE: STEP-BY-STEP NOTES — Use ordered steps (<ol><li>...</li></ol>) describing processes, sequences, or workflows clearly."
    ),
    NoteGenerationMode.VISUAL_STRUCTURE: (
        "MODE: VISUAL-STRUCTURE NOTES — Organize text hierarchically with main topics, indented sub-topics, and explicit relationships ('-> leads to', 'includes', 'depends on')."
    ),
}

_DETAIL_INSTRUCTIONS: dict[NoteDetailLevel, str] = {
    NoteDetailLevel.BRIEF: "Keep total length compact and focused on essential facts.",
    NoteDetailLevel.STANDARD: "Provide balanced clarity, clear short paragraphs, and helpful bullet lists.",
    NoteDetailLevel.COMPREHENSIVE: "Cover every important nuance, condition, and supporting explanation in the source.",
}


def build_note_generation_prompts(
    *,
    source_text: str,
    generation_mode: NoteGenerationMode,
    detail_level: NoteDetailLevel,
    source_label: str,
    language: str = "English",
    instructions: str | None = None,
) -> tuple[str, str]:
    extra = (
        f"\nAdditional learner request: {instructions.strip()}"
        if instructions and instructions.strip()
        else ""
    )
    system_prompt = (
        f"{SAFETY_SYSTEM_PREAMBLE}\n\n"
        "You are LEXI BLOOM NOTES, an accessible dyslexia-friendly educational note author.\n"
        "GROUNDING & INTEGRITY RULES:\n"
        "1. Preserve the original meaning and all important conditions/qualifications in <SOURCE_TEXT>.\n"
        "2. Do NOT invent facts, statistics, or citations not present in <SOURCE_TEXT>.\n"
        "3. Keep necessary technical terms intact while adding plain-language explanations.\n"
        "4. Return valid clean HTML inside content_html using only semantic tags "
        "(<h2>, <h3>, <p>, <ul>, <ol>, <li>, <strong>, <em>, <blockquote>, <mark>).\n"
        "5. Include a brief callout noting these notes were AI-generated from the referenced source.\n"
        f"{_MODE_INSTRUCTIONS[generation_mode]}\n"
        f"Detail level: {_DETAIL_INSTRUCTIONS[detail_level]}"
    )

    user_prompt = (
        f"Write {language} study notes from source '{source_label}'.{extra}\n\n"
        f"{wrap_untrusted_source_text(source_text)}"
    )
    return system_prompt, user_prompt


__all__ = ["build_note_generation_prompts"]
