import logging
from collections.abc import Awaitable, Callable

from starlette.requests import Request
from starlette.responses import JSONResponse, Response


class UnhandledExceptionMiddleware:
    """Prevent implementation details from escaping in unexpected 500 responses."""

    def __init__(self, app: Callable[..., Awaitable[Response]]) -> None:
        self.app = app
        self.logger = logging.getLogger("app.middleware.unhandled_exceptions")

    async def __call__(self, scope: dict, receive: Callable, send: Callable) -> None:
        if scope.get("type") != "http":
            await self.app(scope, receive, send)
            return

        request = Request(scope, receive=receive)
        try:
            await self.app(scope, receive, send)
        except Exception:
            request_id = getattr(request.state, "request_id", "-")
            self.logger.exception(
                "Unhandled exception for %s %s (request_id=%s)",
                request.method,
                request.url.path,
                request_id,
            )
            response = JSONResponse(
                status_code=500,
                content={"detail": "Internal server error."},
                headers={"x-request-id": request_id} if request_id != "-" else None,
            )
            await response(scope, receive, send)
