from __future__ import annotations

import time
from pathlib import Path

import pytest
from helpers import child_alive, posix_only, write_script

from vease import launcher
from vease.launcher import VeaseProcess, find_vease, listening_url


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
