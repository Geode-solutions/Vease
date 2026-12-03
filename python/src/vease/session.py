"""The Vease started by `python -m vease start`, recorded so that scripts connect to it."""

from __future__ import annotations

import json
import os
from dataclasses import asdict, dataclass
from pathlib import Path

from .client import MCP_ROUTE, VeaseClient
from .installer import vease_home

SESSION_ENV = "VEASE_SESSION_FILE"


def session_path() -> Path:
    """Where the running Vease is recorded: $VEASE_SESSION_FILE, or ~/.vease/session.json."""
    override = os.environ.get(SESSION_ENV)
    if override:
        return Path(override)
    return vease_home() / "session.json"


@dataclass(frozen=True)
class Session:
    """Where a started Vease answers, its process id and its log file."""

    url: str
    pid: int
    log_path: str

    @property
    def mcp_url(self) -> str:
        """MCP endpoint of the recorded Vease."""
        return self.url + MCP_ROUTE


def read_session() -> Session | None:
    """The recorded Vease, without checking it still runs; None if none or unreadable."""
    try:
        data = json.loads(session_path().read_text())
        return Session(
            url=str(data["url"]), pid=int(data["pid"]), log_path=str(data["log_path"])
        )
    except (OSError, ValueError, KeyError, TypeError):
        return None


def write_session(session: Session) -> None:
    """Record a started Vease for later scripts."""
    path = session_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(asdict(session), indent=2))


def clear_session() -> None:
    """Forget the recorded Vease."""
    session_path().unlink(missing_ok=True)


def running_session() -> Session | None:
    """The recorded Vease if it still answers; a record left by a closed Vease is removed."""
    session = read_session()
    if session is None:
        return None
    client = VeaseClient(session.url)
    try:
        if client.is_ready():
            return session
    finally:
        client.close()
    clear_session()
    return None
