from __future__ import annotations

import os
import signal
import subprocess
from pathlib import Path
from typing import Any

import pytest
from helpers import (
    Started,
    missing,
    posix_only,
    recording_wait_for_url,
    refuse,
    run_cli,
)

import vease as scripting_module
from vease import Vease
from vease.__main__ import main
from vease.client import VeaseClient
from vease.launcher import VeaseProcess
from vease.session import Session, read_session, write_session
from vease.version import VersionMismatchError


@posix_only
def test_start_connect_stop(vease_folder: Path, capsys: pytest.CaptureFixture[str]):
    code, started = run_cli(capsys, "start", "--folder", str(vease_folder))
    assert (code, started["state"]) == (0, "started")
    assert started["mcp_url"] == started["url"] + "/mcp"
    assert read_session() == Session(
        started["url"], started["pid"], started["log_path"]
    )

    try:
        assert run_cli(capsys, "status") == (0, {**started, "state": "running"})
        assert run_cli(capsys, "start") == (0, {**started, "state": "already running"})
        with Vease.connect() as vease:
            assert vease.process is None
            assert vease.url == started["url"]
    finally:
        code, stopped = run_cli(capsys, "stop")

    assert (code, stopped["state"]) == (0, "stopped")
    assert read_session() is None
    assert not VeaseClient(started["url"]).is_ready()
    assert run_cli(capsys, "status") == (1, {"state": "not running"})


@posix_only
def test_stop_never_signals_a_pid_vease_no_longer_answers_for(
    capsys: pytest.CaptureFixture[str],
):
    # The recorded pid now belongs to an unrelated process: it must survive
    unrelated = subprocess.Popen(["sleep", "30"], start_new_session=True)
    try:
        write_session(Session("http://127.0.0.1:9", unrelated.pid, "vease.log"))

        assert run_cli(capsys, "stop") == (0, {"state": "not running"})

        assert unrelated.poll() is None
        assert read_session() is None
    finally:
        os.killpg(unrelated.pid, signal.SIGKILL)
        unrelated.wait()


def test_status_without_a_started_vease(capsys: pytest.CaptureFixture[str]):
    assert run_cli(capsys, "status") == (1, {"state": "not running"})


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

    code, started = run_cli(
        capsys, "start", "--folder", str(vease_folder), "--skip-version-check"
    )
    try:
        assert (code, started["state"]) == (0, "started")
    finally:
        run_cli(capsys, "stop")


def test_launch_installs_the_matching_release_when_asked(
    monkeypatch: pytest.MonkeyPatch, released: Any
):
    installs: list[Any] = []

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


def test_launch_passes_the_credentials_to_vease(monkeypatch: pytest.MonkeyPatch):
    started: list[tuple[Any, ...]] = []

    class Started(Exception):
        pass

    def record(*args: Any) -> None:
        started.append(args)
        raise Started

    monkeypatch.setattr(scripting_module, "VeaseProcess", record)

    with pytest.raises(Started):
        Vease.launch("/opt/vease", email="me@b.com", password="secret")
    with pytest.raises(Started):
        Vease.launch("/opt/vease")
    assert [args[-2:] for args in started] == [("me@b.com", "secret"), (None, None)]


@posix_only
def test_launch_timeout_points_to_the_login(
    vease_folder: Path, monkeypatch: pytest.MonkeyPatch
):
    def never_ready(self: VeaseClient, timeout: float, *args: Any) -> None:
        raise TimeoutError(f"Vease at {self.app_url} was not ready after {timeout:g}s")

    monkeypatch.setattr(VeaseClient, "wait_until_ready", never_ready)
    stopped: list[VeaseProcess] = []
    original_stop = VeaseProcess.stop

    def record_stop(self: VeaseProcess) -> None:
        stopped.append(self)
        original_stop(self)

    monkeypatch.setattr(VeaseProcess, "stop", record_stop)

    with pytest.raises(TimeoutError, match="email= and password=") as raised:
        Vease.launch(vease_folder, ready_timeout=0)

    assert "not ready after 0s" in str(raised.value)
    assert "log in once in the app" in str(raised.value)
    assert not stopped[0].is_alive()


