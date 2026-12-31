import logging
from collections.abc import Mapping
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

logger = logging.getLogger(__name__)


class AppError(Exception):
    """An expected failure with a message that is safe to show to the person."""

    def __init__(
        self,
        status_code: int,
        code: str,
        message: str,
        *,
        fields: Mapping[str, str] | None = None,
        headers: Mapping[str, str] | None = None,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.fields = dict(fields or {})
        self.headers = dict(headers or {})


def not_found(what: str) -> AppError:
    return AppError(404, "not_found", f"{what} was not found.")


def describe_problem(error: Mapping[str, Any]) -> str:
    """Turn one Pydantic error into a sentence for the person who filled in the form."""
    context = error.get("ctx") or {}
    is_text = isinstance(error.get("input"), str)
    match error["type"]:
        case "value_error":
            return str(error["msg"]).removeprefix("Value error, ")
        case "missing":
            return "This is required."
        case "too_short" | "string_too_short":
            return "This cannot be empty." if context.get("min_length") == 1 else "This is too short."
        case "too_long" | "string_too_long":
            unit = "characters" if is_text else "items"
            return f"Use {context.get('max_length')} {unit} or fewer."
        case "enum" | "literal_error":
            return "Choose one of the options."
        case _:
            return "This is not valid."


def _body(code: str, message: str, fields: Mapping[str, str] | None = None) -> dict[str, object]:
    return {"error": {"code": code, "message": message, "fields": dict(fields or {})}}


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def handle_app_error(_: Request, exc: AppError) -> JSONResponse:
        return JSONResponse(_body(exc.code, exc.message, exc.fields), status_code=exc.status_code, headers=exc.headers)

    @app.exception_handler(RequestValidationError)
    async def handle_validation(_: Request, exc: RequestValidationError) -> JSONResponse:
        fields: dict[str, str] = {}
        for error in exc.errors():
            path = ".".join(str(part) for part in error["loc"] if part not in {"body", "query", "path"})
            fields.setdefault(path or "body", describe_problem(error))
        return JSONResponse(_body("invalid", "Check the highlighted fields.", fields), status_code=422)

    @app.exception_handler(StarletteHTTPException)
    async def handle_http(_: Request, exc: StarletteHTTPException) -> JSONResponse:
        return JSONResponse(_body("http_error", str(exc.detail)), status_code=exc.status_code, headers=exc.headers)

    @app.exception_handler(Exception)
    async def handle_unexpected(request: Request, exc: Exception) -> JSONResponse:
        logger.error("Unhandled error on %s %s", request.method, request.url.path, exc_info=exc)
        return JSONResponse(_body("server_error", "Something failed on our side. Try again."), status_code=500)
