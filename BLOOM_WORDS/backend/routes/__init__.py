"""BLOOM_WORDS REST API routes under /api/v1/words."""

import math
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from pydantic import BaseModel

from AI_ENGINE.adapters import create_ai_provider
from AI_ENGINE.configuration import get_ai_settings
from BACKEND.app.core.health import health_registry
from BLOOM_WORDS.backend.dependencies import (
    AuthenticatedUser,
    get_collection_service,
    get_current_user,
    get_flashcard_review_service,
    get_vocabulary_preference_service,
    get_vocabulary_service,
    get_words_ai_provider,
    rate_limit_by_ip,
)
from BLOOM_WORDS.backend.schemas import (
    CollectionCreateRequest,
    CollectionDeleteResponse,
    CollectionEntryAttachRequest,
    CollectionUpdateRequest,
    FlashcardReviewRequest,
    FlashcardSessionCreateRequest,
    FlashcardSessionResponse,
    StandaloneReviewRequest,
    VocabularyCollectionListResponse,
    VocabularyCollectionResponse,
    VocabularyDeleteResponse,
    VocabularyEntryCreateRequest,
    VocabularyEntryListResponse,
    VocabularyEntryResponse,
    VocabularyEntryUpdateRequest,
    VocabularyPreferenceResponse,
    VocabularyPreferenceUpdateRequest,
    VocabularyReviewResponse,
    VocabularySaveRequest,
    VocabularyStatisticsResponse,
    WordExploreRequest,
)
from BLOOM_WORDS.backend.services import (
    CollectionService,
    FlashcardAndReviewService,
    VocabularyPreferenceService,
    VocabularyService,
)
from SHARED.api_contracts import FeatureHealthReport, PaginationMeta

router = APIRouter(tags=["BLOOM WORDS"])


class FlashcardReviewSubmissionResponse(BaseModel):
    session: FlashcardSessionResponse
    review: VocabularyReviewResponse


class FlashcardDeckResponse(BaseModel):
    cards: list[VocabularyEntryResponse]
    total_cards: int


@router.post(
    "/explore",
    response_model=VocabularyEntryResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Explore a word or phrase in context with syllables, definitions, examples, and tips",
    dependencies=[Depends(rate_limit_by_ip)],
)
def explore_word(
    payload: WordExploreRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: VocabularyService = Depends(get_vocabulary_service),
) -> VocabularyEntryResponse:
    return service.explore_word(user_id=current_user.id, payload=payload)


@router.get(
    "/explore/{entry_id}",
    response_model=VocabularyEntryResponse,
    summary="Get an explored vocabulary entry",
)
def get_explored_entry(
    entry_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: VocabularyService = Depends(get_vocabulary_service),
) -> VocabularyEntryResponse:
    return service.get_entry(entry_id=entry_id, user_id=current_user.id)


@router.get(
    "/search",
    response_model=VocabularyEntryListResponse,
    summary="Search explored and saved vocabulary entries",
)
def search_entries(
    q: str = Query(default="", max_length=120),
    saved_only: bool | None = Query(default=None),
    difficult_only: bool | None = Query(default=None),
    review_status: str | None = Query(default=None),
    category: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: VocabularyService = Depends(get_vocabulary_service),
) -> VocabularyEntryListResponse:
    items, total = service.list_entries(
        user_id=current_user.id,
        page=page,
        page_size=page_size,
        saved_only=saved_only,
        difficult_only=difficult_only,
        review_status=review_status,
        category=category,
        search=q or None,
    )
    total_pages = math.ceil(total / page_size) if total > 0 else 0
    return VocabularyEntryListResponse(
        items=items,
        pagination=PaginationMeta(
            page=page,
            page_size=page_size,
            total_items=total,
            total_pages=total_pages,
        ),
    )


@router.post(
    "/entries",
    response_model=VocabularyEntryResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a manual vocabulary entry in the user's bank",
)
def create_entry(
    payload: VocabularyEntryCreateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: VocabularyService = Depends(get_vocabulary_service),
) -> VocabularyEntryResponse:
    return service.create_manual_entry(user_id=current_user.id, payload=payload)


@router.get(
    "/entries",
    response_model=VocabularyEntryListResponse,
    summary="List vocabulary entries in the user's history or vocabulary bank",
)
def list_entries(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    saved_only: bool | None = Query(default=None),
    difficult_only: bool | None = Query(default=None),
    review_status: str | None = Query(default=None),
    category: str | None = Query(default=None),
    collection_id: UUID | None = Query(default=None),
    search: str | None = Query(default=None, max_length=120),
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: VocabularyService = Depends(get_vocabulary_service),
) -> VocabularyEntryListResponse:
    items, total = service.list_entries(
        user_id=current_user.id,
        page=page,
        page_size=page_size,
        saved_only=saved_only,
        difficult_only=difficult_only,
        review_status=review_status,
        category=category,
        collection_id=collection_id,
        search=search,
    )
    total_pages = math.ceil(total / page_size) if total > 0 else 0
    return VocabularyEntryListResponse(
        items=items,
        pagination=PaginationMeta(
            page=page,
            page_size=page_size,
            total_items=total,
            total_pages=total_pages,
        ),
    )


