"""History retrieval, comparison, and deletion service for BLOOM_SIMPLIFY."""

from uuid import UUID

from sqlalchemy.orm import Session

from BLOOM_SIMPLIFY.backend.models import SimplificationResult
from BLOOM_SIMPLIFY.backend.repositories import SimplificationResultRepository
from BLOOM_SIMPLIFY.backend.schemas import (
    AlignedParagraphPair,
    SimplificationCompareResponse,
    SimplificationHistoryItem,
)
from BLOOM_SIMPLIFY.backend.utils import make_preview, split_paragraphs


class SimplifyHistoryService:
    def __init__(self, db: Session) -> None:
        self._db = db
        self._results = SimplificationResultRepository(db)

    def get_result(self, *, result_id: UUID, user_id: UUID) -> SimplificationResult:
        return self._results.get_owned_or_raise(result_id, user_id)

    def list_history(
        self,
        *,
        user_id: UUID,
        page: int = 1,
        page_size: int = 20,
        simplification_mode: str | None = None,
        source_document_id: UUID | None = None,
    ) -> tuple[list[SimplificationHistoryItem], int]:
        rows, total = self._results.list_history_for_user(
            user_id=user_id,
            page=page,
            page_size=page_size,
            simplification_mode=simplification_mode,
            source_document_id=source_document_id,
        )
        items = [
            SimplificationHistoryItem(
                id=row.id,
                job_id=row.job_id,
                simplification_mode=row.simplification_mode,
                source_document_id=row.source_document_id,
                source_page_number=row.source_page_number,
                source_section_id=row.source_section_id,
                original_preview=make_preview(row.original_text),
                simplified_preview=make_preview(row.simplified_text),
                created_at=row.created_at,
            )
            for row in rows
        ]
        return items, total

    def build_comparison(
        self, *, result_id: UUID, user_id: UUID
    ) -> SimplificationCompareResponse:
        res = self._results.get_owned_or_raise(result_id, user_id)
        orig_paras = split_paragraphs(res.original_text)
        simp_paras = split_paragraphs(res.simplified_text)
        pair_count = max(len(orig_paras), len(simp_paras))
        pairs = [
            AlignedParagraphPair(
                index=i + 1,
                original=orig_paras[i] if i < len(orig_paras) else "",
                simplified=simp_paras[i] if i < len(simp_paras) else "",
            )
            for i in range(pair_count)
        ]
        return SimplificationCompareResponse(
            result_id=res.id,
            simplification_mode=res.simplification_mode,
            original_text=res.original_text,
            simplified_text=res.simplified_text,
            paragraph_pairs=pairs,
            key_concepts=list(res.key_concepts or []),
            warnings=list(res.warnings or []),
        )

    def delete_result(self, *, result_id: UUID, user_id: UUID) -> None:
        res = self._results.get_owned_or_raise(result_id, user_id)
        self._results.delete(res)
        self._db.commit()


__all__ = ["SimplifyHistoryService"]
