"""Central API route registry mounting top-level BLOOM_* feature routers."""

from fastapi import APIRouter

from BACKEND.app.api.routes.appearance import router as appearance_router
from BACKEND.app.authentication.routes import router as auth_router
from BLOOM_CONNECT.backend.routes import (
    register_connect_health,
    router as connect_router,
)
from BLOOM_LENS.backend.routes import (
    register_lens_health,
    router as lens_router,
)
from BLOOM_NOTES.backend.routes import (
    register_notes_health,
    router as notes_router,
)
from BLOOM_QUIZ.backend.routes import (
    register_quiz_health,
    router as quiz_router,
)
from BLOOM_READER.backend.routes import register_reader_health, router as reader_router
from BLOOM_SIMPLIFY.backend.routes import (
    register_simplify_health,
    router as simplify_router,
)
from BLOOM_VISUAL.backend.routes import (
    register_visual_health,
    router as visual_router,
)
from BLOOM_VOICE.backend.routes import (
    register_voice_health,
    router as voice_router,
)
from BLOOM_WORDS.backend.routes import (
    register_words_health,
    router as words_router,
)

api_router = APIRouter()
api_router.include_router(auth_router, prefix="/auth")
api_router.include_router(appearance_router)
api_router.include_router(reader_router, prefix="/reader")
api_router.include_router(simplify_router, prefix="/simplify")
api_router.include_router(voice_router, prefix="/voice")
api_router.include_router(visual_router, prefix="/visual")
api_router.include_router(quiz_router, prefix="/quiz")
api_router.include_router(words_router, prefix="/words")
api_router.include_router(notes_router, prefix="/notes")
api_router.include_router(lens_router, prefix="/lens")
api_router.include_router(connect_router, prefix="/connect")


def register_feature_health_probes() -> None:
    register_reader_health()
    register_simplify_health()
    register_voice_health()
    register_visual_health()
    register_quiz_health()
    register_words_health()
    register_notes_health()
    register_lens_health()
    register_connect_health()


__all__ = ["api_router", "register_feature_health_probes"]
