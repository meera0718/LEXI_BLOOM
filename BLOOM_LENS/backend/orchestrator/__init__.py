"""Queue-agnostic orchestration executor and real feature coordinators for BLOOM_LENS."""

from abc import ABC, abstractmethod
from collections.abc import Callable
from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from fastapi import BackgroundTasks
from sqlalchemy.orm import Session, sessionmaker

from AI_ENGINE.adapters import create_ai_provider
from AI_ENGINE.configuration import AISettings, get_ai_settings
from AI_ENGINE.error_handling import AIProviderResponseError
from AI_ENGINE.orchestration import AIOrchestrator
from AI_ENGINE.providers import BaseAIProvider
from AI_ENGINE.safety import SAFETY_SYSTEM_PREAMBLE, wrap_untrusted_source_text
from AI_ENGINE.types import AIRequest
from BLOOM_LENS.backend.config import LensSettings
from BLOOM_LENS.backend.models import LensJob, LensResult, LensTransformationRun
from BLOOM_LENS.backend.repositories import LensJobRepository
from BLOOM_LENS.backend.types import (
    LensJobStatus,
    LensRunStatus,
    LensTransformationType,
    StructuredLensChunkSummary,
    StructuredLensVocabularyList,
)
from BLOOM_NOTES.backend.schemas import NoteGenerateRequest
from BLOOM_NOTES.backend.services import NoteGenerationService
from BLOOM_NOTES.backend.types import (
    NoteDetailLevel,
    NoteGenerationMode,
    NoteSourceType,
)
from BLOOM_NOTES.backend.validators import html_to_plain_text
from BLOOM_QUIZ.backend.schemas import QuizGenerateRequest
from BLOOM_QUIZ.backend.services import QuizService
from BLOOM_QUIZ.backend.types import QuestionType, QuizDifficulty, QuizSourceType
from BLOOM_READER.backend.services import ReadingService
from BLOOM_SIMPLIFY.backend.schemas import SimplificationCreateRequest
from BLOOM_SIMPLIFY.backend.services import SimplificationService
from BLOOM_SIMPLIFY.backend.types import SimplificationMode, SimplifySourceType
from BLOOM_VISUAL.backend.schemas import VisualizationGenerateRequest
from BLOOM_VISUAL.backend.services import VisualizationService
from BLOOM_VISUAL.backend.types import (
    DiagramDetailLevel,
    DiagramType,
    VisualSourceType,
)
from BLOOM_VOICE.backend.schemas import VoiceSessionCreateRequest
from BLOOM_VOICE.backend.services import VoiceSessionService
from BLOOM_VOICE.backend.types import VoiceSourceType
from BLOOM_WORDS.backend.schemas import FlashcardSessionCreateRequest, WordExploreRequest
from BLOOM_WORDS.backend.services import FlashcardAndReviewService, VocabularyService
from BLOOM_WORDS.backend.types import VocabularySourceType
from FILE_STORAGE.storage_adapters import StorageAdapter
from SHARED.errors import AppBaseError


class LensJobExecutor(ABC):
    """
    Replaceable job execution abstraction.
    Default implementation dispatches to FastAPI BackgroundTasks (single-instance);
    may be swapped for a durable worker queue (e.g., Celery/ARQ) without changing orchestrator logic.
    """

    @abstractmethod
    def dispatch(self, job_id: UUID, runner: Callable[[UUID], None]) -> None:
        """Schedule job execution asynchronously."""


class FastAPILensJobExecutor(LensJobExecutor):
    execution_mode = "fastapi_background_tasks"

    def __init__(self, background_tasks: BackgroundTasks) -> None:
        self._tasks = background_tasks

    def dispatch(self, job_id: UUID, runner: Callable[[UUID], None]) -> None:
        self._tasks.add_task(runner, job_id)


def _split_sentences_count(text: str) -> int:
    chunks = [s.strip() for s in text.replace("\n", " ").split(".") if s.strip()]
    return max(1, len(chunks))


def _map_vocab_source(source_type: str, doc_id: UUID | None, simp_id: UUID | None) -> VocabularySourceType:
    if source_type in {"reader_document", "reader_page"} and doc_id is not None:
        return VocabularySourceType.READER_DOCUMENT
    if source_type == "simplify_result" and simp_id is not None:
        return VocabularySourceType.SIMPLIFY_RESULT
    return VocabularySourceType.MANUAL


