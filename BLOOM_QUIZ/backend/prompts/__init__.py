"""Prompt construction for grounded quiz generation and short-answer evaluation."""

from AI_ENGINE.safety import SAFETY_SYSTEM_PREAMBLE, wrap_untrusted_source_text
from BLOOM_QUIZ.backend.types import QuestionType, QuizDifficulty

_DIFFICULTY_GUIDANCE: dict[QuizDifficulty, str] = {
    QuizDifficulty.EASY: (
        "DIFFICULTY: EASY — Focus on direct factual recall, foundational definitions, "
        "and clear single-step comprehension with unambiguous distractors."
    ),
    QuizDifficulty.MEDIUM: (
        "DIFFICULTY: MEDIUM — Test comprehension, cause-and-effect relationships, "
        "and applying concepts described in the passage."
    ),
    QuizDifficulty.HARD: (
        "DIFFICULTY: HARD — Test deeper synthesis, multi-step reasoning, subtle "
        "distinctions, and careful analysis of conditions in the source."
    ),
    QuizDifficulty.ADAPTIVE: (
        "DIFFICULTY: ADAPTIVE — Generate a balanced progression mixing 'easy', "
        "'medium', and 'hard' questions so adaptive sequencing can step up or down."
    ),
}


def build_quiz_generation_prompts(
    *,
    source_text: str,
    question_count: int,
    question_types: list[QuestionType],
    difficulty: QuizDifficulty,
    language: str = "English",
    simplified_wording: bool = False,
    instructions: str | None = None,
) -> tuple[str, str]:
    types_str = ", ".join(t.value for t in question_types)
    wording_hint = (
        "Use short, dyslexia-friendly sentences and plain vocabulary in question_text."
        if simplified_wording
        else "Keep question_text clear, direct, and free of trick phrasing."
    )
    extra = (
        f"\nUser focus instructions: {instructions.strip()}"
        if instructions and instructions.strip()
        else ""
    )

    system_prompt = (
        f"{SAFETY_SYSTEM_PREAMBLE}\n\n"
        "You are LEXI BLOOM's grounded educational quiz generator.\n"
        "STRICT GROUNDING RULES:\n"
        "1. Every question and answer MUST be directly supported by <SOURCE_TEXT>.\n"
        "2. Never invent facts outside the source.\n"
        f"3. Generate EXACTLY {question_count} questions using ONLY these question_type values: [{types_str}].\n"
        "4. Question format schemas:\n"
        "   - multiple_choice: answer_options=['optA','optB','optC','optD'], correct_answer='optA'\n"
        "   - true_false: answer_options=['True','False'], correct_answer='True' or 'False'\n"
        "   - fill_in_the_blank: question_text has '___', answer_options=null, correct_answer='phrase', accepted_answers=['phrase', 'alt']\n"
        "   - short_answer: answer_options=null, correct_answer='model answer', accepted_answers=[], marking_criteria={'essential_concepts': ['concept1', 'concept2']}\n"
        "   - matching: answer_options={'left_items':['A','B'],'right_items':['Desc B','Desc A']}, correct_answer={'A':'Desc A','B':'Desc B'}\n"
        "5. Output ONLY valid JSON:\n"
        "{\n"
        '  "title": string,\n'
        '  "description": string,\n'
        '  "questions": [{\n'
        '    "question_identifier": string,\n'
        '    "question_type": string,\n'
        '    "question_text": string,\n'
        '    "answer_options": any,\n'
        '    "correct_answer": any,\n'
        '    "accepted_answers": [string],\n'
        '    "explanation": string,\n'
        '    "difficulty": "easy|medium|hard",\n'
        '    "source_reference": string | null,\n'
        '    "marking_criteria": object\n'
        "  }],\n"
        '  "warnings": [string]\n'
        "}\n\n"
        f"{_DIFFICULTY_GUIDANCE[difficulty]}\n"
        f"{wording_hint}\n"
        f"Output language: {language}.{extra}"
    )

    user_prompt = (
        f"Generate {question_count} grounded questions from this learning material:\n\n"
        f"{wrap_untrusted_source_text(source_text)}"
    )
    return system_prompt, user_prompt


def build_short_answer_eval_prompts(
    *,
    question_text: str,
    expected_answer: str,
    essential_concepts: list[str],
    user_answer: str,
) -> tuple[str, str]:
    system_prompt = (
        f"{SAFETY_SYSTEM_PREAMBLE}\n\n"
        "You are grading a student's short-answer response fairly and transparently.\n"
        "Do NOT award full marks merely for superficial keyword similarity—check whether "
        "the student actually demonstrates the essential concepts accurately.\n"
        "Return ONLY valid JSON:\n"
        "{\n"
        '  "awarded_score": number (0.0 to 1.0),\n'
        '  "is_correct": boolean (true if awarded_score >= 0.7),\n'
        '  "feedback": string,\n'
        '  "matched_concepts": [string],\n'
        '  "missing_concepts": [string]\n'
        "}"
    )
    user_prompt = (
        f"Question: {question_text}\n"
        f"Expected answer: {expected_answer}\n"
        f"Essential concepts: {', '.join(essential_concepts)}\n\n"
        f"Student response:\n{wrap_untrusted_source_text(user_answer)}"
    )
    return system_prompt, user_prompt


__all__ = ["build_quiz_generation_prompts", "build_short_answer_eval_prompts"]