@router.get(
    "/entries/{entry_id}",
    response_model=VocabularyEntryResponse,
    summary="Get a vocabulary entry by ID",
)
def get_entry(
    entry_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: VocabularyService = Depends(get_vocabulary_service),
) -> VocabularyEntryResponse:
    return service.get_entry(entry_id=entry_id, user_id=current_user.id)


@router.patch(
    "/entries/{entry_id}",
    response_model=VocabularyEntryResponse,
    summary="Update personal notes, difficulty, category, or review status",
)
def update_entry(
    entry_id: UUID,
    payload: VocabularyEntryUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: VocabularyService = Depends(get_vocabulary_service),
) -> VocabularyEntryResponse:
    return service.update_entry(entry_id=entry_id, user_id=current_user.id, payload=payload)


@router.delete(
    "/entries/{entry_id}",
    response_model=VocabularyDeleteResponse,
    summary="Delete a vocabulary entry",
)
def delete_entry(
    entry_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: VocabularyService = Depends(get_vocabulary_service),
) -> VocabularyDeleteResponse:
    service.delete_entry(entry_id=entry_id, user_id=current_user.id)
    return VocabularyDeleteResponse(deleted=True, entry_id=entry_id)


@router.post(
    "/entries/{entry_id}/save",
    response_model=VocabularyEntryResponse,
    summary="Save or unsave a vocabulary entry in the user's personal vocabulary bank",
)
def save_entry(
    entry_id: UUID,
    payload: VocabularySaveRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: VocabularyService = Depends(get_vocabulary_service),
) -> VocabularyEntryResponse:
    return service.save_entry(entry_id=entry_id, user_id=current_user.id, payload=payload)


@router.get(
    "/collections",
    response_model=VocabularyCollectionListResponse,
    summary="List vocabulary collections",
)
def list_collections(
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: CollectionService = Depends(get_collection_service),
) -> VocabularyCollectionListResponse:
    return VocabularyCollectionListResponse(
        items=service.list_collections(user_id=current_user.id)
    )


@router.post(
    "/collections",
    response_model=VocabularyCollectionResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a vocabulary collection",
)
def create_collection(
    payload: CollectionCreateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: CollectionService = Depends(get_collection_service),
) -> VocabularyCollectionResponse:
    return service.create_collection(user_id=current_user.id, payload=payload)


@router.patch(
    "/collections/{collection_id}",
    response_model=VocabularyCollectionResponse,
    summary="Update a vocabulary collection",
)
def update_collection(
    collection_id: UUID,
    payload: CollectionUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: CollectionService = Depends(get_collection_service),
) -> VocabularyCollectionResponse:
    return service.update_collection(
        collection_id=collection_id,
        user_id=current_user.id,
        payload=payload,
    )


@router.delete(
    "/collections/{collection_id}",
    response_model=CollectionDeleteResponse,
    summary="Delete a vocabulary collection",
)
def delete_collection(
    collection_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: CollectionService = Depends(get_collection_service),
) -> CollectionDeleteResponse:
    service.delete_collection(collection_id=collection_id, user_id=current_user.id)
    return CollectionDeleteResponse(deleted=True, collection_id=collection_id)


@router.post(
    "/collections/{collection_id}/entries",
    response_model=VocabularyCollectionResponse,
    summary="Add a vocabulary entry to a collection",
)
def attach_entry_to_collection(
    collection_id: UUID,
    payload: CollectionEntryAttachRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: CollectionService = Depends(get_collection_service),
) -> VocabularyCollectionResponse:
    return service.attach_entry(
        collection_id=collection_id,
        entry_id=payload.entry_id,
        user_id=current_user.id,
    )


@router.delete(
    "/collections/{collection_id}/entries/{entry_id}",
    response_model=VocabularyCollectionResponse,
    summary="Remove a vocabulary entry from a collection",
)
def detach_entry_from_collection(
    collection_id: UUID,
    entry_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: CollectionService = Depends(get_collection_service),
) -> VocabularyCollectionResponse:
    return service.detach_entry(
        collection_id=collection_id,
        entry_id=entry_id,
        user_id=current_user.id,
    )


