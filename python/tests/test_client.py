from __future__ import annotations

from typing import Any

import pytest
import requests
from helpers import FakeResponse, FakeSession, client_with

from vease import Vease
from vease.client import VeaseClient, VeaseError, error_message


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
    client = client_with(FakeSession(FakeResponse(400, body)))

    with pytest.raises(VeaseError) as raised:
        client.post("/style/mesh/color", json={})

    assert raised.value.status_code == 400
    assert raised.value.message == "ids must not be empty"
    assert raised.value.data == body
    assert str(raised.value) == "400: ids must not be empty"


def test_error_falls_back_on_a_text_body():
    client = client_with(FakeSession(FakeResponse(502, "Bad gateway")))

    with pytest.raises(VeaseError, match="502: Bad gateway"):
        client.get("/data/list")


def test_unreachable_vease_raises_a_vease_error():
    client = client_with(FakeSession(requests.ConnectionError("refused")))

    with pytest.raises(VeaseError, match="Could not reach Vease"):
        client.get("/data/list")


def test_requests_carry_the_timeout():
    session = FakeSession(FakeResponse(200, {}))
    client = client_with(session, request_timeout=12)

    client.get("/data/list")

    assert session.timeouts == [12]
    assert session.urls == ["http://127.0.0.1:3000/api/controller/data/list"]


def test_wait_retries_until_ready(no_sleep: None):
    session = FakeSession(
        requests.ConnectionError("not listening yet"),
        FakeResponse(200, "<html>"),
        FakeResponse(200, {"isReady": False}),
        FakeResponse(200, {"isReady": True}),
    )

    client_with(session).wait_until_ready(timeout=60)

    assert len(session.urls) == 4
    assert (
        session.urls[0] == "http://127.0.0.1:3000/api/microservice/app/get_is_app_ready"
    )


def test_wait_gives_up_after_the_timeout(no_sleep: None):
    client = client_with(FakeSession(FakeResponse(200, {"isReady": False})))

    with pytest.raises(TimeoutError):
        client.wait_until_ready(timeout=0)


def test_wait_stops_when_the_process_exits(no_sleep: None):
    client = client_with(FakeSession(FakeResponse(200, {"isReady": False})))

    with pytest.raises(VeaseError, match="exited"):
        client.wait_until_ready(timeout=60, is_alive=lambda: False)


def test_connect_rejects_a_folder():
    with pytest.raises(ValueError, match="Vease.launch"):
        Vease.connect("/opt/vease")


def test_connect_without_a_started_vease():
    with pytest.raises(ConnectionError, match="python -m vease start"):
        Vease.connect()


def test_connect_does_not_own_vease(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr(VeaseClient, "wait_until_ready", lambda self, *args: None)

    with Vease.connect("http://127.0.0.1:3000") as vease:
        assert vease.process is None
        assert vease.url == "http://127.0.0.1:3000"
        assert vease.mcp_url == "http://127.0.0.1:3000/mcp"
        assert vease.horizon_stack.client is vease.client