def _map_diagram_detail(detail_level: str) -> DiagramDetailLevel:
    if detail_level == "brief":
        return DiagramDetailLevel.CONCISE
    if detail_level == "comprehensive":
        return DiagramDetailLevel.COMPREHENSIVE
    return DiagramDetailLevel.BALANCED


def _map_note_detail(detail_level: str) -> NoteDetailLevel:
    if detail_level == "brief":
        return NoteDetailLevel.BRIEF
    if detail_level == "comprehensive":
        return NoteDetailLevel.COMPREHENSIVE
    return NoteDetailLevel.STANDARD


def _split_source_chunks(text: str, chunk_limit: int) -> list[str]:
    paragraphs = [p.strip() for p in text.split("\n\n") if p.strip()]
    if not paragraphs:
        return [text[i : i + chunk_limit] for i in range(0, len(text), chunk_limit)]
    chunks: list[str] = []
    current = ""
    for para in paragraphs:
        if len(para) > chunk_limit:
            if current:
                chunks.append(current)
                current = ""
            for i in range(0, len(para), chunk_limit):
                chunks.append(para[i : i + chunk_limit])
        elif not current:
            current = para
        elif len(current) + 2 + len(para) <= chunk_limit:
            current = f"{current}\n\n{para}"
        else:
            chunks.append(current)
            current = para
    if current:
        chunks.append(current)
    return chunks or [text[:chunk_limit]]


