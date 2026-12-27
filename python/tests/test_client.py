from __future__ import annotations

import time
from typing import Any

import pytest
import requests
from helpers import FakeResponse, FakeRunningVease, FakeSession, client_with

from vease import Vease
from vease.client import READY_ROUTE, VeaseClient, VeaseError, error_message
from vease.session import Session, read_session, running_session, write_session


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


def test_token_is_sent_as_a_bearer_header(cloud_vease: FakeRunningVease):
    client = VeaseClient(cloud_vease.url, token=" abc\n")

    client.get("/data/list")

    assert cloud_vease.authorizations == {"Bearer abc"}


def test_repr_does_not_show_the_token():
    client = VeaseClient("http://127.0.0.1:3000", token="wrong-secret")

    assert "wrong-secret" not in repr(client)


@pytest.mark.parametrize("token", [None, "", " \n"])
def test_no_header_without_a_token(local_vease: FakeRunningVease, token: str | None):
    VeaseClient(local_vease.url, token=token).get("/data/list")

    assert local_vease.authorizations == {None}


@pytest.mark.usefixtures("netrc_login")
def test_netrc_never_replaces_the_token(cloud_vease: FakeRunningVease):
    cloud_vease.redirects["/api/controller/old"] = "/api/controller/data/list"

    VeaseClient(cloud_vease.url, token="abc").get("/old")

    assert cloud_vease.requests == [
        ("/api/controller/old", "Bearer abc"),
        ("/api/controller/data/list", "Bearer abc"),
    ]


@pytest.mark.usefixtures("netrc_login")
def test_netrc_applies_without_a_token(local_vease: FakeRunningVease):
    VeaseClient(local_vease.url).get("/data/list")

    (authorization,) = local_vease.authorizations
    assert authorization is not None and authorization.startswith("Basic ")


def test_redirect_to_another_host_does_not_carry_the_token(
    cloud_vease: FakeRunningVease, local_vease: FakeRunningVease
):
    other_host = local_vease.url.replace("127.0.0.1", "localhost")
    cloud_vease.redirects["/api/controller/data/list"] = f"{other_host}/elsewhere"

    VeaseClient(cloud_vease.url, token="abc").get("/data/list")

    assert cloud_vease.authorizations == {"Bearer abc"}
    assert local_vease.requests == [("/elsewhere", None)]


# requests would quote the first in its error, the others cannot be sent
@pytest.mark.parametrize("token", ["abc\ndef", "Bearer abc", "abc\u2026"])
def test_malformed_token_is_refused_without_quoting_it(token: str):
    with pytest.raises(ValueError, match="token") as raised:
        VeaseClient("http://127.0.0.1:3000", token=token)

    assert "abc" not in str(raised.value)


def test_connect_sends_the_token_on_every_request(
    released: Any, cloud_vease: FakeRunningVease
):
    released("3.3.0")

    with Vease.connect(cloud_vease.url, token="abc") as vease:
        vease.client.get("/data/list")

    assert cloud_vease.requests == [
        (READY_ROUTE, "Bearer abc"),
        ("/api/controller/version", "Bearer abc"),
        ("/api/controller/data/list", "Bearer abc"),
    ]


def test_connect_uses_the_environment_before_the_started_vease(
    monkeypatch: pytest.MonkeyPatch,
    cloud_vease: FakeRunningVease,
    local_vease: FakeRunningVease,
):
    write_session(Session(local_vease.url, 1, "vease.log"))
    monkeypatch.setenv("VEASE_URL", cloud_vease.url)
    monkeypatch.setenv("VEASE_TOKEN", "abc")

    with Vease.connect() as vease:
        assert vease.url == cloud_vease.url

    assert cloud_vease.authorizations == {"Bearer abc"}
    assert local_vease.requests == []


def test_connect_prefers_the_token_argument_to_the_environment(
    monkeypatch: pytest.MonkeyPatch, cloud_vease: FakeRunningVease
):
    monkeypatch.setenv("VEASE_URL", cloud_vease.url)
    monkeypatch.setenv("VEASE_TOKEN", "other")

    Vease.connect(token="abc").close()

    assert cloud_vease.authorizations == {"Bearer abc"}


def test_connect_strips_the_url_of_the_environment(
    monkeypatch: pytest.MonkeyPatch, cloud_vease: FakeRunningVease
):
    monkeypatch.setenv("VEASE_URL", f" {cloud_vease.url}\n")
    monkeypatch.setenv("VEASE_TOKEN", "abc")

    with Vease.connect() as vease:
        assert vease.url == cloud_vease.url


@pytest.mark.parametrize("blank", ["", " \n"])
def test_connect_ignores_a_blank_url_in_the_environment(
    monkeypatch: pytest.MonkeyPatch, local_vease: FakeRunningVease, blank: str
):
    write_session(Session(local_vease.url, 1, "vease.log"))
    monkeypatch.setenv("VEASE_URL", blank)
    monkeypatch.setenv("VEASE_TOKEN", "abc")

    with Vease.connect() as vease:
        assert vease.url == local_vease.url

    assert local_vease.authorizations == {None}


def test_connect_names_the_environment_when_its_url_is_malformed(
    monkeypatch: pytest.MonkeyPatch,
):
    monkeypatch.setenv("VEASE_URL", "vease.example.com/server")

    with pytest.raises(ValueError, match=r"^\$VEASE_URL must start with http://"):
        Vease.connect()
    with pytest.raises(ValueError, match="^url must start with http://"):
        Vease.connect("vease.example.com/server")


def test_token_of_the_environment_only_goes_to_its_url(
    monkeypatch: pytest.MonkeyPatch, local_vease: FakeRunningVease
):
    monkeypatch.setenv("VEASE_TOKEN", "abc")
    write_session(Session(local_vease.url, 1, "vease.log"))
    Vease.connect().close()

    monkeypatch.setenv("VEASE_URL", "http://127.0.0.1:9")
    Vease.connect(local_vease.url).close()

    assert local_vease.authorizations == {None}


@pytest.mark.parametrize("token", [None, "wrong-secret"])
def test_connect_fails_at_once_without_the_right_token(
    cloud_vease: FakeRunningVease, token: str | None
):
    start = time.monotonic()
    with pytest.raises(VeaseError) as raised:
        Vease.connect(cloud_vease.url, token=token)

    assert time.monotonic() - start < 5
    assert raised.value.status_code == 401
    assert "token=" in raised.value.message
    assert "$VEASE_TOKEN" in raised.value.message
    assert "wrong-secret" not in str(raised.value)


def test_a_refused_request_is_not_ready(cloud_vease: FakeRunningVease):
    assert VeaseClient(cloud_vease.url).is_ready() is False

    write_session(Session(cloud_vease.url, 1, "vease.log"))
    assert running_session() is None
    assert read_session() is None
