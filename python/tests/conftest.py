from __future__ import annotations

from pathlib import Path

import pytest

from vease import version
from vease.installer import HOME_ENV
from vease.session import SESSION_ENV
from vease.version import NO_UPDATE_CHECK_ENV


@pytest.fixture(autouse=True)
def session_file(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    """Every test records its Vease and installs it in its own folder, never in ~/.vease."""
    monkeypatch.setenv(HOME_ENV, str(tmp_path / "vease_home"))
    monkeypatch.setenv(NO_UPDATE_CHECK_ENV, "1")
    path = tmp_path / "session.json"
    monkeypatch.setenv(SESSION_ENV, str(path))
    return path


@pytest.fixture
def released(monkeypatch: pytest.MonkeyPatch):
    """Makes this package the given release, e.g. released("3.2.0") or ("3.3.0rc1")."""

    def make(package: str) -> None:
        monkeypatch.setattr(version, "package_version", lambda: package)

    return make
