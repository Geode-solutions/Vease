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

import vease_scripting as scripting_module
from vease_scripting import VeaseScripting, launcher
from vease_scripting.__main__ import main
from vease_scripting.client import VeaseClient
from vease_scripting.session import Session, read_session, write_session

posix_only = pytest.mark.skipif(
    sys.platform == "win32", reason="fake Vease is a script run by its shebang"
)

# Serves the readiness route on a free port, announced as Vease does
FAKE_VEASE = """\
    import http.server
    import json


    class Handler(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path.startswith("/api/microservice/app/get_is_app_ready"):
                body = json.dumps({"isReady": True}).encode()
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
def test_start_attach_stop(vease_folder: Path, capsys: pytest.CaptureFixture[str]):
    code, started = run(capsys, "start", "--folder", str(vease_folder))
    assert (code, started["state"]) == (0, "started")
    assert started["mcp_url"] == started["url"] + "/mcp"
    assert read_session() == Session(
        started["url"], started["pid"], started["log_path"]
    )

    try:
        assert run(capsys, "status") == (0, {**started, "state": "running"})
        assert run(capsys, "start") == (0, {**started, "state": "already running"})
        with VeaseScripting() as vease:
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


def test_scripting_attaches_unless_told_otherwise(
    session_file: Path, monkeypatch: pytest.MonkeyPatch
):
    session = Session("http://127.0.0.1:4321", 1, "vease.log")
    monkeypatch.setattr(scripting_module, "running_session", lambda: session)
    monkeypatch.setattr(VeaseClient, "wait_until_ready", lambda self, *args: None)

    class Started(Exception):
        pass

    def refuse(*args: Any) -> None:
        raise Started

    monkeypatch.setattr(scripting_module, "VeaseProcess", refuse)

    assert VeaseScripting().url == session.url
    with pytest.raises(Started):
        VeaseScripting(attach=False)
    with pytest.raises(Started):
        VeaseScripting(folder="/opt/vease")
