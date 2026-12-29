from __future__ import annotations

from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from helpers import (
    FakeGitHub,
    FakeRunningVease,
    release_archive,
    write_fake_vease,
)

from vease import client as client_module
from vease import installer, launcher, version
from vease.client import TOKEN_ENV, URL_ENV
from vease.installer import HOME_ENV
from vease.session import SESSION_ENV
from vease.version import NO_UPDATE_CHECK_ENV


@pytest.fixture(autouse=True)
def session_file(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    """Every test records its Vease and installs it in its own folder, never in ~/.vease."""
    monkeypatch.setenv(HOME_ENV, str(tmp_path / "vease_home"))
    monkeypatch.setenv(NO_UPDATE_CHECK_ENV, "1")
    monkeypatch.delenv(URL_ENV, raising=False)
    monkeypatch.delenv(TOKEN_ENV, raising=False)
    path = tmp_path / "session.json"
    monkeypatch.setenv(SESSION_ENV, str(path))
    return path


@pytest.fixture
def released(monkeypatch: pytest.MonkeyPatch):
    """Makes this package the given release, e.g. released("3.2.0") or ("3.3.0rc1")."""

    def make(package: str) -> None:
        monkeypatch.setattr(version, "package_version", lambda: package)

    return make


@pytest.fixture
def github(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[FakeGitHub]:
    fake = FakeGitHub(release_archive(tmp_path))
    monkeypatch.setattr(installer, "RELEASES_API", f"{fake.url}/releases")
    yield fake
    fake.server.shutdown()


@pytest.fixture
def cloud_vease() -> Iterator[FakeRunningVease]:
    """A Vease that refuses requests without the token "abc"."""
    fake = FakeRunningVease("abc")
    yield fake
    fake.server.shutdown()


@pytest.fixture
def netrc_login(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """A netrc file with a login for any host, which requests sends by default."""
    path = tmp_path / "netrc"
    path.write_text("default login someone password something\n")
    monkeypatch.setenv("NETRC", str(path))


@pytest.fixture
def local_vease() -> Iterator[FakeRunningVease]:
    """A Vease that needs no token, like the desktop app."""
    fake = FakeRunningVease()
    yield fake
    fake.server.shutdown()


@pytest.fixture
def vease_folder(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    """A Vease folder holding the fake Vease, the only executable name searched."""
    folder = tmp_path / "vease"
    folder.mkdir()
    write_fake_vease(folder)
    monkeypatch.setattr(launcher, "executable_names", lambda: ["vease"])
    return folder


@pytest.fixture
def names(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(
        launcher, "executable_names", lambda: ["vease", "vease_linux.AppImage"]
    )


@pytest.fixture
def no_sleep(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(client_module.time, "sleep", lambda _: None)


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
