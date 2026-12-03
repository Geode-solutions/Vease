"""HTTP client of a running Vease, and the error it raises."""

from __future__ import annotations

import logging
import time
from collections.abc import Callable
from typing import Any

import requests

logger = logging.getLogger(__name__)

READY_ROUTE = "/api/microservice/app/get_is_app_ready"
CONTROLLER_ROUTE = "/api/controller"
MCP_ROUTE = "/mcp"
# Loading a large file waits on the back: the server itself gives up after 2 minutes
DEFAULT_REQUEST_TIMEOUT = 300.0
DEFAULT_READY_TIMEOUT = 120.0
READY_POLL_INTERVAL = 1.0


class VeaseError(RuntimeError):
    """A request Vease refused or could not run; message is the reason Vease gave."""

    def __init__(self, status_code: int | None, message: str, data: Any = None):
        super().__init__(
            f"{status_code}: {message}" if status_code is not None else message
        )
        self.status_code = status_code
        self.message = message
        self.data = data


def error_message(payload: Any) -> str | None:
    """Reason of a Vease error body, whichever server layer produced it."""
    if not isinstance(payload, dict):
        return None
    # Typed routes send {code, name, description}; h3 errors {statusMessage, message, data}
    for key in ("description", "message", "statusMessage"):
        value = payload.get(key)
        if isinstance(value, str) and value:
            return value
    return error_message(payload.get("data"))


class VeaseClient:
    """HTTP client of a running Vease app; app_url is its root, e.g. http://localhost:3000."""

    def __init__(
        self, app_url: str, request_timeout: float | None = DEFAULT_REQUEST_TIMEOUT
    ):
        self.app_url = app_url.rstrip("/")
        self.base_url = self.app_url + CONTROLLER_ROUTE
        self.request_timeout = request_timeout
        self.session = requests.Session()

    @property
    def mcp_url(self) -> str:
        """MCP endpoint of this Vease, for agents that drive it through tools."""
        return self.app_url + MCP_ROUTE

    def is_ready(self) -> bool:
        """Whether Vease is open and can run commands; False while it cannot be reached."""
        try:
            response = self.session.get(
                self.app_url + READY_ROUTE, timeout=READY_POLL_INTERVAL * 5
            )
            status = response.json() if response.ok else None
        except (requests.RequestException, ValueError):
            return False
        return isinstance(status, dict) and bool(status.get("isReady"))

    def wait_until_ready(
        self,
        timeout: float = DEFAULT_READY_TIMEOUT,
        is_alive: Callable[[], bool] | None = None,
    ) -> None:
        """Block until Vease can run commands.

        Raises TimeoutError after timeout seconds, or VeaseError as soon as is_alive (the
        launched process check) returns False.
        """
        deadline = time.monotonic() + timeout
        while not self.is_ready():
            if is_alive is not None and not is_alive():
                raise VeaseError(None, "Vease exited before it was ready")
            if time.monotonic() >= deadline:
                raise TimeoutError(
                    f"Vease at {self.app_url} was not ready after {timeout:g}s"
                )
            logger.info("Vease not ready yet, retrying...")
            time.sleep(READY_POLL_INTERVAL)
        logger.info("Vease is ready")

    def close(self) -> None:
        """Close the HTTP session; Vease itself keeps running."""
        self.session.close()

    def _url(self, path: str) -> str:
        return f"{self.base_url}/{path.lstrip('/')}"

    def _request(self, method: str, path: str, **kwargs: Any) -> Any:
        url = self._url(path)
        try:
            response = self.session.request(
                method, url, timeout=self.request_timeout, **kwargs
            )
        except requests.RequestException as error:
            raise VeaseError(
                None, f"Could not reach Vease at {url}: {error}"
            ) from error
        logger.debug("Request: %s %s => %s", method, url, response.status_code)
        try:
            data = response.json()
        except ValueError:
            data = response.text

        if not response.ok:
            message = error_message(data) or (data if isinstance(data, str) else "")
            raise VeaseError(response.status_code, message or "Vease API error", data)

        # Every controller schema declares this {statusCode, response} wrapper
        if isinstance(data, dict) and "response" in data and "statusCode" in data:
            return data["response"]
        return data

    def get(self, path: str, params: dict[str, Any] | None = None) -> Any:
        """GET a controller route (path relative to /api/controller); returns its response."""
        return self._request("GET", path, params=params)

    def post(
        self,
        path: str,
        json: dict[str, Any] | None = None,
        files: dict[str, Any] | None = None,
    ) -> Any:
        """POST to a controller route with a JSON body or files; returns its response."""
        return self._request("POST", path, json=json, files=files)
