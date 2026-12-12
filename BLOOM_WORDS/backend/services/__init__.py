"""Services for BLOOM_WORDS: exploration, syllables, pronunciation metadata, bank, collections, flashcards, and reviews."""

from datetime import datetime, timedelta, timezone
import random
from typing import Any
from uuid import UUID

from sqlalchemy.orm import Session

from AI_ENGINE.adapters import create_ai_provider
from AI_ENGINE.configuration import AISettings, get_ai_settings
from AI_ENGINE.error_handling import AIProviderResponseError
from AI_ENGINE.orchestration import AIOrchestrator
from AI_ENGINE.providers import BaseAIProvider
from AI_ENGINE.types import AIRequest
from BLOOM_QUIZ.backend.repositories import QuizRepository
from BLOOM_READER.backend.services import ReadingService
from BLOOM_SIMPLIFY.backend.services import SimplifyHistoryService
from BLOOM_WORDS.backend.config import WordsSettings, get_words_settings
from BLOOM_WORDS.backend.exceptions import (
    FlashcardSessionConflict,
    InvalidWordInput,
    WordStructureError,
)
from BLOOM_WORDS.backend.models import (
    VocabularyCollection,
    VocabularyEntry,
    VocabularyFlashcardSession,
    VocabularyPreference,
    VocabularyReview,
)
from BLOOM_WORDS.backend.prompts import build_word_explore_prompts
from BLOOM_WORDS.backend.repositories import (
    FlashcardAndReviewRepository,
    VocabularyCollectionRepository,
    VocabularyEntryRepository,
    VocabularyPreferenceRepository,
)
from BLOOM_WORDS.backend.schemas import (
    CollectionCreateRequest,
    CollectionUpdateRequest,
    FlashcardReviewRequest,
    FlashcardSessionCreateRequest,
    FlashcardSessionResponse,
    PronunciationMetadataResponse,
    StandaloneReviewRequest,
    VocabularyCollectionResponse,
    VocabularyEntryCreateRequest,
    VocabularyEntryResponse,
    VocabularyEntryUpdateRequest,
    VocabularyPreferenceUpdateRequest,
    VocabularyReviewResponse,
    VocabularySaveRequest,
    VocabularyStatisticsResponse,
    WordExploreRequest,
)
from BLOOM_WORDS.backend.types import (
    FlashcardReviewOutcome,
    StructuredWordExploreAIOutput,
    VocabularyReviewStatus,
    VocabularySourceType,
)
from BLOOM_WORDS.backend.utils.syllables import analyze_syllables
from BLOOM_WORDS.backend.validators import (
    compute_context_hash,
    normalize_word,
    validate_explored_word_output,
    validate_word_explore_input,
)

# Progressive spaced-repetition intervals in days for "known" outcomes.
_KNOWN_INTERVAL_DAYS = [1, 3, 7, 14, 30]


def _entry_to_response(entry: VocabularyEntry) -> VocabularyEntryResponse:
    collection_ids = [item.collection_id for item in (entry.collection_items or [])]
    return VocabularyEntryResponse(
        id=entry.id,
        user_id=entry.user_id,
        word=entry.word,
        normalized_word=entry.normalized_word,
        language=entry.language,
        part_of_speech=entry.part_of_speech,
        simple_definition=entry.simple_definition,
        detailed_definition=entry.detailed_definition,
        context_sentence=entry.context_sentence,
        context_meaning=entry.context_meaning,
        context_explanation=entry.context_explanation,
        simpler_sentence=entry.simpler_sentence,
        alternative_meanings=entry.alternative_meanings,
        example_sentences=entry.example_sentences,
        pronunciation_metadata=entry.pronunciation_metadata,
        syllable_breakdown=entry.syllable_breakdown,
        word_forms=entry.word_forms,
        learning_tips=entry.learning_tips,
        category=entry.category,
        difficulty_level=entry.difficulty_level,
        is_saved=entry.is_saved,
        is_difficult=entry.is_difficult,
        review_status=entry.review_status,
        personal_notes=entry.personal_notes,
        source_type=entry.source_type,
        source_document_id=entry.source_document_id,
        source_result_id=entry.source_result_id,
        source_quiz_id=entry.source_quiz_id,
        source_page_number=entry.source_page_number,
        source_reference_metadata=entry.source_reference_metadata,
        review_count=entry.review_count,
        correct_streak=entry.correct_streak,
        next_review_at=entry.next_review_at,
        last_reviewed_at=entry.last_reviewed_at,
        collection_ids=collection_ids,
        created_at=entry.created_at,
        updated_at=entry.updated_at,
    )


