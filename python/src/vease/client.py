"""HTTP client of a running Vease, and the error it raises."""

from __future__ import annotations

import logging
import re
import time
from collections.abc import Callable
from typing import Any

import requests

logger = logging.getLogger(__name__)

READY_ROUTE = "/api/microservice/app/get_is_app_ready"
CONTROLLER_ROUTE = "/api/controller"
MCP_ROUTE = "/mcp"
# The Vease that Vease.connect() connects to without a url, and its token
URL_ENV = "VEASE_URL"
TOKEN_ENV = "VEASE_TOKEN"
# Visible ASCII characters: what a header can carry after "Bearer "
TOKEN_PATTERN = re.compile(r"[!-~]+")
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


class _TokenSession(requests.Session):
    """A session that sends token, which a ~/.netrc login for the host never replaces."""

    def __init__(self, token: str):
        super().__init__()
        self._token = token
        # As a plain session header, the token would give way to ~/.netrc
        self.auth = self._authorize

    def _authorize(self, request: requests.PreparedRequest) -> requests.PreparedRequest:
        request.headers["Authorization"] = f"Bearer {self._token}"
        return request

    def rebuild_auth(
        self, prepared_request: requests.PreparedRequest, response: requests.Response
    ) -> None:
        """After a redirect: keep the token on the same host, drop it for another one."""
        # requests would apply ~/.netrc on the same host too
        if self.should_strip_auth(response.request.url, prepared_request.url):
            super().rebuild_auth(prepared_request, response)


class VeaseClient:
    """HTTP client of a running Vease app; app_url is its root, e.g. http://localhost:3000.

    token: the token of a cloud Vease, sent with every request; a desktop Vease needs none.
    """

    def __init__(
        self,
        app_url: str,
        request_timeout: float | None = DEFAULT_REQUEST_TIMEOUT,
        token: str | None = None,
    ):
        self.app_url = app_url.rstrip("/")
        self.base_url = self.app_url + CONTROLLER_ROUTE
        self.request_timeout = request_timeout
        self.session = requests.Session()
        token = (token or "").strip()
        if token:
            # requests would quote a malformed token in its error
            if TOKEN_PATTERN.fullmatch(token) is None:
                raise ValueError(
                    "token must be the token alone, without spaces, line breaks or "
                    "a Bearer prefix"
                )
            self.session = _TokenSession(token)

    @property
    def mcp_url(self) -> str:
        """MCP endpoint of this Vease, for agents that drive it through tools."""
        return self.app_url + MCP_ROUTE

    def is_ready(self) -> bool:
        """Whether Vease is open and can run commands; False while it cannot be reached."""
        try:
            return self._ready_or_refused()
        except VeaseError:
            return False

    def _ready_or_refused(self) -> bool:
        """is_ready(), but raises VeaseError on a 401: waiting would not change it."""
        try:
            response = self.session.get(
                self.app_url + READY_ROUTE, timeout=READY_POLL_INTERVAL * 5
            )
            if response.status_code == 401:
                raise VeaseError(
                    401,
                    f"Vease at {self.app_url} needs its token, and got none or a wrong "
                    f"one: pass token= to Vease.connect(), or set ${URL_ENV} and "
                    f"${TOKEN_ENV} and call it without a url",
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

        Raises TimeoutError after timeout seconds, or VeaseError as soon as Vease refuses
        the token (status_code 401) or is_alive (the launched process check) returns False.
        """
        deadline = time.monotonic() + timeout
        while not self._ready_or_refused():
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
