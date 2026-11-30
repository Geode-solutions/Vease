from __future__ import annotations

import json
import os
import signal
import subprocess
import sys
import textwrap
from pathlib import Path
from typing import Any

import pytest

import vease as scripting_module
from vease import Vease, launcher
from vease.__main__ import main
from vease.client import VeaseClient
from vease.session import Session, read_session, write_session
from vease.version import VersionMismatchError

posix_only = pytest.mark.skipif(
    sys.platform == "win32", reason="fake Vease is a script run by its shebang"
)

# Serves the readiness route on a free port, announced as Vease does
FAKE_VEASE = """\
    import http.server
    import json
    import os

    # Vease before 3.3.0 has no version route
    VERSION = os.environ.get("FAKE_VEASE_VERSION")


    class Handler(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            body = None
            if self.path.startswith("/api/microservice/app/get_is_app_ready"):
                body = json.dumps({"isReady": True}).encode()
            elif self.path == "/api/controller/version" and VERSION:
                body = json.dumps(
                    {"statusCode": 200, "response": {"version": VERSION}}
                ).encode()
            if body is not None:
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(body)
            else:
                self.send_response(404)
                self.end_headers()

        def log_message(self, *args):
            pass


    server = http.server.HTTPServer(("127.0.0.1", 0), Handler)
    print(f"Listening on http://127.0.0.1:{server.server_port}", flush=True)
    server.serve_forever()
"""


@pytest.fixture
def vease_folder(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    folder = tmp_path / "vease"
    folder.mkdir()
    executable = folder / "vease"
    executable.write_text(f"#!{sys.executable}\n" + textwrap.dedent(FAKE_VEASE))
    executable.chmod(0o755)
    monkeypatch.setattr(launcher, "executable_names", lambda: ["vease"])
    return folder


def run(capsys: pytest.CaptureFixture[str], *args: str) -> tuple[int, dict[str, Any]]:
    code = main(list(args))
    return code, json.loads(capsys.readouterr().out)


@posix_only
def test_start_connect_stop(vease_folder: Path, capsys: pytest.CaptureFixture[str]):
    code, started = run(capsys, "start", "--folder", str(vease_folder))
    assert (code, started["state"]) == (0, "started")
    assert started["mcp_url"] == started["url"] + "/mcp"
    assert read_session() == Session(
        started["url"], started["pid"], started["log_path"]
    )

    try:
        assert run(capsys, "status") == (0, {**started, "state": "running"})
        assert run(capsys, "start") == (0, {**started, "state": "already running"})
        with Vease.connect() as vease:
            assert vease.process is None
            assert vease.url == started["url"]
    finally:
        code, stopped = run(capsys, "stop")

    assert (code, stopped["state"]) == (0, "stopped")
    assert read_session() is None
    assert not VeaseClient(started["url"]).is_ready()
    assert run(capsys, "status") == (1, {"state": "not running"})


@posix_only
def test_stop_never_signals_a_pid_vease_no_longer_answers_for(
    capsys: pytest.CaptureFixture[str],
):
    # The recorded pid now belongs to an unrelated process: it must survive
    unrelated = subprocess.Popen(["sleep", "30"], start_new_session=True)
    try:
        write_session(Session("http://127.0.0.1:9", unrelated.pid, "vease.log"))

        assert run(capsys, "stop") == (0, {"state": "not running"})

        assert unrelated.poll() is None
        assert read_session() is None
    finally:
        os.killpg(unrelated.pid, signal.SIGKILL)
        unrelated.wait()


def test_status_without_a_started_vease(capsys: pytest.CaptureFixture[str]):
    assert run(capsys, "status") == (1, {"state": "not running"})


def test_start_reports_a_missing_executable(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
):
    assert main(["start", "--folder", str(tmp_path)]) == 2
    assert "No Vease executable" in capsys.readouterr().err


def test_connect_uses_the_started_vease(monkeypatch: pytest.MonkeyPatch):
    session = Session("http://127.0.0.1:4321", 1, "vease.log")
    monkeypatch.setattr(scripting_module, "running_session", lambda: session)
    monkeypatch.setattr(VeaseClient, "wait_until_ready", lambda self, *args: None)

    assert Vease.connect().url == session.url


@posix_only
def test_launch_checks_the_vease_version(
    vease_folder: Path, released: Any, monkeypatch: pytest.MonkeyPatch
):
    released("3.3.0")
    with pytest.raises(VersionMismatchError, match="older than 3.3.0") as raised:
        Vease.launch(vease_folder)
    # The mismatching Vease was closed
    assert raised.value.actual is None

    monkeypatch.setenv("FAKE_VEASE_VERSION", "3.3.0")
    with Vease.launch(vease_folder) as vease:
        url = vease.url
        assert Vease.connect(url).url == url
        released("3.3.1")
        with pytest.raises(VersionMismatchError, match="3.3.0 at"):
            Vease.connect(url)
        assert Vease.connect(url, check_version=False).url == url
    assert not VeaseClient(url).is_ready()


@posix_only
def test_start_checks_the_vease_version(
    vease_folder: Path, released: Any, capsys: pytest.CaptureFixture[str]
):
    released("3.3.0")
    assert main(["start", "--folder", str(vease_folder)]) == 2
    assert "python -m vease install" in capsys.readouterr().err
    assert read_session() is None

    code, started = run(
        capsys, "start", "--folder", str(vease_folder), "--skip-version-check"
    )
    try:
        assert (code, started["state"]) == (0, "started")
    finally:
        run(capsys, "stop")


def test_launch_installs_the_matching_release_when_asked(
    monkeypatch: pytest.MonkeyPatch, released: Any
):
    installs: list[Any] = []

    class Started(Exception):
        pass

    def refuse(*args: Any) -> None:
        raise Started

    monkeypatch.setattr(scripting_module, "VeaseProcess", refuse)
    monkeypatch.setattr(scripting_module, "find_vease", lambda: "/usr/bin/vease")
    monkeypatch.setattr(
        scripting_module, "install_vease", lambda *args, **kwargs: installs.append(1)
    )
    released("3.3.0")

    # Even with a Vease found: install() downloads nothing when already installed
    with pytest.raises(Started):
        Vease.launch(install=True)
    assert installs == [1]
    with pytest.raises(Started):
        Vease.launch()
    assert installs == [1]


def test_launch_installs_only_when_asked_and_no_vease_is_found(
    monkeypatch: pytest.MonkeyPatch,
):
    installs: list[Any] = []

    class Started(Exception):
        pass

    def refuse(*args: Any) -> None:
        raise Started

    def missing(*args: Any) -> str:
        raise FileNotFoundError

    monkeypatch.setattr(scripting_module, "VeaseProcess", refuse)
    monkeypatch.setattr(scripting_module, "find_vease", missing)
    monkeypatch.setattr(
        scripting_module, "install_vease", lambda *args, **kwargs: installs.append(1)
    )

    with pytest.raises(Started):
        Vease.launch()
    assert installs == []
    with pytest.raises(Started):
        Vease.launch(install=True)
    assert installs == [1]
    with pytest.raises(Started):
        Vease.launch("/opt/vease", install=True)
    assert installs == [1]
