from __future__ import annotations

import os
import time
from pathlib import Path

import pytest
from helpers import child_alive, posix_only, write_script

from vease import launcher
from vease.launcher import (
    EMAIL_ENV,
    PASSWORD_ENV,
    VeaseProcess,
    find_vease,
    listening_url,
    vease_env,
)


@pytest.mark.parametrize(
    ("output", "url"),
    [
        ("Listening on http://127.0.0.1:3000", "http://127.0.0.1:3000"),
        ("Listening on http://[::1]:3001/", "http://[::1]:3001"),
        # Wildcards and localhost go through the IPv4 loopback: localhost is slow on Windows
        ("Listening on http://[::]:3002", "http://127.0.0.1:3002"),
        ("Listening on http://0.0.0.0:3003", "http://127.0.0.1:3003"),
        ("Listening on http://localhost:3004/", "http://127.0.0.1:3004"),
        (
            "boot\n[nitro] Listening on http://192.168.1.2:3005 x",
            "http://192.168.1.2:3005",
        ),
        ("Starting...", None),
    ],
)
def test_listening_url(output: str, url: str | None):
    assert listening_url(output) == url


def test_find_vease_in_a_folder(tmp_path: Path, names: None):
    appimage = write_script(tmp_path, "vease_linux.AppImage")

    assert find_vease(tmp_path) == str(appimage)


def test_find_vease_on_path_also_tries_the_appimage(
    tmp_path: Path, names: None, monkeypatch: pytest.MonkeyPatch
):
    appimage = write_script(tmp_path, "vease_linux.AppImage")
    monkeypatch.setattr(
        launcher.shutil,
        "which",
        lambda name: str(appimage) if name.endswith(".AppImage") else None,
    )

    assert find_vease() == str(appimage)


def test_find_vease_errors(
    tmp_path: Path, names: None, monkeypatch: pytest.MonkeyPatch
):
    with pytest.raises(NotADirectoryError):
        find_vease(tmp_path / "missing")
    with pytest.raises(FileNotFoundError, match="vease_linux.AppImage"):
        find_vease(tmp_path)
    monkeypatch.setattr(launcher.shutil, "which", lambda name: None)
    with pytest.raises(FileNotFoundError, match="PATH"):
        find_vease()


@posix_only
def test_process_finds_the_url_and_stops_its_children(tmp_path: Path, names: None):
    child_pid = tmp_path / "child.pid"
    write_script(
        tmp_path,
        "vease",
        f"""\
        sleep 300 &
        echo $! > {child_pid}
        echo "Listening on http://[::]:4321"
        wait
        """,
    )
    log_path = tmp_path / "vease.log"

    process = VeaseProcess(tmp_path, log_path, start_timeout=10)

    assert process.url == "http://127.0.0.1:4321"
    assert process.log_path == log_path
    process.stop()
    assert not process.is_alive()
    child = int(child_pid.read_text())
    # The child got the signal too, but may still be exiting, or waiting to be reaped
    deadline = time.monotonic() + 5
    while child_alive(child) and time.monotonic() < deadline:
        time.sleep(0.05)
    assert not child_alive(child)
    process.stop()


@posix_only
def test_process_reports_an_early_exit(tmp_path: Path, names: None):
    write_script(tmp_path, "vease", "echo boom\nexit 3\n")

    with pytest.raises(RuntimeError, match=r"exited \(code 3\)"):
        VeaseProcess(tmp_path, tmp_path / "vease.log", start_timeout=10)


@posix_only
def test_process_times_out_and_is_stopped(
    tmp_path: Path, names: None, monkeypatch: pytest.MonkeyPatch
):
    write_script(tmp_path, "vease", "exec sleep 300\n")
    started: list[VeaseProcess] = []
    original_wait = VeaseProcess._wait_for_url

    def record(self: VeaseProcess, timeout: float) -> str:
        started.append(self)
        return original_wait(self, timeout)

    monkeypatch.setattr(VeaseProcess, "_wait_for_url", record)

    with pytest.raises(TimeoutError, match="did not announce"):
        VeaseProcess(tmp_path, tmp_path / "vease.log", start_timeout=0.5)
    assert not started[0].is_alive()


@posix_only
def test_process_logs_to_a_temporary_file_by_default(tmp_path: Path, names: None):
    write_script(
        tmp_path, "vease", 'echo "Listening on http://127.0.0.1:1"\nexec sleep 300\n'
    )

    process = VeaseProcess(tmp_path, start_timeout=10)
    try:
        assert process.log_path.name.startswith("vease-")
        assert process.log_path.parent != Path.cwd()
    finally:
        process.stop()
        process.log_path.unlink()


def env_reporting_vease(folder: Path) -> Path:
    """A Vease writing the credentials it got from its environment to a file."""
    report = folder / "env.txt"
    write_script(
        folder,
        "vease",
        f"""\
        echo "${{VEASE_EMAIL-unset}} ${{VEASE_PASSWORD-unset}}" > {report}
        echo "Listening on http://127.0.0.1:1"
        exec sleep 300
        """,
    )
    return report


@posix_only
def test_process_passes_the_credentials_in_its_environment_only(
    tmp_path: Path, names: None, monkeypatch: pytest.MonkeyPatch
):
    monkeypatch.delenv(EMAIL_ENV, raising=False)
    monkeypatch.delenv(PASSWORD_ENV, raising=False)
    report = env_reporting_vease(tmp_path)

    process = VeaseProcess(
        tmp_path, tmp_path / "vease.log", 10, email="me@b.com", password="secret"
    )
    process.stop()

    assert report.read_text() == "me@b.com secret\n"
    assert "secret" not in str(process.process.args)
    assert EMAIL_ENV not in os.environ
    assert PASSWORD_ENV not in os.environ


@posix_only
def test_process_inherits_the_environment_without_credentials(
    tmp_path: Path, names: None, monkeypatch: pytest.MonkeyPatch
):
    monkeypatch.setenv(EMAIL_ENV, "env@b.com")
    monkeypatch.setenv(PASSWORD_ENV, "from-env")
    report = env_reporting_vease(tmp_path)

    VeaseProcess(tmp_path, tmp_path / "vease.log", 10).stop()

    assert report.read_text() == "env@b.com from-env\n"


@pytest.mark.parametrize(
    ("email", "password"), [("me@b.com", None), (None, "secret"), ("me@b.com", "")]
)
def test_credentials_go_together(email: str | None, password: str | None):
    with pytest.raises(ValueError, match="both email and password"):
        vease_env(email, password)


def test_credentials_extend_the_environment(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("OTHER", "kept")

    env = vease_env("me@b.com", "secret")

    assert env is not None
    assert (env["OTHER"], env[EMAIL_ENV], env[PASSWORD_ENV]) == (
        "kept",
        "me@b.com",
        "secret",
    )
    assert vease_env(None, None) is None
