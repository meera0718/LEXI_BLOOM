"""Domain-specific exceptions for BLOOM_QUIZ."""

from SHARED.errors import AppBaseError, AuthorizationError, ResourceNotFoundError


class QuizNotFound(ResourceNotFoundError):
    error_code = "QUIZ_NOT_FOUND"
    default_message = "The requested quiz was not found."


class QuizAttemptNotFound(ResourceNotFoundError):
    error_code = "QUIZ_ATTEMPT_NOT_FOUND"
    default_message = "The requested quiz attempt was not found."


class QuizQuestionNotFound(ResourceNotFoundError):
    error_code = "QUIZ_QUESTION_NOT_FOUND"
    default_message = "The requested quiz question was not found."


class QuizAccessDenied(AuthorizationError):
    error_code = "QUIZ_ACCESS_DENIED"
    default_message = "You do not have permission to access this quiz resource."


class InvalidQuizInput(AppBaseError):
    status_code = 422
    error_code = "INVALID_QUIZ_INPUT"
    default_message = "Quiz generation parameters or answer payload are invalid."


class QuizStructureError(AppBaseError):
    status_code = 502
    error_code = "INVALID_QUIZ_STRUCTURE"
    default_message = "Generated quiz structure failed validation."


class QuizAttemptConflict(AppBaseError):
    status_code = 409
    error_code = "QUIZ_ATTEMPT_ALREADY_SUBMITTED"
    default_message = "This quiz attempt has already been submitted."


class QuizResultsNotAvailable(AppBaseError):
    status_code = 409
    error_code = "QUIZ_RESULTS_NOT_READY"
    default_message = "Quiz results and answers are only available after submission."


__all__ = [
    "InvalidQuizInput",
    "QuizAccessDenied",
    "QuizAttemptConflict",
    "QuizAttemptNotFound",
    "QuizNotFound",
    "QuizQuestionNotFound",
    "QuizResultsNotAvailable",
    "QuizStructureError",
]
