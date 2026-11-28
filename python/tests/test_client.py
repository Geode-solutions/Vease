from __future__ import annotations

from typing import Any

import pytest
import requests

from vease_scripting import VeaseScripting
from vease_scripting import client as client_module
from vease_scripting.client import VeaseClient, VeaseError, error_message


class Response:
    def __init__(self, status: int, payload: Any):
        self.status_code = status
        self.ok = status < 400
        self.payload = payload
        self.text = str(payload)

    def json(self) -> Any:
        if isinstance(self.payload, str):
            # What requests raises for a body that is not JSON
            raise ValueError("not JSON")  # noqa: TRY004
        return self.payload


class Session:
    """Answers each request with the next item of answers; an exception item is raised."""

    def __init__(self, *answers: Any):
        self.answers = list(answers)
        self.urls: list[str] = []
        self.timeouts: list[Any] = []

    def _next(self, url: str, timeout: Any) -> Any:
        self.urls.append(url)
        self.timeouts.append(timeout)
        answer = self.answers.pop(0) if len(self.answers) > 1 else self.answers[0]
        if isinstance(answer, BaseException):
            raise answer
        return answer

    def request(self, method: str, url: str, timeout: Any = None, **kwargs: Any) -> Any:
        return self._next(url, timeout)

    def get(self, url: str, timeout: Any = None, **kwargs: Any) -> Any:
        return self._next(url, timeout)

    def close(self) -> None:
        pass


def client_with(session: Session, request_timeout: float | None = 300) -> VeaseClient:
    client = VeaseClient("http://127.0.0.1:3000/", request_timeout)
    client.session = session  # type: ignore[assignment]
    return client


@pytest.fixture
def no_sleep(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(client_module.time, "sleep", lambda _: None)


def test_urls_derive_from_the_app_url():
    client = VeaseClient("http://127.0.0.1:3000/")

    assert client.base_url == "http://127.0.0.1:3000/api/controller"
    assert client.mcp_url == "http://127.0.0.1:3000/mcp"


@pytest.mark.parametrize(
    "payload",
    [
        # Typed routes
        {"code": 400, "name": "Bad Request", "description": "No data with id"},
        # h3 createError
        {
            "statusCode": 503,
            "statusMessage": "Service Unavailable",
            "message": "No data with id",
        },
        {"statusCode": 500, "data": {"description": "No data with id"}},
    ],
)
def test_error_message_reads_every_error_body(payload: dict[str, Any]):
    assert error_message(payload) == "No data with id"


def test_error_keeps_the_status_and_the_reason():
    body = {"code": 400, "name": "Bad Request", "description": "ids must not be empty"}
    client = client_with(Session(Response(400, body)))

    with pytest.raises(VeaseError) as raised:
        client.post("/style/mesh/color", json={})

    assert raised.value.status_code == 400
    assert raised.value.message == "ids must not be empty"
    assert raised.value.data == body
    assert str(raised.value) == "400: ids must not be empty"


def test_error_falls_back_on_a_text_body():
    client = client_with(Session(Response(502, "Bad gateway")))

    with pytest.raises(VeaseError, match="502: Bad gateway"):
        client.get("/data/list")


def test_unreachable_vease_raises_a_vease_error():
    client = client_with(Session(requests.ConnectionError("refused")))

    with pytest.raises(VeaseError, match="Could not reach Vease"):
        client.get("/data/list")


def test_requests_carry_the_timeout():
    session = Session(Response(200, {}))
    client = client_with(session, request_timeout=12)

    client.get("/data/list")

    assert session.timeouts == [12]
    assert session.urls == ["http://127.0.0.1:3000/api/controller/data/list"]


def test_wait_retries_until_ready(no_sleep: None):
    session = Session(
        requests.ConnectionError("not listening yet"),
        Response(200, "<html>"),
        Response(200, {"isReady": False}),
        Response(200, {"isReady": True}),
    )

    client_with(session).wait_until_ready(timeout=60)

    assert len(session.urls) == 4
    assert (
        session.urls[0] == "http://127.0.0.1:3000/api/microservice/app/get_is_app_ready"
    )


def test_wait_gives_up_after_the_timeout(no_sleep: None):
    client = client_with(Session(Response(200, {"isReady": False})))

    with pytest.raises(TimeoutError):
        client.wait_until_ready(timeout=0)


def test_wait_stops_when_the_process_exits(no_sleep: None):
    client = client_with(Session(Response(200, {"isReady": False})))

    with pytest.raises(VeaseError, match="exited"):
        client.wait_until_ready(timeout=60, is_alive=lambda: False)


@pytest.mark.parametrize(
    ("args", "kwargs"),
    [
        (("/opt/vease",), {}),
        (("http://127.0.0.1:3000",), {"folder": "/opt/vease"}),
    ],
)
def test_scripting_rejects_an_ambiguous_target(
    args: tuple[str, ...], kwargs: dict[str, Any]
):
    with pytest.raises(ValueError):
        VeaseScripting(*args, **kwargs)


def test_scripting_connects_without_owning_vease(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr(VeaseClient, "wait_until_ready", lambda self, *args: None)

    with VeaseScripting("http://127.0.0.1:3000") as vease:
        assert vease.process is None
        assert vease.url == "http://127.0.0.1:3000"
        assert vease.mcp_url == "http://127.0.0.1:3000/mcp"
        assert vease.horizon_stack.client is vease.client
