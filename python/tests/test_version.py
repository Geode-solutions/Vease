from __future__ import annotations

import json
import logging
import time
from typing import Any

import pytest

from vease import version
from vease.client import VeaseError
from vease.installer import vease_home
from vease.version import (
    NO_UPDATE_CHECK_ENV,
    VersionMismatchError,
    check_version,
    matching_vease_version,
    version_key,
    warn_if_outdated,
)


class FakeClient:
    app_url = "http://127.0.0.1:3000"

    def __init__(self, version: str | None):
        self.version = version

    def get(self, path: str) -> Any:
        assert path == "version"
        if self.version is None:
            raise VeaseError(404, "Page not found: /api/controller/version")
        return {"version": self.version}


def test_matching_vease_version_follows_the_package(released: Any):
    released("3.3.0")
    assert matching_vease_version() == "3.3.0"
    released("3.3.0rc12")
    assert matching_vease_version() == "3.3.0-rc.12"


def test_versions_sort_releases_after_their_candidates():
    versions = ["3.2.0", "3.1.9", "3.2.0-rc.10", "v3.2.0-rc.9", "3.10.0"]
    assert sorted(versions, key=version_key) == [
        "3.1.9",
        "v3.2.0-rc.9",
        "3.2.0-rc.10",
        "3.2.0",
        "3.10.0",
    ]


def test_check_version_accepts_the_matching_vease_and_development_builds(
    released: Any,
):
    released("3.3.0rc1")
    check_version(FakeClient("3.3.0-rc.1"))  # type: ignore[arg-type]
    check_version(FakeClient("0.0.0"))  # type: ignore[arg-type]
    released("0.0.0")
    check_version(FakeClient("3.1.0"))  # type: ignore[arg-type]
    check_version(FakeClient(None))  # type: ignore[arg-type]


@pytest.mark.parametrize(
    ("found", "fix"),
    [
        ("3.2.0", "python -m vease install"),
        (None, "python -m vease install"),
        ("3.4.0", "pip install -U vease"),
    ],
)
def test_check_version_says_which_side_to_update(
    released: Any, found: str | None, fix: str
):
    released("3.3.0")

    with pytest.raises(VersionMismatchError, match=fix) as raised:
        check_version(FakeClient(found))  # type: ignore[arg-type]
    assert (raised.value.expected, raised.value.actual) == ("3.3.0", found)


def test_check_version_raises_other_errors(released: Any):
    released("3.3.0")
    client = FakeClient("3.3.0")
    client.get = lambda path: (_ for _ in ()).throw(VeaseError(500, "boom"))  # type: ignore[method-assign]

    with pytest.raises(VeaseError, match="boom"):
        check_version(client)  # type: ignore[arg-type]


@pytest.fixture
def latest_release(monkeypatch: pytest.MonkeyPatch) -> list[str]:
    """The latest release on the fake GitHub; counts the API calls."""
    calls: list[str] = []

    def find_release(version: str | None = None, **kwargs: Any) -> dict[str, Any]:
        calls.append("latest")
        return {"tag_name": "v3.4.0"}

    monkeypatch.setattr("vease.installer.find_release", find_release)
    monkeypatch.delenv(NO_UPDATE_CHECK_ENV)
    return calls


def test_warns_once_a_day_about_a_newer_release(
    released: Any, latest_release: list[str], caplog: pytest.LogCaptureFixture
):
    released("3.3.0")

    with caplog.at_level(logging.WARNING):
        warn_if_outdated()
        warn_if_outdated()

    assert len(latest_release) == 1
    message = (
        "Vease 3.4.0 is out, this package drives Vease 3.3.0: update both with "
        "`pip install -U vease` then `python -m vease install`"
    )
    assert [record.getMessage() for record in caplog.records] == [message] * 2

    # A day later, GitHub is asked again
    cache = vease_home() / "latest_release.json"
    cache.write_text(
        json.dumps({"checked_at": time.time() - 2 * 86400, "version": "3.4.0"})
    )
    warn_if_outdated()
    assert len(latest_release) == 2


def test_no_warning_when_up_to_date_or_turned_off(
    released: Any,
    latest_release: list[str],
    caplog: pytest.LogCaptureFixture,
    monkeypatch: pytest.MonkeyPatch,
):
    released("3.4.0")
    with caplog.at_level(logging.WARNING):
        warn_if_outdated()
        released("0.0.0")
        warn_if_outdated()
        released("3.3.0")
        monkeypatch.setenv(NO_UPDATE_CHECK_ENV, "1")
        warn_if_outdated()

    assert caplog.records == []
    assert len(latest_release) == 1


def test_no_warning_when_github_cannot_be_reached(
    released: Any, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
):
    import requests

    def unreachable(*args: Any, **kwargs: Any) -> Any:
        raise requests.ConnectionError("offline")

    monkeypatch.setattr("vease.installer.find_release", unreachable)
    monkeypatch.delenv(NO_UPDATE_CHECK_ENV)
    released("3.3.0")

    with caplog.at_level(logging.WARNING):
        warn_if_outdated()

    assert caplog.records == []
    assert not (vease_home() / "latest_release.json").exists()
    assert version.UPDATE_CHECK_TIMEOUT < 10