def launch(folder: Path, **kwargs: Any) -> tuple[Vease, VeaseProcess]:
    vease = Vease.launch(folder, check_version=False, **kwargs)
    assert vease.process is not None
    return vease, vease.process


@posix_only
def test_keep_open_leaves_vease_open_after_the_block(
    vease_folder: Path, caplog: pytest.LogCaptureFixture
):
    vease, process = launch(vease_folder, keep_open=True)
    try:
        with vease:
            pass

        assert process.is_alive()
        with Vease.connect(vease.url, check_version=False) as connected:
            assert connected.url == vease.url
        [report] = [record.getMessage() for record in caplog.records]
        assert vease.url in report
        assert f"pid {process.process.pid}" in report
        assert str(process.log_path) in report
    finally:
        process.stop()


@posix_only
@pytest.mark.parametrize("error", [ValueError, KeyboardInterrupt])
def test_keep_open_stops_vease_when_the_block_raises(
    vease_folder: Path, caplog: pytest.LogCaptureFixture, error: type[BaseException]
):
    vease, process = launch(vease_folder, keep_open=True)
    try:
        with pytest.raises(error), vease:
            raise error

        assert not process.is_alive()
        assert caplog.records == []
    finally:
        process.stop()


@posix_only
def test_keep_open_stops_vease_when_the_block_raises_after_close(vease_folder: Path):
    vease, process = launch(vease_folder, keep_open=True)
    try:
        with pytest.raises(ValueError), vease:
            vease.close()
            assert process.is_alive()
            raise ValueError

        assert not process.is_alive()
    finally:
        process.stop()


@posix_only
def test_keep_open_reports_the_vease_left_open_once(
    vease_folder: Path, caplog: pytest.LogCaptureFixture
):
    vease, process = launch(vease_folder, keep_open=True)
    try:
        vease.close()
        vease.close()

        assert process.is_alive()
        assert len(caplog.records) == 1
    finally:
        process.stop()


@posix_only
def test_keep_open_does_not_report_a_vease_already_closed(
    vease_folder: Path, caplog: pytest.LogCaptureFixture
):
    vease, process = launch(vease_folder, keep_open=True)
    process.stop()

    vease.close()

    assert caplog.records == []


@posix_only
def test_launch_stops_vease_after_the_block_by_default(
    vease_folder: Path, caplog: pytest.LogCaptureFixture
):
    vease, process = launch(vease_folder)
    try:
        with vease:
            assert process.is_alive()

        assert not process.is_alive()
        assert caplog.records == []
    finally:
        process.stop()


@posix_only
def test_keep_open_leaves_several_vease_open(vease_folder: Path):
    urls: list[str] = []
    processes: list[VeaseProcess] = []
    try:
        for _ in range(2):
            vease, process = launch(vease_folder, keep_open=True)
            processes.append(process)
            with vease:
                urls.append(vease.url)

        assert all(process.is_alive() for process in processes)
        assert len(set(urls)) == 2
    finally:
        for process in processes:
            process.stop()


@posix_only
@pytest.mark.parametrize("keep_open", [False, True])
def test_the_end_of_the_block_calls_an_overridden_close(
    vease_folder: Path, keep_open: bool
):
    closed: list[str] = []

    class CleaningVease(Vease):
        def close(self) -> None:
            closed.append(self.url)
            super().close()

    vease = CleaningVease.launch(
        vease_folder, check_version=False, keep_open=keep_open
    )
    assert vease.process is not None
    try:
        with vease:
            pass

        assert closed == [vease.url]
        assert vease.process.is_alive() == keep_open
    finally:
        vease.process.stop()


@posix_only
def test_launch_stops_vease_when_the_constructor_raises(
    vease_folder: Path, monkeypatch: pytest.MonkeyPatch
):
    class FailingVease(Vease):
        def __init__(self, *args: Any, **kwargs: Any):
            raise ValueError("no")

    started: list[VeaseProcess] = []
    monkeypatch.setattr(VeaseProcess, "_wait_for_url", recording_wait_for_url(started))
    try:
        with pytest.raises(ValueError, match="no"):
            FailingVease.launch(vease_folder, check_version=False, keep_open=True)

        [process] = started
        assert not process.is_alive()
    finally:
        for process in started:
            process.stop()
