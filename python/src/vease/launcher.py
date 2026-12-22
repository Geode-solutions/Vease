"""Start a local Vease desktop app and find the URL it serves."""

from __future__ import annotations

import logging
import os
import re
import shutil
import signal
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from typing import Any

logger = logging.getLogger(__name__)

DEFAULT_START_TIMEOUT = 60.0
STOP_TIMEOUT = 10.0
POLL_INTERVAL = 0.2

# "Listening on http://[::1]:3000" (IPv6, bracketed) or "Listening on http://127.0.0.1:3000"
LISTENING_PATTERN = re.compile(
    r"Listening on https?://(?:\[(?P<ipv6>[^\]]+)\]|(?P<host>[^\s/:\[\]]+)):(?P<port>\d+)"
)
# Resolving localhost costs seconds per request on Windows (IPv6 tried first): use the IPv4
# loopback, which a Node server bound to "::" also serves (dual stack)
LOOPBACK_HOSTS = {"::": "127.0.0.1", "0.0.0.0": "127.0.0.1", "localhost": "127.0.0.1"}
# Vease logs in with them; it removes them from its environment before starting anything
EMAIL_ENV = "VEASE_EMAIL"
PASSWORD_ENV = "VEASE_PASSWORD"


def vease_env(email: str | None, password: str | None) -> dict[str, str] | None:
    """Environment of a Vease logging in as email: this one, plus the credentials.

    None, for the environment of this process as is, when neither is given.
    """
    if email is None and password is None:
        return None
    if not email or not password:
        raise ValueError("Give both email and password, or neither")
    return {**os.environ, EMAIL_ENV: email, PASSWORD_ENV: password}


def executable_names() -> list[str]:
    """File names of the Vease executable on this platform, in search order."""
    if sys.platform == "win32":
        return ["vease.exe"]
    return ["vease", "vease_linux.AppImage"]


def find_vease(folder: str | os.PathLike[str] | None = None) -> str:
    """The Vease executable in folder.

    Without folder: the installed Vease this package drives, else the one on PATH, else the
    newest installed one. `python -m vease install` installs one in ~/.vease/app.
    """
    if folder is not None:
        folder_path = Path(folder)
        if not folder_path.is_dir():
            raise NotADirectoryError(f"'{folder}' is not a directory")
        for name in executable_names():
            candidate = folder_path / name
            if candidate.is_file():
                return str(candidate)
        raise FileNotFoundError(
            f"No Vease executable ({', '.join(executable_names())}) in '{folder}'"
        )
    # Imported here: the installer itself relies on executable_names()
    from .installer import apps_dir, installed_vease
    from .version import matching_vease_version

    installation = installed_vease()
    if installation is not None and installation.version == matching_vease_version():
        return str(installation.executable)
    for name in executable_names():
        executable = shutil.which(name)
        if executable is not None:
            return executable
    if installation is not None:
        return str(installation.executable)
    raise FileNotFoundError(
        f"No Vease executable ({', '.join(executable_names())}) on PATH nor in {apps_dir()}: "
        "run `python -m vease install`, or give the folder of an installed Vease"
    )


def listening_url(output: str) -> str | None:
    """URL to reach the server announced in output, or None if it is not announced yet."""
    match = LISTENING_PATTERN.search(output)
    if not match:
        return None
    ipv6 = match.group("ipv6")
    host = ipv6 if ipv6 is not None else match.group("host")
    host = LOOPBACK_HOSTS.get(host, host)
    if ":" in host:
        host = f"[{host}]"
    return f"http://{host}:{match.group('port')}"