@router.get(
    "/flashcards",
    response_model=FlashcardDeckResponse,
    summary="Fetch flashcard deck from saved vocabulary",
)
def get_flashcards(
    only_saved: bool = Query(default=True),
    only_due: bool = Query(default=False),
    only_difficult: bool = Query(default=False),
    collection_id: UUID | None = Query(default=None),
    limit: int = Query(default=20, ge=1, le=50),
    shuffle: bool = Query(default=False),
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: FlashcardAndReviewService = Depends(get_flashcard_review_service),
) -> FlashcardDeckResponse:
    cards = service.get_flashcard_deck(
        user_id=current_user.id,
        only_saved=only_saved,
        only_due=only_due,
        only_difficult=only_difficult,
        collection_id=collection_id,
        limit=limit,
        shuffle=shuffle,
    )
    return FlashcardDeckResponse(cards=cards, total_cards=len(cards))


@router.post(
    "/flashcards/sessions",
    response_model=FlashcardSessionResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Start a flashcard practice session",
)
def create_flashcard_session(
    payload: FlashcardSessionCreateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: FlashcardAndReviewService = Depends(get_flashcard_review_service),
) -> FlashcardSessionResponse:
    return service.create_flashcard_session(user_id=current_user.id, payload=payload)


@router.get(
    "/flashcards/sessions/{session_id}",
    response_model=FlashcardSessionResponse,
    summary="Get flashcard practice session state",
)
def get_flashcard_session(
    session_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: FlashcardAndReviewService = Depends(get_flashcard_review_service),
) -> FlashcardSessionResponse:
    return service.get_flashcard_session(session_id=session_id, user_id=current_user.id)


@router.post(
    "/flashcards/sessions/{session_id}/review",
    response_model=FlashcardReviewSubmissionResponse,
    summary="Record a flashcard review inside a session",
)
def submit_flashcard_review(
    session_id: UUID,
    payload: FlashcardReviewRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: FlashcardAndReviewService = Depends(get_flashcard_review_service),
) -> FlashcardReviewSubmissionResponse:
    session_resp, review_resp = service.submit_flashcard_review(
        session_id=session_id,
        user_id=current_user.id,
        payload=payload,
    )
    return FlashcardReviewSubmissionResponse(session=session_resp, review=review_resp)


@router.post(
    "/reviews",
    response_model=VocabularyReviewResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Record a standalone vocabulary review and update spaced schedule",
)
def create_review(
    payload: StandaloneReviewRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: FlashcardAndReviewService = Depends(get_flashcard_review_service),
) -> VocabularyReviewResponse:
    return service.record_standalone_review(user_id=current_user.id, payload=payload)


@router.get(
    "/reviews/due",
    response_model=VocabularyEntryListResponse,
    summary="List saved vocabulary words due for review",
)
def list_due_reviews(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: FlashcardAndReviewService = Depends(get_flashcard_review_service),
) -> VocabularyEntryListResponse:
    items, total = service.get_due_entries(
        user_id=current_user.id,
        page=page,
        page_size=page_size,
    )
    total_pages = math.ceil(total / page_size) if total > 0 else 0
    return VocabularyEntryListResponse(
        items=items,
        pagination=PaginationMeta(
            page=page,
            page_size=page_size,
            total_items=total,
            total_pages=total_pages,
        ),
    )


@router.get(
    "/statistics",
    response_model=VocabularyStatisticsResponse,
    summary="Get real database-backed vocabulary learning statistics",
)
def get_statistics(
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: FlashcardAndReviewService = Depends(get_flashcard_review_service),
) -> VocabularyStatisticsResponse:
    return service.get_statistics(user_id=current_user.id)


@router.get(
    "/preferences",
    response_model=VocabularyPreferenceResponse,
    summary="Get user vocabulary learning preferences",
)
def get_preferences(
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: VocabularyPreferenceService = Depends(get_vocabulary_preference_service),
) -> VocabularyPreferenceResponse:
    pref = service.get_preferences(user_id=current_user.id)
    return VocabularyPreferenceResponse.model_validate(pref)


@router.put(
    "/preferences",
    response_model=VocabularyPreferenceResponse,
    summary="Update user vocabulary learning preferences",
)
def update_preferences(
    payload: VocabularyPreferenceUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: VocabularyPreferenceService = Depends(get_vocabulary_preference_service),
) -> VocabularyPreferenceResponse:
    pref = service.update_preferences(user_id=current_user.id, payload=payload)
    return VocabularyPreferenceResponse.model_validate(pref)


def register_words_health() -> None:
    def _probe() -> FeatureHealthReport:
        provider = create_ai_provider(get_ai_settings())
        configured = provider.is_configured()
        return FeatureHealthReport(
            name="bloom_words",
            status="healthy" if configured else "degraded",
            details={"ai_provider": provider.provider_name, "ai_configured": configured},
        )

    health_registry.register("bloom_words", _probe)


__all__ = ["register_words_health", "router"]