class LensTransformationCoordinator:
    """Dispatches individual Lens transformations directly to existing BLOOM feature services."""

    def __init__(
        self,
        *,
        db: Session,
        session_factory: sessionmaker[Session],
        settings: LensSettings,
        storage: StorageAdapter | None = None,
        ai_settings: AISettings | None = None,
        simplify_ai_provider: BaseAIProvider | None = None,
        visual_ai_provider: BaseAIProvider | None = None,
        quiz_ai_provider: BaseAIProvider | None = None,
        words_ai_provider: BaseAIProvider | None = None,
        notes_ai_provider: BaseAIProvider | None = None,
        lens_ai_provider: BaseAIProvider | None = None,
    ) -> None:
        self._db = db
        self._session_factory = session_factory
        self._settings = settings
        self._storage = storage
        self._ai_settings = ai_settings or get_ai_settings()
        default_ai = create_ai_provider(self._ai_settings)
        self._simplify_ai = simplify_ai_provider or default_ai
        self._visual_ai = visual_ai_provider or default_ai
        self._quiz_ai = quiz_ai_provider or default_ai
        self._words_ai = words_ai_provider or default_ai
        self._notes_ai = notes_ai_provider or default_ai
        self._lens_ai = lens_ai_provider or default_ai

    def _prepare_long_source_context(
        self, *, source_text: str, detail_level: str
    ) -> tuple[str, dict[str, Any]]:
        if len(source_text) <= self._settings.long_doc_threshold_chars:
            return source_text, {"chunked": False, "chunk_count": 1}

        chunks = _split_source_chunks(source_text, self._settings.chunk_char_limit)
        orchestrator = AIOrchestrator(
            provider=self._lens_ai, settings=self._ai_settings
        )
        synthesized_parts: list[str] = []
        for idx, chunk in enumerate(chunks, start=1):
            system_prompt = (
                f"{SAFETY_SYSTEM_PREAMBLE}\n\n"
                "You condense one section of a long educational source into structured facts.\n"
                "Preserve every factual claim, key term, and [Page N] marker accurately without inventing anything.\n"
                'Return ONLY JSON matching: {"summary": string, "key_points": [string], "page_references": [string]}'
            )
            user_prompt = (
                f"Section {idx} of {len(chunks)} (detail level: {detail_level}):\n\n"
                f"{wrap_untrusted_source_text(chunk)}"
            )
            try:
                parsed, _meta = orchestrator.run_structured(
                    request=AIRequest(
                        system_prompt=system_prompt,
                        user_prompt=user_prompt,
                        temperature=0.1,
                        max_output_tokens=1000,
                        json_mode=True,
                    ),
                    schema=StructuredLensChunkSummary,
                )
                refs = (
                    f" ({', '.join(parsed.page_references)})"
                    if parsed.page_references
                    else ""
                )
                bullets = "\n".join(f"- {pt}" for pt in parsed.key_points[:6])
                block = f"[Section {idx}{refs}]\n{parsed.summary}"
                if bullets:
                    block = f"{block}\n{bullets}"
                synthesized_parts.append(block)
            except Exception:
                # Preserve representative slice of this chunk rather than failing the whole pack
                synthesized_parts.append(f"[Section {idx}]\n{chunk[:1800]}")

        combined = "\n\n".join(synthesized_parts)
        return combined[:15000], {"chunked": True, "chunk_count": len(chunks)}

    def _extract_vocabulary_terms(
        self,
        *,
        user_id: UUID,
        source_text: str,
        vocab_source_type: VocabularySourceType,
        doc_id: UUID | None,
        simp_id: UUID | None,
        page_number: int | None,
        detail_level: str = "standard",
        language: str = "English",
    ) -> list[dict[str, Any]]:
        orchestrator = AIOrchestrator(
            provider=self._lens_ai, settings=self._ai_settings
        )
        max_terms = (
            3
            if detail_level == "brief"
            else (min(self._settings.max_vocab_extract, 6) if detail_level == "comprehensive" else min(self._settings.max_vocab_extract, 5))
        )
        system_prompt = (
            f"{SAFETY_SYSTEM_PREAMBLE}\n\n"
            f"Extract {max_terms} challenging or domain-key vocabulary terms from <SOURCE_TEXT> in {language}, "
            "each paired with the exact sentence from <SOURCE_TEXT> where it appears.\n"
            'Return ONLY valid JSON: {"terms": [{"word": "string", "context_sentence": "string"}]}'
        )
        user_prompt = f"Extract key terms from:\n\n{wrap_untrusted_source_text(source_text[:10000])}"

        extracted: StructuredLensVocabularyList | None = None
        last_err: Exception | None = None
        for attempt in range(2):
            prompt_text = (
                user_prompt
                if attempt == 0
                else (
                    f"{user_prompt}\n\n"
                    f"CORRECTION: Return strictly valid JSON object {{\"terms\": [{{\"word\": \"...\", \"context_sentence\": \"...\"}}]}} "
                    f"(previous error: {last_err})."
                )
            )
            try:
                extracted, _meta = orchestrator.run_structured(
                    request=AIRequest(
                        system_prompt=system_prompt,
                        user_prompt=prompt_text,
                        temperature=0.1,
                        max_output_tokens=1200,
                        json_mode=True,
                    ),
                    schema=StructuredLensVocabularyList,
                )
                break
            except AIProviderResponseError as exc:
                last_err = exc
        if extracted is None:
            assert last_err is not None
            raise last_err

        vocab_service = VocabularyService(
            db=self._db,
            ai_provider=self._words_ai,
            ai_settings=self._ai_settings,
        )
        saved_entries: list[dict[str, Any]] = []
        last_word_err: Exception | None = None
        for candidate in extracted.terms[:max_terms]:
            try:
                entry = vocab_service.explore_word(
                    user_id=user_id,
                    payload=WordExploreRequest(
                        word=candidate.word,
                        context_sentence=candidate.context_sentence,
                        language=language,
                        source_type=vocab_source_type,
                        source_document_id=doc_id,
                        source_result_id=simp_id,
                        source_page_number=page_number,
                        save_to_bank=True,
                    ),
                )
                saved_entries.append(
                    {
                        "id": str(entry.id),
                        "word": entry.word,
                        "part_of_speech": entry.part_of_speech,
                        "simple_definition": entry.simple_definition,
                        "detailed_definition": entry.detailed_definition,
                        "syllables": (entry.syllable_breakdown or {}).get(
                            "segmented_display", entry.word
                        ),
                        "stressed_syllable": (entry.syllable_breakdown or {}).get(
                            "stressed_syllable"
                        ),
                        "pronunciation_guide": (entry.pronunciation_metadata or {}).get(
                            "pronunciation_guide"
                        ),
                        "example": (entry.example_sentences or {}).get("simple")
                        or (entry.example_sentences or {}).get("everyday")
                        or "",
                    }
                )
            except Exception as exc:  # noqa: BLE001
                last_word_err = exc
        if not saved_entries and last_word_err is not None:
            raise last_word_err
        return saved_entries

    def execute_run(
        self,
        *,
        job: LensJob,
        run: LensTransformationRun,
        extracted_vocab_ids: list[UUID],
        prepared_text: str | None = None,
    ) -> LensResult:
        t_type = LensTransformationType(run.transformation_type)
        meta = job.source_metadata or {}
        raw_doc_id = meta.get("source_document_id")
        doc_id = UUID(raw_doc_id) if raw_doc_id else (
            job.source_id if job.source_type in {"reader_document", "reader_page"} else None
        )
        simp_id = job.source_id if job.source_type == "simplify_result" else None
        page_number = meta.get("page_number")
        source_text = prepared_text or job.source_snapshot_reference
        config = job.configuration or {}
        language = str(config.get("language") or "English")
        detail_level_str = str(config.get("detail_level") or "standard")

        provenance_base: dict[str, Any] = {
            "source_type": job.source_type,
            "source_id": str(job.source_id) if job.source_id else None,
            "source_document_id": str(doc_id) if doc_id else None,
            "page_number": page_number,
            "selection_boundaries": meta.get("selection_boundaries"),
            "transformation_type": t_type.value,
            "chunked": bool(meta.get("chunked", False)),
            "chunk_count": int(meta.get("chunk_count", 1)),
            "content_origin": "ai_generated",
        }

        if t_type == LensTransformationType.ACCESSIBLE_READING:
            preview_text = source_text
            ref_id = str(doc_id or job.id)
            if doc_id is not None:
                _doc, pages = ReadingService(self._db).get_document_content(
                    document_id=doc_id, user_id=job.user_id
                )
                if pages:
                    preview_text = "\n\n".join(
                        f"[Page {p.page_number}]\n{p.extracted_text}"
                        for p in pages
                        if p.extracted_text
                    )
            return LensResult(
                lens_job_id=job.id,
                transformation_run_id=run.id,
                result_type=t_type.value,
                result_reference=ref_id,
                result_metadata={
                    "feature": "BLOOM_READER",
                    "open_route": f"/reader?docId={doc_id}" if doc_id else "/reader",
                    "title": f"Accessible Reading: {job.source_title}",
                    "summary": preview_text[:900],
                    "formatted_content": preview_text[:12000],
                    "source_document_id": str(doc_id) if doc_id else None,
                    "source_page_number": page_number,
                },
                provenance_metadata={**provenance_base, "content_origin": "source_extracted"},
            )

        if t_type in {
            LensTransformationType.SIMPLIFIED_EXPLANATION,
            LensTransformationType.VERY_SIMPLE_EXPLANATION,
            LensTransformationType.KEY_CONCEPTS,
        }:
            if t_type == LensTransformationType.VERY_SIMPLE_EXPLANATION:
                mode = SimplificationMode.VERY_SIMPLE
            elif t_type == LensTransformationType.KEY_CONCEPTS:
                mode = SimplificationMode.BALANCED
            elif detail_level_str == "brief":
                mode = SimplificationMode.VERY_SIMPLE
            elif detail_level_str == "comprehensive":
                mode = SimplificationMode.BALANCED
            else:
                mode = SimplificationMode.SIMPLE

            simp_service = SimplificationService(
                db=self._db,
                session_factory=self._session_factory,
                ai_provider=self._simplify_ai,
                ai_settings=self._ai_settings,
            )
            _sjob, sresult = simp_service.submit_request(
                user_id=job.user_id,
                payload=SimplificationCreateRequest(
                    source_text=source_text[:15000],
                    simplification_mode=mode,
                    source_type=(
                        SimplifySourceType.READER_PASSAGE
                        if doc_id is not None
                        else SimplifySourceType.TEXT
                    ),
                    source_document_id=doc_id,
                    source_page_number=page_number,
                    async_mode=False,
                ),
            )
            assert sresult is not None
            concepts = list(sresult.key_concepts or [])
            summary_text = (
                ", ".join(concepts) or sresult.simplified_text[:600]
                if t_type == LensTransformationType.KEY_CONCEPTS
                else sresult.simplified_text[:800]
            )
            return LensResult(
                lens_job_id=job.id,
                transformation_run_id=run.id,
                result_type=t_type.value,
                result_reference=str(sresult.id),
                result_metadata={
                    "feature": "BLOOM_SIMPLIFY",
                    "open_route": f"/simplify?resultId={sresult.id}",
                    "title": f"{t_type.value.replace('_', ' ').title()}: {job.source_title}",
                    "summary": summary_text,
                    "formatted_content": sresult.simplified_text,
                    "simplification_mode": sresult.simplification_mode,
                    "key_concepts": concepts,
                },
                provenance_metadata=provenance_base,
            )

        if t_type == LensTransformationType.TEXT_TO_SPEECH:
            voice_service = VoiceSessionService(self._db)
            if doc_id is not None:
                v_source = VoiceSourceType.READER_DOCUMENT
                v_doc = doc_id
                v_res = None
            elif simp_id is not None:
                v_source = VoiceSourceType.SIMPLIFY_RESULT
                v_doc = None
                v_res = simp_id
            else:
                v_source = VoiceSourceType.TEXT
                v_doc = None
                v_res = None

            vsess = voice_service.create_session(
                user_id=job.user_id,
                payload=VoiceSessionCreateRequest(
                    source_type=v_source,
                    source_document_id=v_doc,
                    source_result_id=v_res,
                    source_page_number=page_number,
                    session_title=f"Listen: {job.source_title}"[:250],
                    total_sentences=_split_sentences_count(source_text),
                ),
            )
            return LensResult(
                lens_job_id=job.id,
                transformation_run_id=run.id,
                result_type=t_type.value,
                result_reference=str(vsess.id),
                result_metadata={
                    "feature": "BLOOM_VOICE",
                    "open_route": "/voice",
                    "title": vsess.session_title,
                    "summary": (
                        f"Prepared {vsess.total_sentences} sentence(s) for browser playback in BLOOM VOICE. "
                        "Open in BLOOM VOICE to listen aloud."
                    ),
                    "formatted_content": source_text[:12000],
                    "voice_ready": True,
                    "audio_generated_server_side": False,
                    "total_sentences": vsess.total_sentences,
                    "source_text": source_text[:12000],
                },
                provenance_metadata={**provenance_base, "content_origin": "source_extracted"},
            )

        if t_type in {
            LensTransformationType.VISUAL_MIND_MAP,
            LensTransformationType.CONCEPT_MAP,
            LensTransformationType.FLOWCHART,
            LensTransformationType.VISUAL_SUMMARY,
        }:
            d_map = {
                LensTransformationType.VISUAL_MIND_MAP: DiagramType.MIND_MAP,
                LensTransformationType.CONCEPT_MAP: DiagramType.CONCEPT_MAP,
                LensTransformationType.FLOWCHART: DiagramType.FLOWCHART,
                LensTransformationType.VISUAL_SUMMARY: DiagramType.VISUAL_SUMMARY,
            }
            viz_service = VisualizationService(
                db=self._db,
                storage=self._storage,
                ai_provider=self._visual_ai,
                ai_settings=self._ai_settings,
            )
            v_src = (
                VisualSourceType.READER_DOCUMENT
                if doc_id is not None
                else (
                    VisualSourceType.SIMPLIFY_RESULT
                    if simp_id is not None
                    else VisualSourceType.TEXT
                )
            )
            viz = viz_service.generate_visualization(
                user_id=job.user_id,
                payload=VisualizationGenerateRequest(
                    source_type=v_src,
                    source_document_id=doc_id,
                    source_result_id=simp_id,
                    source_page_number=page_number,
                    source_text=source_text[:15000],
                    title=f"{d_map[t_type].value.replace('_', ' ').title()}: {job.source_title}"[:255],
                    diagram_type=d_map[t_type],
                    detail_level=_map_diagram_detail(detail_level_str),
                    language=language,
                ),
            )
            nodes_preview = [
                {"label": n.label, "description": n.description or ""}
                for n in viz.nodes[:8]
            ]
            return LensResult(
                lens_job_id=job.id,
                transformation_run_id=run.id,
                result_type=t_type.value,
                result_reference=str(viz.id),
                result_metadata={
                    "feature": "BLOOM_VISUAL",
                    "open_route": f"/visual?visualizationId={viz.id}",
                    "title": viz.title,
                    "diagram_type": viz.diagram_type,
                    "node_count": len(viz.nodes),
                    "edge_count": len(viz.edges),
                    "nodes_preview": nodes_preview,
                    "summary": f"{viz.title} ({len(viz.nodes)} nodes, {len(viz.edges)} connections)",
                    "formatted_content": "\n".join(
                        f"- {n.label}" + (f": {n.description}" if n.description else "")
                        for n in viz.nodes
                    ),
                },
                provenance_metadata=provenance_base,
            )

        if t_type == LensTransformationType.QUIZ:
            quiz_service = QuizService(
                db=self._db,
                ai_provider=self._quiz_ai,
                ai_settings=self._ai_settings,
            )
            q_src = (
                QuizSourceType.READER_DOCUMENT
                if doc_id is not None
                else (
                    QuizSourceType.SIMPLIFY_RESULT
                    if simp_id is not None
                    else QuizSourceType.TEXT
                )
            )
            diff_str = str(config.get("quiz_difficulty") or "adaptive")
            diff = (
                QuizDifficulty(diff_str)
                if diff_str in {"easy", "medium", "hard", "adaptive"}
                else QuizDifficulty.ADAPTIVE
            )
            q_count = int(config.get("quiz_question_count") or 5)
            raw_qtypes = config.get("quiz_question_types")
            q_types = (
                [QuestionType(t) for t in raw_qtypes]
                if isinstance(raw_qtypes, list) and raw_qtypes
                else list(QuestionType)
            )
            quiz = quiz_service.generate_quiz(
                user_id=job.user_id,
                payload=QuizGenerateRequest(
                    title=f"Quiz: {job.source_title}"[:255],
                    source_type=q_src,
                    source_document_id=doc_id,
                    source_result_id=simp_id,
                    source_page_number=page_number,
                    source_text=source_text[:15000],
                    question_count=max(1, min(q_count, 10)),
                    question_types=q_types,
                    difficulty=diff,
                    simplified_question_wording=(detail_level_str == "brief"),
                    language=language,
                ),
            )
            questions_preview = [
                {
                    "prompt": q.question_text,
                    "question_type": q.question_type,
                    "options": q.answer_options if isinstance(q.answer_options, list) else [],
                    "explanation": q.explanation,
                }
                for q in list(quiz.questions)[:6]
            ]
            return LensResult(
                lens_job_id=job.id,
                transformation_run_id=run.id,
                result_type=t_type.value,
                result_reference=str(quiz.id),
                result_metadata={
                    "feature": "BLOOM_QUIZ",
                    "open_route": f"/quiz?quizId={quiz.id}",
                    "title": quiz.title,
                    "question_count": quiz.question_count,
                    "difficulty": quiz.difficulty,
                    "questions_preview": questions_preview,
                    "summary": f"{quiz.title} ({quiz.question_count} questions, {quiz.difficulty})",
                    "formatted_content": "\n\n".join(
                        f"Q{idx + 1} ({q.question_type}): {q.question_text}"
                        for idx, q in enumerate(list(quiz.questions))
                    ),
                },
                provenance_metadata=provenance_base,
            )

        if t_type in {
            LensTransformationType.VOCABULARY_EXTRACTION,
            LensTransformationType.VOCABULARY_EXPLANATIONS,
        }:
            entries = self._extract_vocabulary_terms(
                user_id=job.user_id,
                source_text=source_text,
                vocab_source_type=_map_vocab_source(job.source_type, doc_id, simp_id),
                doc_id=doc_id,
                simp_id=simp_id,
                page_number=page_number,
                detail_level=detail_level_str,
                language=language,
            )
            for item in entries:
                extracted_vocab_ids.append(UUID(item["id"]))
            words_summary = ", ".join(e["word"] for e in entries)
            return LensResult(
                lens_job_id=job.id,
                transformation_run_id=run.id,
                result_type=t_type.value,
                result_reference=entries[0]["id"],
                result_metadata={
                    "feature": "BLOOM_WORDS",
                    "open_route": f"/words?entryId={entries[0]['id']}",
                    "title": f"Vocabulary ({len(entries)} terms): {job.source_title}",
                    "entry_ids": [e["id"] for e in entries],
                    "terms": entries,
                    "summary": f"Explored and saved to Vocabulary Bank: {words_summary}",
                    "formatted_content": "\n".join(
                        f"- {e['word']} ({e['syllables']}): {e['simple_definition']}"
                        for e in entries
                    ),
                },
                provenance_metadata=provenance_base,
            )

        if t_type == LensTransformationType.FLASHCARDS:
            if not extracted_vocab_ids:
                entries = self._extract_vocabulary_terms(
                    user_id=job.user_id,
                    source_text=source_text,
                    vocab_source_type=_map_vocab_source(job.source_type, doc_id, simp_id),
                    doc_id=doc_id,
                    simp_id=simp_id,
                    page_number=page_number,
                    detail_level=detail_level_str,
                    language=language,
                )
                for item in entries:
                    extracted_vocab_ids.append(UUID(item["id"]))
            fc_service = FlashcardAndReviewService(self._db)
            session_obj = fc_service.create_flashcard_session(
                user_id=job.user_id,
                payload=FlashcardSessionCreateRequest(
                    title=f"Flashcards: {job.source_title}"[:200],
                    entry_ids=extracted_vocab_ids,
                ),
            )
            cards_preview = [
                {
                    "word": c.word,
                    "simple_definition": c.simple_definition,
                    "syllables": (c.syllable_breakdown or {}).get("segmented_display", c.word),
                }
                for c in session_obj.cards[:6]
            ]
            return LensResult(
                lens_job_id=job.id,
                transformation_run_id=run.id,
                result_type=t_type.value,
                result_reference=str(session_obj.id),
                result_metadata={
                    "feature": "BLOOM_WORDS",
                    "open_route": f"/words?sessionId={session_obj.id}",
                    "title": session_obj.title,
                    "card_count": len(session_obj.cards),
                    "entry_ids": session_obj.entry_ids,
                    "cards_preview": cards_preview,
                    "summary": f"{session_obj.title} ({len(session_obj.cards)} flashcards)",
                    "formatted_content": "\n".join(
                        f"Card: {c['word']} -> {c['simple_definition']}"
                        for c in cards_preview
                    ),
                },
                provenance_metadata=provenance_base,
            )

        # Remaining transformations map directly to BLOOM_NOTES modes and honor detail_level
        note_mode_map = {
            LensTransformationType.DETAILED_EXPLANATION: NoteGenerationMode.DETAILED,
            LensTransformationType.STRUCTURED_STUDY_NOTES: NoteGenerationMode.DETAILED,
            LensTransformationType.REVISION_NOTES: NoteGenerationMode.REVISION,
            LensTransformationType.QA_NOTES: NoteGenerationMode.QUESTION_BASED,
            LensTransformationType.LEARNING_SUMMARY: NoteGenerationMode.QUICK,
            LensTransformationType.STEP_BY_STEP_EXPLANATION: NoteGenerationMode.STEP_BY_STEP,
        }
        mode = note_mode_map.get(t_type, NoteGenerationMode.DETAILED)
        d_level = _map_note_detail(detail_level_str)
        if t_type == LensTransformationType.DETAILED_EXPLANATION and detail_level_str == "standard":
            d_level = NoteDetailLevel.COMPREHENSIVE
        elif t_type == LensTransformationType.LEARNING_SUMMARY and detail_level_str == "standard":
            d_level = NoteDetailLevel.BRIEF
        n_src = (
            NoteSourceType.READER_DOCUMENT
            if doc_id is not None
            else (
                NoteSourceType.SIMPLIFY_RESULT
                if simp_id is not None
                else (
                    NoteSourceType.NOTE
                    if job.source_type == "note"
                    else NoteSourceType.TEXT
                )
            )
        )
        notes_service = NoteGenerationService(
            db=self._db,
            ai_provider=self._notes_ai,
            ai_settings=self._ai_settings,
        )
        _njob, note = notes_service.generate_note(
            user_id=job.user_id,
            payload=NoteGenerateRequest(
                title=f"{t_type.value.replace('_', ' ').title()}: {job.source_title}"[:255],
                source_type=n_src,
                source_id=doc_id or simp_id or job.source_id,
                source_page_number=page_number,
                source_text=source_text[:15000],
                generation_mode=mode,
                detail_level=d_level,
                language=language,
            ),
        )
        plain_body = html_to_plain_text(note.content)
        return LensResult(
            lens_job_id=job.id,
            transformation_run_id=run.id,
            result_type=t_type.value,
            result_reference=str(note.id),
            result_metadata={
                "feature": "BLOOM_NOTES",
                "open_route": f"/notes?noteId={note.id}",
                "title": note.title,
                "template_type": note.template_type,
                "summary": note.description or plain_body[:500] or note.title,
                "formatted_content": plain_body[:12000],
            },
            provenance_metadata=provenance_base,
        )