class SyllableAnalysisService:
    """Provides pronunciation-lexicon and AI-validated syllable segmentation."""

    def analyze(
        self,
        *,
        word: str,
        language: str = "English",
        ai_syllables: list[str] | None = None,
        ai_stressed_syllable: str | None = None,
    ) -> dict[str, Any]:
        return analyze_syllables(
            word,
            language=language,
            ai_syllables=ai_syllables,
            ai_stressed_syllable=ai_stressed_syllable,
        )


class PronunciationService:
    """Builds transparent pronunciation metadata (without inventing IPA or fake audio)."""

    def build_metadata(
        self,
        *,
        word: str,
        pronunciation_guide: str,
        language: str,
    ) -> dict[str, Any]:
        payload = PronunciationMetadataResponse(
            pronunciation_guide=pronunciation_guide,
            phonetic_transcription=None,
            ipa_available=False,
            audio_available=False,
            tts_provider="bloom_voice_client_tts",
            tts_text=word,
            language=language,
            note=(
                "Spoken pronunciation runs in the browser via BLOOM VOICE Web Speech API. "
                "No server audio file or IPA transcription is fabricated without a verified provider."
            ),
        )
        return payload.model_dump()


class VocabularyService:
    """Handles AI-powered contextual word exploration and personal vocabulary CRUD."""

    def __init__(
        self,
        *,
        db: Session,
        settings: WordsSettings | None = None,
        ai_provider: BaseAIProvider | None = None,
        ai_settings: AISettings | None = None,
    ) -> None:
        self.db = db
        self.settings = settings or get_words_settings()
        self.ai_settings = ai_settings or get_ai_settings()
        self.ai_provider = ai_provider or create_ai_provider(self.ai_settings)
        self.orchestrator = AIOrchestrator(
            provider=self.ai_provider, settings=self.ai_settings
        )
        self.entry_repo = VocabularyEntryRepository(db)
        self.collection_repo = VocabularyCollectionRepository(db)
        self.syllable_service = SyllableAnalysisService()
        self.pronunciation_service = PronunciationService()

    def _verify_source_ownership(
        self,
        *,
        user_id: UUID,
        payload: WordExploreRequest,
    ) -> dict[str, Any]:
        meta: dict[str, Any] = {
            "source_type": payload.source_type.value,
            "context_preserved": bool(payload.context_sentence and payload.context_sentence.strip()),
        }
        if payload.source_type == VocabularySourceType.READER_DOCUMENT and payload.source_document_id:
            doc, _pages = ReadingService(self.db).get_document_content(
                document_id=payload.source_document_id,
                user_id=user_id,
            )
            meta["source_title"] = doc.original_filename
            meta["source_page_number"] = payload.source_page_number
        elif payload.source_type == VocabularySourceType.SIMPLIFY_RESULT and payload.source_result_id:
            record = SimplifyHistoryService(self.db).get_result(
                result_id=payload.source_result_id,
                user_id=user_id,
            )
            meta["source_title"] = f"Simplified ({record.simplification_mode})"
            meta["source_document_id"] = str(record.source_document_id) if record.source_document_id else None
        elif payload.source_type == VocabularySourceType.QUIZ and payload.source_quiz_id:
            quiz = QuizRepository(self.db).get_owned_or_raise(
                quiz_id=payload.source_quiz_id,
                user_id=user_id,
            )
            meta["source_title"] = quiz.title
        return meta

    def explore_word(
        self,
        *,
        user_id: UUID,
        payload: WordExploreRequest,
    ) -> VocabularyEntryResponse:
        cleaned_word, cleaned_context = validate_word_explore_input(
            word=payload.word,
            context_sentence=payload.context_sentence,
            settings=self.settings,
        )
        source_meta = self._verify_source_ownership(user_id=user_id, payload=payload)

        system_prompt, user_prompt = build_word_explore_prompts(
            word=cleaned_word,
            context_sentence=cleaned_context,
            language=payload.language,
            source_type=payload.source_type.value,
        )

        parsed_output: StructuredWordExploreAIOutput | None = None
        last_error: Exception | None = None
        for attempt in range(2):
            extra = (
                ""
                if attempt == 0
                else "\nCRITICAL CORRECTION: Return a valid flat JSON object with part_of_speech, simple_definition, detailed_definition, context_meaning, context_why_used, example_simple, example_everyday, example_context, pronunciation_guide, and syllables."
            )
            try:
                candidate, _meta = self.orchestrator.run_structured(
                    request=AIRequest(
                        system_prompt=system_prompt,
                        user_prompt=user_prompt + extra,
                        temperature=0.2,
                        max_output_tokens=max(4096, self.ai_settings.ai_max_output_tokens),
                        json_mode=True,
                    ),
                    schema=StructuredWordExploreAIOutput,
                )
                validate_explored_word_output(output=candidate)
                parsed_output = candidate
                break
            except (AIProviderResponseError, WordStructureError) as exc:
                last_error = exc

        if parsed_output is None:
            raise AIProviderResponseError(
                f"AI failed to produce valid vocabulary explanation: {last_error}"
            )

        syllable_breakdown = self.syllable_service.analyze(
            word=cleaned_word,
            language=payload.language,
            ai_syllables=parsed_output.syllables,
            ai_stressed_syllable=parsed_output.stressed_syllable,
        )
        pronunciation_guide = (
            parsed_output.pronunciation_guide
            or syllable_breakdown["segmented_display"]
        )
        pronunciation_meta = self.pronunciation_service.build_metadata(
            word=cleaned_word,
            pronunciation_guide=pronunciation_guide,
            language=payload.language,
        )

        context_explanation = {
            "meaning_in_context": parsed_output.context_meaning,
            "why_used_here": parsed_output.context_why_used,
            "simpler_sentence": parsed_output.simpler_sentence,
            "has_multiple_meanings": parsed_output.has_multiple_meanings,
            "original_sentence_preserved": cleaned_context,
        }
        example_sentences = {
            "simple": parsed_output.example_simple,
            "everyday": parsed_output.example_everyday,
            "context_specific": parsed_output.example_context,
        }
        word_forms = {
            "root_word": parsed_output.root_word,
            "prefix": parsed_output.prefix,
            "suffix": parsed_output.suffix,
            "related_forms": parsed_output.related_forms,
            "inflections": parsed_output.inflections,
            "synonyms": parsed_output.synonyms,
            "antonyms": parsed_output.antonyms,
        }
        learning_tips = {
            "memory_aid": parsed_output.memory_aid,
            "word_association": parsed_output.word_association,
            "common_usage_mistakes": parsed_output.common_usage_mistakes,
            "related_vocabulary": parsed_output.related_vocabulary,
        }

        norm = normalize_word(cleaned_word)
        ctx_hash = compute_context_hash(cleaned_context)
        existing = self.entry_repo.get_by_word_context(
            user_id=user_id,
            normalized_word=norm,
            language=payload.language,
            context_hash=ctx_hash,
        )

        if existing is not None:
            existing.word = cleaned_word
            existing.part_of_speech = parsed_output.part_of_speech
            existing.simple_definition = parsed_output.simple_definition
            existing.detailed_definition = parsed_output.detailed_definition
            existing.context_sentence = cleaned_context
            existing.context_meaning = parsed_output.context_meaning
            existing.context_explanation = context_explanation
            existing.simpler_sentence = parsed_output.simpler_sentence
            existing.alternative_meanings = parsed_output.alternative_meanings
            existing.example_sentences = example_sentences
            existing.pronunciation_metadata = pronunciation_meta
            existing.syllable_breakdown = syllable_breakdown
            existing.word_forms = word_forms
            existing.learning_tips = learning_tips
            existing.category = parsed_output.category
            existing.difficulty_level = parsed_output.difficulty_level
            existing.source_type = payload.source_type.value
            existing.source_document_id = payload.source_document_id
            existing.source_result_id = payload.source_result_id
            existing.source_quiz_id = payload.source_quiz_id
            existing.source_page_number = payload.source_page_number
            existing.source_reference_metadata = source_meta
            if payload.save_to_bank:
                existing.is_saved = True
            saved = self.entry_repo.save(existing)
            return _entry_to_response(saved)

        entry = VocabularyEntry(
            user_id=user_id,
            word=cleaned_word,
            normalized_word=norm,
            language=payload.language,
            context_hash=ctx_hash,
            part_of_speech=parsed_output.part_of_speech,
            simple_definition=parsed_output.simple_definition,
            detailed_definition=parsed_output.detailed_definition,
            context_sentence=cleaned_context,
            context_meaning=parsed_output.context_meaning,
            context_explanation=context_explanation,
            simpler_sentence=parsed_output.simpler_sentence,
            alternative_meanings=parsed_output.alternative_meanings,
            example_sentences=example_sentences,
            pronunciation_metadata=pronunciation_meta,
            syllable_breakdown=syllable_breakdown,
            word_forms=word_forms,
            learning_tips=learning_tips,
            category=parsed_output.category,
            difficulty_level=parsed_output.difficulty_level,
            is_saved=payload.save_to_bank,
            is_difficult=False,
            review_status=VocabularyReviewStatus.NEW.value,
            source_type=payload.source_type.value,
            source_document_id=payload.source_document_id,
            source_result_id=payload.source_result_id,
            source_quiz_id=payload.source_quiz_id,
            source_page_number=payload.source_page_number,
            source_reference_metadata=source_meta,
            next_review_at=datetime.now(timezone.utc),
        )
        created = self.entry_repo.create(entry)
        return _entry_to_response(created)

    def create_manual_entry(
        self,
        *,
        user_id: UUID,
        payload: VocabularyEntryCreateRequest,
    ) -> VocabularyEntryResponse:
        cleaned_word, cleaned_context = validate_word_explore_input(
            word=payload.word,
            context_sentence=payload.context_sentence,
            settings=self.settings,
        )
        syllable_breakdown = self.syllable_service.analyze(
            word=cleaned_word,
            language=payload.language,
        )
        pronunciation_meta = self.pronunciation_service.build_metadata(
            word=cleaned_word,
            pronunciation_guide=syllable_breakdown["segmented_display"],
            language=payload.language,
        )
        norm = normalize_word(cleaned_word)
        ctx_hash = compute_context_hash(cleaned_context)
        existing = self.entry_repo.get_by_word_context(
            user_id=user_id,
            normalized_word=norm,
            language=payload.language,
            context_hash=ctx_hash,
        )
        if existing is not None:
            existing.simple_definition = payload.simple_definition
            if payload.detailed_definition:
                existing.detailed_definition = payload.detailed_definition
            if payload.personal_notes is not None:
                existing.personal_notes = payload.personal_notes
            existing.is_saved = payload.is_saved
            existing.is_difficult = payload.is_difficult
            existing.category = payload.category
            saved = self.entry_repo.save(existing)
        else:
            entry = VocabularyEntry(
                user_id=user_id,
                word=cleaned_word,
                normalized_word=norm,
                language=payload.language,
                context_hash=ctx_hash,
                part_of_speech=payload.part_of_speech,
                simple_definition=payload.simple_definition,
                detailed_definition=payload.detailed_definition or payload.simple_definition,
                context_sentence=cleaned_context,
                context_meaning=payload.context_meaning or payload.simple_definition,
                context_explanation={
                    "meaning_in_context": payload.context_meaning or payload.simple_definition,
                    "why_used_here": "Saved manually to your vocabulary bank.",
                    "simpler_sentence": None,
                    "has_multiple_meanings": False,
                    "original_sentence_preserved": cleaned_context,
                },
                simpler_sentence=None,
                alternative_meanings=[],
                example_sentences={
                    "simple": payload.example_simple or f"We practiced the word {cleaned_word}.",
                    "everyday": payload.example_simple or "",
                    "context_specific": cleaned_context or "",
                },
                pronunciation_metadata=pronunciation_meta,
                syllable_breakdown=syllable_breakdown,
                word_forms={
                    "root_word": None,
                    "prefix": None,
                    "suffix": None,
                    "related_forms": [],
                    "inflections": [],
                    "synonyms": [],
                    "antonyms": [],
                },
                learning_tips={
                    "memory_aid": f"Break '{cleaned_word}' into {syllable_breakdown['segmented_display']}.",
                    "word_association": None,
                    "common_usage_mistakes": None,
                    "related_vocabulary": [],
                },
                category=payload.category,
                difficulty_level="custom",
                is_saved=payload.is_saved,
                is_difficult=payload.is_difficult,
                review_status=VocabularyReviewStatus.NEW.value,
                personal_notes=payload.personal_notes,
                source_type=VocabularySourceType.MANUAL.value,
                next_review_at=datetime.now(timezone.utc),
            )
            saved = self.entry_repo.create(entry)

        if payload.collection_id is not None:
            col = self.collection_repo.get_owned(
                collection_id=payload.collection_id,
                user_id=user_id,
            )
            self.collection_repo.attach_entry(collection=col, entry_id=saved.id)
            saved = self.entry_repo.get_owned(entry_id=saved.id, user_id=user_id)

        return _entry_to_response(saved)

    def get_entry(self, *, entry_id: UUID, user_id: UUID) -> VocabularyEntryResponse:
        entry = self.entry_repo.get_owned(entry_id=entry_id, user_id=user_id)
        return _entry_to_response(entry)

    def list_entries(
        self,
        *,
        user_id: UUID,
        page: int = 1,
        page_size: int = 20,
        saved_only: bool | None = None,
        difficult_only: bool | None = None,
        review_status: str | None = None,
        category: str | None = None,
        collection_id: UUID | None = None,
        search: str | None = None,
    ) -> tuple[list[VocabularyEntryResponse], int]:
        rows, total = self.entry_repo.list_entries(
            user_id=user_id,
            page=page,
            page_size=page_size,
            saved_only=saved_only,
            difficult_only=difficult_only,
            review_status=review_status,
            category=category,
            collection_id=collection_id,
            search=search,
        )
        return [_entry_to_response(r) for r in rows], total

    def update_entry(
        self,
        *,
        entry_id: UUID,
        user_id: UUID,
        payload: VocabularyEntryUpdateRequest,
    ) -> VocabularyEntryResponse:
        entry = self.entry_repo.get_owned(entry_id=entry_id, user_id=user_id)
        if payload.personal_notes is not None:
            entry.personal_notes = payload.personal_notes
        if payload.is_difficult is not None:
            entry.is_difficult = payload.is_difficult
        if payload.is_saved is not None:
            entry.is_saved = payload.is_saved
        if payload.category is not None:
            entry.category = payload.category
        if payload.review_status is not None:
            entry.review_status = payload.review_status.value
        saved = self.entry_repo.save(entry)
        return _entry_to_response(saved)

    def save_entry(
        self,
        *,
        entry_id: UUID,
        user_id: UUID,
        payload: VocabularySaveRequest,
    ) -> VocabularyEntryResponse:
        entry = self.entry_repo.get_owned(entry_id=entry_id, user_id=user_id)
        entry.is_saved = payload.is_saved
        saved = self.entry_repo.save(entry)
        if payload.collection_id is not None and payload.is_saved:
            col = self.collection_repo.get_owned(
                collection_id=payload.collection_id,
                user_id=user_id,
            )
            self.collection_repo.attach_entry(collection=col, entry_id=saved.id)
            saved = self.entry_repo.get_owned(entry_id=saved.id, user_id=user_id)
        return _entry_to_response(saved)

    def delete_entry(self, *, entry_id: UUID, user_id: UUID) -> None:
        entry = self.entry_repo.get_owned(entry_id=entry_id, user_id=user_id)
        self.entry_repo.delete(entry)


