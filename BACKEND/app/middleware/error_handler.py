"""Centralized exception handlers ensuring safe, structured error responses."""

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from BACKEND.app.core.logging import correlation_id_ctx, get_logger
from SHARED.errors import AppBaseError, ErrorResponse

_logger = get_logger("errors")


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppBaseError)
    async def handle_app_error(_request: Request, exc: AppBaseError) -> JSONResponse:
        body = ErrorResponse(
            error_code=exc.error_code,
            message=exc.message,
            correlation_id=correlation_id_ctx.get(),
            details=exc.details,
        )
        return JSONResponse(status_code=exc.status_code, content=body.model_dump())

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        _request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        safe_errors = [
            {
                "loc": [str(part) for part in err.get("loc", ())],
                "msg": str(err.get("msg", "Invalid value")),
                "type": str(err.get("type", "value_error")),
            }
            for err in exc.errors()
        ]
        body = ErrorResponse(
            error_code="VALIDATION_ERROR",
            message="Request validation failed.",
            correlation_id=correlation_id_ctx.get(),
            details={"errors": safe_errors},
        )
        return JSONResponse(status_code=422, content=body.model_dump())

    @app.exception_handler(HTTPException)
    async def handle_http_exception(
        _request: Request, exc: HTTPException
    ) -> JSONResponse:
        body = ErrorResponse(
            error_code=f"HTTP_{exc.status_code}",
            message=str(exc.detail) if exc.detail else "Request failed.",
            correlation_id=correlation_id_ctx.get(),
        )
        return JSONResponse(status_code=exc.status_code, content=body.model_dump())

    @app.exception_handler(Exception)
    async def handle_unexpected_error(
        request: Request, exc: Exception
    ) -> JSONResponse:
        _logger.exception(
            "unhandled_exception",
            extra={
                "extra_fields": {
                    "method": request.method,
                    "path": request.url.path,
                    "error_type": type(exc).__name__,
                }
            },
        )
        body = ErrorResponse(
            error_code="INTERNAL_SERVER_ERROR",
            message="An unexpected internal error occurred.",
            correlation_id=correlation_id_ctx.get(),
        )
        return JSONResponse(status_code=500, content=body.model_dump())


__all__ = ["register_exception_handlers"]