def run_lens_job_pipeline(
    *,
    db: Session,
    session_factory: sessionmaker[Session],
    job_id: UUID,
    user_id: UUID,
    settings: LensSettings,
    storage: StorageAdapter | None = None,
    ai_settings: AISettings | None = None,
    simplify_ai_provider: BaseAIProvider | None = None,
    visual_ai_provider: BaseAIProvider | None = None,
    quiz_ai_provider: BaseAIProvider | None = None,
    words_ai_provider: BaseAIProvider | None = None,
    notes_ai_provider: BaseAIProvider | None = None,
    lens_ai_provider: BaseAIProvider | None = None,
    only_failed_or_pending: bool = False,
    target_run_id: UUID | None = None,
) -> LensJob:
    repo = LensJobRepository(db)
    job = repo.get_owned_or_raise(job_id, user_id)
    now = datetime.now(timezone.utc)
    job.status = LensJobStatus.RUNNING.value
    job.started_at = job.started_at or now
    job.error_message = None
    db.commit()

    coordinator = LensTransformationCoordinator(
        db=db,
        session_factory=session_factory,
        settings=settings,
        storage=storage,
        ai_settings=ai_settings,
        simplify_ai_provider=simplify_ai_provider,
        visual_ai_provider=visual_ai_provider,
        quiz_ai_provider=quiz_ai_provider,
        words_ai_provider=words_ai_provider,
        notes_ai_provider=notes_ai_provider,
        lens_ai_provider=lens_ai_provider,
    )

    # Reuse any already extracted vocabulary IDs across previous successful runs in this job
    extracted_vocab_ids: list[UUID] = []
    for existing_res in job.results:
        for eid in (existing_res.result_metadata or {}).get("entry_ids", []):
            try:
                extracted_vocab_ids.append(UUID(str(eid)))
            except ValueError:
                pass

    runs = list(job.transformation_runs)
    total_runs = max(len(runs), 1)
    detail_level_str = str((job.configuration or {}).get("detail_level") or "standard")
    prepared_text, chunk_info = coordinator._prepare_long_source_context(
        source_text=job.source_snapshot_reference,
        detail_level=detail_level_str,
    )
    if chunk_info.get("chunked"):
        job.source_metadata = {**(job.source_metadata or {}), **chunk_info}
        db.commit()

    for idx, run in enumerate(runs):
        db.refresh(job)
        if job.status == LensJobStatus.CANCELLED.value:
            for rem in runs[idx:]:
                if rem.status == LensRunStatus.PENDING.value:
                    rem.status = LensRunStatus.CANCELLED.value
            db.commit()
            break

        if target_run_id is not None and run.id != target_run_id:
            continue
        if only_failed_or_pending and run.status == LensRunStatus.COMPLETED.value:
            continue
        if not only_failed_or_pending and run.status == LensRunStatus.COMPLETED.value:
            continue

        if run.status == LensRunStatus.FAILED.value:
            run.retry_count += 1
        run.status = LensRunStatus.RUNNING.value
        run.error_code = None
        run.error_message = None
        run.started_at = datetime.now(timezone.utc)
        db.commit()

        try:
            lens_result = coordinator.execute_run(
                job=job,
                run=run,
                extracted_vocab_ids=extracted_vocab_ids,
                prepared_text=prepared_text,
            )
            saved_result = repo.upsert_result(lens_result)
            run.status = LensRunStatus.COMPLETED.value
            run.progress = 100
            run.output_feature = str((saved_result.result_metadata or {}).get("feature") or "")
            run.output_reference = saved_result.result_reference
            run.completed_at = datetime.now(timezone.utc)
            db.commit()
        except Exception as exc:  # noqa: BLE001 - isolate failure per transformation so others survive
            db.rollback()
            run = repo.get_run_owned_or_raise(
                job_id=job.id, run_id=run.id, user_id=user_id
            )
            run.status = LensRunStatus.FAILED.value
            run.progress = 100
            run.error_code = (
                exc.error_code if isinstance(exc, AppBaseError) else "TRANSFORMATION_FAILED"
            )
            run.error_message = (
                exc.message if isinstance(exc, AppBaseError) else str(exc)[:1000]
            )
            run.completed_at = datetime.now(timezone.utc)
            db.commit()

        job = repo.get_owned_or_raise(job.id, user_id)
        done_count = sum(
            1
            for r in job.transformation_runs
            if r.status in {LensRunStatus.COMPLETED.value, LensRunStatus.FAILED.value}
        )
        job.progress = int((done_count / total_runs) * 100)
        db.commit()

    job = repo.get_owned_or_raise(job.id, user_id)
    if job.status != LensJobStatus.CANCELLED.value:
        statuses = [r.status for r in job.transformation_runs]
        completed_ct = statuses.count(LensRunStatus.COMPLETED.value)
        failed_ct = statuses.count(LensRunStatus.FAILED.value)
        if completed_ct == len(statuses):
            job.status = LensJobStatus.COMPLETED.value
        elif completed_ct > 0 and failed_ct > 0:
            job.status = LensJobStatus.PARTIAL_SUCCESS.value
        elif failed_ct == len(statuses):
            job.status = LensJobStatus.FAILED.value
            job.error_message = "All requested transformations failed."
        job.progress = 100 if (completed_ct + failed_ct) == len(statuses) else job.progress
        job.completed_at = datetime.now(timezone.utc)
        db.commit()

    db.expire(job, ["results", "transformation_runs"])
    return repo.get_owned_or_raise(job.id, user_id)


__all__ = [
    "FastAPILensJobExecutor",
    "LensJobExecutor",
    "LensTransformationCoordinator",
    "run_lens_job_pipeline",
]