class CollectionService:
    """Manages user vocabulary collections."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = VocabularyCollectionRepository(db)
        self.entry_repo = VocabularyEntryRepository(db)

    @staticmethod
    def _to_response(col: VocabularyCollection) -> VocabularyCollectionResponse:
        return VocabularyCollectionResponse(
            id=col.id,
            user_id=col.user_id,
            name=col.name,
            description=col.description,
            color_tag=col.color_tag,
            entry_count=len(col.items or []),
            created_at=col.created_at,
            updated_at=col.updated_at,
        )

    def list_collections(self, *, user_id: UUID) -> list[VocabularyCollectionResponse]:
        return [self._to_response(c) for c in self.repo.list_owned(user_id=user_id)]

    def create_collection(
        self,
        *,
        user_id: UUID,
        payload: CollectionCreateRequest,
    ) -> VocabularyCollectionResponse:
        col = VocabularyCollection(
            user_id=user_id,
            name=payload.name.strip(),
            description=payload.description,
            color_tag=payload.color_tag,
        )
        created = self.repo.create(col)
        return self._to_response(created)

    def update_collection(
        self,
        *,
        collection_id: UUID,
        user_id: UUID,
        payload: CollectionUpdateRequest,
    ) -> VocabularyCollectionResponse:
        col = self.repo.get_owned(collection_id=collection_id, user_id=user_id)
        if payload.name is not None:
            col.name = payload.name.strip()
        if payload.description is not None:
            col.description = payload.description
        if payload.color_tag is not None:
            col.color_tag = payload.color_tag
        saved = self.repo.save(col)
        return self._to_response(saved)

    def delete_collection(self, *, collection_id: UUID, user_id: UUID) -> None:
        col = self.repo.get_owned(collection_id=collection_id, user_id=user_id)
        self.repo.delete(col)

    def attach_entry(
        self,
        *,
        collection_id: UUID,
        entry_id: UUID,
        user_id: UUID,
    ) -> VocabularyCollectionResponse:
        col = self.repo.get_owned(collection_id=collection_id, user_id=user_id)
        self.entry_repo.get_owned(entry_id=entry_id, user_id=user_id)
        updated = self.repo.attach_entry(collection=col, entry_id=entry_id)
        return self._to_response(updated)

    def detach_entry(
        self,
        *,
        collection_id: UUID,
        entry_id: UUID,
        user_id: UUID,
    ) -> VocabularyCollectionResponse:
        col = self.repo.get_owned(collection_id=collection_id, user_id=user_id)
        self.entry_repo.get_owned(entry_id=entry_id, user_id=user_id)
        updated = self.repo.detach_entry(collection=col, entry_id=entry_id)
        return self._to_response(updated)


class FlashcardAndReviewService:
    """Handles flashcard decks, review scheduling, and real vocabulary progress stats."""

    def __init__(self, db: Session, settings: WordsSettings | None = None) -> None:
        self.db = db
        self.settings = settings or get_words_settings()
        self.entry_repo = VocabularyEntryRepository(db)
        self.col_repo = VocabularyCollectionRepository(db)
        self.review_repo = FlashcardAndReviewRepository(db)

    def _apply_review_schedule(
        self,
        *,
        entry: VocabularyEntry,
        outcome: FlashcardReviewOutcome,
        session_id: UUID | None,
        response_time_ms: int | None,
    ) -> VocabularyReviewResponse:
        now = datetime.now(timezone.utc)
        previous_status = entry.review_status
        entry.review_count += 1
        entry.last_reviewed_at = now

        if outcome == FlashcardReviewOutcome.NEEDS_PRACTICE:
            entry.correct_streak = 0
            interval_days = 1
            entry.review_status = VocabularyReviewStatus.NEEDS_PRACTICE.value
        else:
            entry.correct_streak += 1
            idx = min(entry.correct_streak - 1, len(_KNOWN_INTERVAL_DAYS) - 1)
            interval_days = _KNOWN_INTERVAL_DAYS[idx]
            if entry.correct_streak >= 4:
                entry.review_status = VocabularyReviewStatus.MASTERED.value
            elif entry.correct_streak >= 2:
                entry.review_status = VocabularyReviewStatus.KNOWN.value
            else:
                entry.review_status = VocabularyReviewStatus.LEARNING.value

        next_review = now + timedelta(days=interval_days)
        entry.next_review_at = next_review
        updated_entry = self.entry_repo.save(entry)

        review = VocabularyReview(
            user_id=entry.user_id,
            entry_id=entry.id,
            session_id=session_id,
            outcome=outcome.value,
            previous_status=previous_status,
            new_status=updated_entry.review_status,
            scheduled_interval_days=interval_days,
            next_review_at=next_review,
            response_time_ms=response_time_ms,
            reviewed_at=now,
        )
        saved_review = self.review_repo.create_review(review)
        return VocabularyReviewResponse(
            id=saved_review.id,
            user_id=saved_review.user_id,
            entry_id=saved_review.entry_id,
            session_id=saved_review.session_id,
            outcome=saved_review.outcome,
            previous_status=saved_review.previous_status,
            new_status=saved_review.new_status,
            scheduled_interval_days=saved_review.scheduled_interval_days,
            next_review_at=saved_review.next_review_at,
            response_time_ms=saved_review.response_time_ms,
            reviewed_at=saved_review.reviewed_at,
            updated_entry=_entry_to_response(updated_entry),
        )

    def get_flashcard_deck(
        self,
        *,
        user_id: UUID,
        only_saved: bool = True,
        only_due: bool = False,
        only_difficult: bool = False,
        collection_id: UUID | None = None,
        limit: int = 20,
        shuffle: bool = False,
    ) -> list[VocabularyEntryResponse]:
        if collection_id is not None:
            self.col_repo.get_owned(collection_id=collection_id, user_id=user_id)
        rows, _ = self.entry_repo.list_entries(
            user_id=user_id,
            page=1,
            page_size=min(limit, self.settings.max_flashcard_deck_size),
            saved_only=True if only_saved else None,
            difficult_only=True if only_difficult else None,
            collection_id=collection_id,
            due_only=only_due,
        )
        items = [_entry_to_response(r) for r in rows]
        if shuffle:
            random.shuffle(items)
        return items

    def _hydrate_session(
        self, session_obj: VocabularyFlashcardSession
    ) -> FlashcardSessionResponse:
        card_ids = [UUID(eid) for eid in session_obj.entry_ids]
        entries = self.entry_repo.get_many_owned(
            entry_ids=card_ids,
            user_id=session_obj.user_id,
        )
        return FlashcardSessionResponse(
            id=session_obj.id,
            user_id=session_obj.user_id,
            title=session_obj.title,
            collection_id=session_obj.collection_id,
            entry_ids=session_obj.entry_ids,
            cards=[_entry_to_response(e) for e in entries],
            current_index=session_obj.current_index,
            reviewed_count=session_obj.reviewed_count,
            known_count=session_obj.known_count,
            needs_practice_count=session_obj.needs_practice_count,
            shuffled=session_obj.shuffled,
            status=session_obj.status,
            started_at=session_obj.started_at,
            completed_at=session_obj.completed_at,
            created_at=session_obj.created_at,
            updated_at=session_obj.updated_at,
        )

    def create_flashcard_session(
        self,
        *,
        user_id: UUID,
        payload: FlashcardSessionCreateRequest,
    ) -> FlashcardSessionResponse:
        if payload.collection_id is not None:
            self.col_repo.get_owned(
                collection_id=payload.collection_id,
                user_id=user_id,
            )

        if payload.entry_ids:
            entries = self.entry_repo.get_many_owned(
                entry_ids=payload.entry_ids,
                user_id=user_id,
            )
            if len(entries) != len(payload.entry_ids):
                raise InvalidWordInput(
                    "One or more selected vocabulary entries could not be accessed."
                )
        else:
            rows, _ = self.entry_repo.list_entries(
                user_id=user_id,
                page=1,
                page_size=min(payload.limit, self.settings.max_flashcard_deck_size),
                saved_only=True if payload.only_saved else None,
                difficult_only=True if payload.only_difficult else None,
                collection_id=payload.collection_id,
                due_only=payload.only_due,
            )
            entries = rows

        if not entries:
            raise InvalidWordInput(
                "No vocabulary cards match your deck selection. Save or explore words first."
            )

        ordered_ids = [str(e.id) for e in entries]
        if payload.shuffle:
            random.shuffle(ordered_ids)

        session_obj = VocabularyFlashcardSession(
            user_id=user_id,
            title=(payload.title or "Flashcard Review").strip(),
            collection_id=payload.collection_id,
            entry_ids=ordered_ids,
            current_index=0,
            reviewed_count=0,
            known_count=0,
            needs_practice_count=0,
            shuffled=payload.shuffle,
            status="in_progress",
        )
        created = self.review_repo.create_session(session_obj)
        return self._hydrate_session(created)

    def get_flashcard_session(
        self,
        *,
        session_id: UUID,
        user_id: UUID,
    ) -> FlashcardSessionResponse:
        session_obj = self.review_repo.get_session_owned(
            session_id=session_id,
            user_id=user_id,
        )
        return self._hydrate_session(session_obj)

    def submit_flashcard_review(
        self,
        *,
        session_id: UUID,
        user_id: UUID,
        payload: FlashcardReviewRequest,
    ) -> tuple[FlashcardSessionResponse, VocabularyReviewResponse]:
        session_obj = self.review_repo.get_session_owned(
            session_id=session_id,
            user_id=user_id,
        )
        if session_obj.status == "completed":
            raise FlashcardSessionConflict(
                "This flashcard session is already completed."
            )
        if str(payload.entry_id) not in session_obj.entry_ids:
            raise InvalidWordInput(
                "This vocabulary entry does not belong to the active flashcard session."
            )
        entry = self.entry_repo.get_owned(entry_id=payload.entry_id, user_id=user_id)
        review_resp = self._apply_review_schedule(
            entry=entry,
            outcome=payload.outcome,
            session_id=session_obj.id,
            response_time_ms=payload.response_time_ms,
        )
        session_obj.reviewed_count += 1
        if payload.outcome == FlashcardReviewOutcome.KNOWN:
            session_obj.known_count += 1
        else:
            session_obj.needs_practice_count += 1
        if session_obj.current_index + 1 < len(session_obj.entry_ids):
            session_obj.current_index += 1
        if session_obj.reviewed_count >= len(session_obj.entry_ids):
            session_obj.status = "completed"
            session_obj.completed_at = datetime.now(timezone.utc)
        saved_session = self.review_repo.save_session(session_obj)
        return self._hydrate_session(saved_session), review_resp

    def record_standalone_review(
        self,
        *,
        user_id: UUID,
        payload: StandaloneReviewRequest,
    ) -> VocabularyReviewResponse:
        entry = self.entry_repo.get_owned(entry_id=payload.entry_id, user_id=user_id)
        return self._apply_review_schedule(
            entry=entry,
            outcome=payload.outcome,
            session_id=None,
            response_time_ms=payload.response_time_ms,
        )

    def get_due_entries(
        self,
        *,
        user_id: UUID,
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[VocabularyEntryResponse], int]:
        rows, total = self.entry_repo.list_entries(
            user_id=user_id,
            page=page,
            page_size=page_size,
            saved_only=True,
            due_only=True,
        )
        return [_entry_to_response(r) for r in rows], total

    def get_statistics(self, *, user_id: UUID) -> VocabularyStatisticsResponse:
        entries, total_explored = self.entry_repo.list_entries(
            user_id=user_id,
            page=1,
            page_size=2000,
        )
        now = datetime.now(timezone.utc)
        total_saved = sum(1 for e in entries if e.is_saved)
        difficult_count = sum(1 for e in entries if e.is_difficult)
        status_counts: dict[str, int] = {
            s.value: 0 for s in VocabularyReviewStatus
        }
        due_count = 0
        for e in entries:
            status_counts[e.review_status] = status_counts.get(e.review_status, 0) + 1
            if e.is_saved:
                if e.next_review_at is None:
                    due_count += 1
                else:
                    next_dt = (
                        e.next_review_at.replace(tzinfo=timezone.utc)
                        if e.next_review_at.tzinfo is None
                        else e.next_review_at
                    )
                    if next_dt <= now:
                        due_count += 1

        reviews = self.review_repo.list_reviews_for_user(user_id=user_id)
        known_reviews = sum(
            1 for r in reviews if r.outcome == FlashcardReviewOutcome.KNOWN.value
        )
        needs_practice_reviews = sum(
            1 for r in reviews if r.outcome == FlashcardReviewOutcome.NEEDS_PRACTICE.value
        )
        total_reviews = len(reviews)
        accuracy = round((known_reviews / total_reviews) * 100.0, 2) if total_reviews > 0 else 0.0
        collections = self.col_repo.list_owned(user_id=user_id)

        return VocabularyStatisticsResponse(
            total_explored=total_explored,
            total_saved=total_saved,
            difficult_count=difficult_count,
            new_count=status_counts[VocabularyReviewStatus.NEW.value],
            learning_count=status_counts[VocabularyReviewStatus.LEARNING.value],
            needs_practice_count=status_counts[VocabularyReviewStatus.NEEDS_PRACTICE.value],
            revisit_count=status_counts[VocabularyReviewStatus.REVISIT.value],
            known_count=status_counts[VocabularyReviewStatus.KNOWN.value],
            mastered_count=status_counts[VocabularyReviewStatus.MASTERED.value],
            due_for_review_count=due_count,
            total_reviews_completed=total_reviews,
            known_reviews_count=known_reviews,
            needs_practice_reviews_count=needs_practice_reviews,
            accuracy_percentage=accuracy,
            total_collections=len(collections),
        )


class VocabularyPreferenceService:
    def __init__(self, db: Session) -> None:
        self.repo = VocabularyPreferenceRepository(db)

    def get_preferences(self, *, user_id: UUID) -> VocabularyPreference:
        return self.repo.get_or_create(user_id=user_id)

    def update_preferences(
        self,
        *,
        user_id: UUID,
        payload: VocabularyPreferenceUpdateRequest,
    ) -> VocabularyPreference:
        pref = self.repo.get_or_create(user_id=user_id)
        for field, value in payload.model_dump(exclude_unset=True).items():
            setattr(pref, field, value)
        return self.repo.save(pref)


__all__ = [
    "CollectionService",
    "FlashcardAndReviewService",
    "PronunciationService",
    "SyllableAnalysisService",
    "VocabularyPreferenceService",
    "VocabularyService",
]
