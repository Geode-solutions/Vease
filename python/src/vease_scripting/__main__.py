"""Start, check or stop a Vease that scripts attach to.

    python -m vease_scripting start [--folder FOLDER]   # prints the URLs to reach it
    python -m vease_scripting status
    python -m vease_scripting stop

While it runs, VeaseScripting() attaches to it instead of starting another Vease.
"""

from __future__ import annotations

import argparse
import json
import logging
import sys
from collections.abc import Sequence

from .client import DEFAULT_READY_TIMEOUT, VeaseClient
from .launcher import DEFAULT_START_TIMEOUT, VeaseProcess, stop_vease
from .session import (
    Session,
    clear_session,
    running_session,
    session_path,
    write_session,
)


def _describe(session: Session) -> dict[str, object]:
    return {
        "url": session.url,
        "mcp_url": session.mcp_url,
        "pid": session.pid,
        "log_path": session.log_path,
    }


def _print(state: str, session: Session | None = None) -> None:
    print(
        json.dumps(
            {"state": state, **(_describe(session) if session else {})}, indent=2
        )
    )


def start(folder: str | None, start_timeout: float, ready_timeout: float) -> int:
    """Start Vease and record it, or report the one already running."""
    session = running_session()
    if session is not None:
        _print("already running", session)
        return 0
    process = VeaseProcess(folder, start_timeout=start_timeout)
    client = VeaseClient(process.url)
    try:
        client.wait_until_ready(ready_timeout, process.is_alive)
    except BaseException:
        process.stop()
        raise
    finally:
        client.close()
    session = Session(
        url=process.url, pid=process.process.pid, log_path=str(process.log_path)
    )
    write_session(session)
    _print("started", session)
    return 0


def status() -> int:
    """Report the recorded Vease if it still answers; exit code 1 if none."""
    session = running_session()
    if session is None:
        _print("not running")
        return 1
    _print("running", session)
    return 0


def stop() -> int:
    """Close the recorded Vease, only if it still answers at its URL."""
    session = running_session()
    if session is None:
        # Never signal a recorded pid that no longer answers: the system may have reused it
        clear_session()
        _print("not running")
        return 0
    stop_vease(session.pid)
    clear_session()
    _print("stopped", session)
    return 0


def main(argv: Sequence[str] | None = None) -> int:
    """Command line entry point: start, status or stop."""
    parser = argparse.ArgumentParser(
        prog="python -m vease_scripting",
        description=f"Manage the Vease that scripts attach to (recorded in {session_path()}).",
    )
    commands = parser.add_subparsers(dest="command", required=True)
    start_parser = commands.add_parser(
        "start", help="start Vease, or report the running one"
    )
    start_parser.add_argument(
        "--folder", help="folder of the Vease executable (default: found on PATH)"
    )
    start_parser.add_argument(
        "--start-timeout", type=float, default=DEFAULT_START_TIMEOUT, help="seconds"
    )
    start_parser.add_argument(
        "--ready-timeout", type=float, default=DEFAULT_READY_TIMEOUT, help="seconds"
    )
    commands.add_parser("status", help="report the running Vease; exit code 1 if none")
    commands.add_parser("stop", help="close the running Vease")
    args = parser.parse_args(argv)
    logging.basicConfig(level=logging.WARNING)
    try:
        if args.command == "start":
            return start(args.folder, args.start_timeout, args.ready_timeout)
        if args.command == "status":
            return status()
        return stop()
    except (OSError, RuntimeError, TimeoutError) as error:
        print(f"error: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
