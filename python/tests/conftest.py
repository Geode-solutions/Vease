from __future__ import annotations

from pathlib import Path

import pytest

from vease_scripting.session import SESSION_ENV


@pytest.fixture(autouse=True)
def session_file(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    """Every test records its Vease in its own file, never in the user's ~/.vease."""
    path = tmp_path / "session.json"
    monkeypatch.setenv(SESSION_ENV, str(path))
    return path