class VeaseProcess:
    """A Vease app started from this script; stop() closes it with every process it started.

    With email and password, Vease logs in with them (passed in its environment, never on its
    command line).
    """

    def __init__(
        self,
        folder: str | os.PathLike[str] | None = None,
        log_path: str | os.PathLike[str] | None = None,
        start_timeout: float = DEFAULT_START_TIMEOUT,
        email: str | None = None,
        password: str | None = None,
    ):
        env = vease_env(email, password)
        executable = find_vease(folder)
        if log_path is None:
            descriptor, log_name = tempfile.mkstemp(prefix="vease-", suffix=".log")
            os.close(descriptor)
            log_path = log_name
        self.log_path = Path(log_path)
        args = [executable]
        if sys.platform.startswith("linux"):
            # Releases up to 3.2.0 start sandboxed even when chrome-sandbox is not setuid root,
            # which aborts where user namespaces are restricted; later ones decide in a wrapper
            args.append("--no-sandbox")
        logger.info("Running %s, logging to %s", executable, self.log_path)
        kwargs: dict[str, Any] = {}
        if sys.platform == "win32":
            # Own process group, no console: stop() ends the whole tree with taskkill
            kwargs["creationflags"] = (
                subprocess.DETACHED_PROCESS | subprocess.CREATE_NEW_PROCESS_GROUP
            )
        else:
            # Own session: stop() signals the whole group, the parent's signals do not reach it
            kwargs["start_new_session"] = True
        with open(self.log_path, "w") as log_file:
            self.process = subprocess.Popen(
                args,
                stdout=log_file,
                stderr=subprocess.STDOUT,
                stdin=subprocess.DEVNULL,
                env=env,
                **kwargs,
            )
        try:
            self.url = self._wait_for_url(start_timeout)
        except BaseException:
            self.stop()
            raise

    def _wait_for_url(self, timeout: float) -> str:
        deadline = time.monotonic() + timeout
        while True:
            url = listening_url(self.log_path.read_text(errors="ignore"))
            if url is not None:
                return url
            if not self.is_alive():
                raise RuntimeError(
                    f"Vease exited (code {self.process.returncode}) before serving; "
                    f"see {self.log_path}"
                )
            if time.monotonic() >= deadline:
                raise TimeoutError(
                    f"Vease did not announce its URL within {timeout:g}s; see {self.log_path}"
                )
            time.sleep(POLL_INTERVAL)

    @property
    def pid(self) -> int:
        """Process id of the started Vease, which stop_vease() takes."""
        return self.process.pid

    def is_alive(self) -> bool:
        """Whether the started Vease process still runs."""
        return self.process.poll() is None

    def stop(self) -> None:
        """Close Vease and the servers it started; does nothing if it already exited."""
        if not self.is_alive():
            return
        logger.info("Stopping Vease (pid %s)", self.pid)
        if sys.platform == "win32":
            subprocess.run(
                ["taskkill", "/T", "/F", "/PID", str(self.pid)],
                capture_output=True,
                check=False,
            )
        else:
            _signal_group(self.pid, signal.SIGTERM)
        try:
            self.process.wait(STOP_TIMEOUT)
        except subprocess.TimeoutExpired:
            if sys.platform != "win32":
                _signal_group(self.pid, signal.SIGKILL)
            self.process.kill()
            self.process.wait(STOP_TIMEOUT)


def _signal_group(pid: int, sig: signal.Signals) -> None:
    try:
        os.killpg(pid, sig)
    except ProcessLookupError:
        pass


def _group_alive(pid: int) -> bool:
    try:
        os.killpg(pid, 0)
    except ProcessLookupError:
        return False
    except PermissionError:
        return True
    return True


def stop_vease(pid: int) -> None:
    """Close a Vease started by an earlier process, with every process it started.

    pid is the one VeaseProcess started: the leader of its own process group on POSIX.
    """
    logger.info("Stopping Vease (pid %s)", pid)
    if sys.platform == "win32":
        subprocess.run(
            ["taskkill", "/T", "/F", "/PID", str(pid)],
            capture_output=True,
            check=False,
        )
        return
    _signal_group(pid, signal.SIGTERM)
    deadline = time.monotonic() + STOP_TIMEOUT
    while _group_alive(pid):
        if time.monotonic() >= deadline:
            _signal_group(pid, signal.SIGKILL)
            return
        time.sleep(POLL_INTERVAL)
