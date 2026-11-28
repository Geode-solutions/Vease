"""Install Vease, and start, check or stop a Vease that scripts connect to.

    python -m vease install [--version 3.2.0]   # into ~/.vease/app/<version>
    python -m vease start [--folder FOLDER] [--install]   # prints the URLs to reach it
    python -m vease status
    python -m vease stop

While it runs, Vease.connect() connects to it.
"""

from __future__ import annotations

import argparse
import json
import logging
import sys
from collections.abc import Sequence

from .client import DEFAULT_READY_TIMEOUT, VeaseClient
from .installer import install as install_vease
from .launcher import DEFAULT_START_TIMEOUT, VeaseProcess, find_vease, stop_vease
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


def _print_progress(done: int, total: int) -> None:
    if total:
        print(f"\rDownloading Vease: {100 * done // total}%", end="", file=sys.stderr)
        if done >= total:
            print(file=sys.stderr)


def install(version: str | None, force: bool) -> int:
    """Install a Vease release, the latest by default, and report where."""
    installation = install_vease(version, force=force, progress=_print_progress)
    print(
        json.dumps(
            {
                "state": "installed",
                "version": installation.version,
                "executable": str(installation.executable),
            },
            indent=2,
        )
    )
    return 0


def start(
    folder: str | None,
    start_timeout: float,
    ready_timeout: float,
    install: bool = False,
) -> int:
    """Start Vease and record it, or report the one already running.

    install: install the latest release first when no Vease is found.
    """
    session = running_session()
    if session is not None:
        _print("already running", session)
        return 0
    if install and folder is None:
        try:
            find_vease()
        except FileNotFoundError:
            install_vease(progress=_print_progress)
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
        prog="python -m vease",
        description=f"Install Vease; manage the Vease scripts connect to ({session_path()}).",
    )
    commands = parser.add_subparsers(dest="command", required=True)
    start_parser = commands.add_parser(
        "start", help="start Vease, or report the running one"
    )
    start_parser.add_argument(
        "--folder", help="folder of the Vease executable (default: found on PATH)"
    )
    start_parser.add_argument(
        "--install",
        action="store_true",
        help="install the latest release first if no Vease is found",
    )
    start_parser.add_argument(
        "--start-timeout", type=float, default=DEFAULT_START_TIMEOUT, help="seconds"
    )
    start_parser.add_argument(
        "--ready-timeout", type=float, default=DEFAULT_READY_TIMEOUT, help="seconds"
    )
    commands.add_parser("status", help="report the running Vease; exit code 1 if none")
    commands.add_parser("stop", help="close the running Vease")
    install_parser = commands.add_parser(
        "install", help="download a Vease release from GitHub into ~/.vease/app"
    )
    install_parser.add_argument(
        "--version", help="release to install, e.g. 3.2.0 (default: the latest)"
    )
    install_parser.add_argument(
        "--force", action="store_true", help="reinstall even if already installed"
    )
    args = parser.parse_args(argv)
    logging.basicConfig(level=logging.WARNING)
    try:
        if args.command == "install":
            return install(args.version, args.force)
        if args.command == "start":
            return start(
                args.folder, args.start_timeout, args.ready_timeout, args.install
            )
        if args.command == "status":
            return status()
        return stop()
    except (OSError, RuntimeError, TimeoutError, ValueError) as error:
        print(f"error: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
