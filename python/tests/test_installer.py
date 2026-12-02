from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest
from helpers import FakeGitHub, fake_installs, posix_only

from vease import launcher
from vease.__main__ import main
from vease.installer import (
    Installation,
    apps_dir,
    install,
    installed_vease,
)


def test_install_extracts_the_checked_release(github: FakeGitHub):
    progress: list[tuple[int, int]] = []

    installation = install(progress=lambda done, total: progress.append((done, total)))

    folder = apps_dir() / "3.2.0"
    assert installation == Installation(
        "3.2.0", folder / launcher.executable_names()[0]
    )
    assert (folder / "resources" / "app.asar").read_text() == "app"
    assert progress[-1] == (len(github.archive), len(github.archive))
    assert [path.name for path in apps_dir().iterdir()] == ["3.2.0"]


@posix_only
def test_install_keeps_the_executable_runnable(github: FakeGitHub):
    installation = install()

    assert installation.executable.stat().st_mode & 0o777 == 0o755


def test_install_skips_an_installed_version_unless_forced(github: FakeGitHub):
    install("3.2.0")
    install()
    assert github.downloads == 1

    install(force=True)
    assert github.downloads == 2


def test_install_refuses_an_archive_that_does_not_match_its_digest(
    github: FakeGitHub,
):
    github.digest = "sha256:" + "0" * 64

    with pytest.raises(RuntimeError, match="sha256"):
        install()
    assert list(apps_dir().iterdir()) == []


def test_install_reports_an_unknown_version(github: FakeGitHub):
    with pytest.raises(ValueError, match="No Vease release 9.9.9"):
        install("9.9.9")


def test_launch_finds_the_newest_installed_version(monkeypatch: pytest.MonkeyPatch):
    name = fake_installs(
        "3.1.9", "3.2.0", "3.2.0-rc.10", "3.2.0-rc.9", ".3.3.0.staging"
    )
    monkeypatch.setattr(launcher.shutil, "which", lambda name: None)

    assert installed_vease() == Installation("3.2.0", apps_dir() / "3.2.0" / name)
    assert launcher.find_vease() == str(apps_dir() / "3.2.0" / name)


def test_launch_prefers_the_installed_version_this_package_drives(
    monkeypatch: pytest.MonkeyPatch, released: Any
):
    released("3.2.0rc9")
    name = fake_installs("3.2.0", "3.2.0-rc.9")
    monkeypatch.setattr(launcher.shutil, "which", lambda name: "/usr/bin/vease")

    assert installed_vease() == Installation(
        "3.2.0-rc.9", apps_dir() / "3.2.0-rc.9" / name
    )
    assert launcher.find_vease() == str(apps_dir() / "3.2.0-rc.9" / name)

    released("3.3.0")
    # Not installed: the one on PATH, else the newest installed
    assert launcher.find_vease() == "/usr/bin/vease"
    monkeypatch.setattr(launcher.shutil, "which", lambda name: None)
    assert launcher.find_vease() == str(apps_dir() / "3.2.0" / name)


def test_install_takes_the_release_this_package_drives(
    github: FakeGitHub, released: Any
):
    github.versions = ["3.1.0", "3.2.0"]
    released("3.1.0")

    assert install().version == "3.1.0"
    assert install(latest=True).version == "3.2.0"
    # The other versions go, unless kept
    assert [path.name for path in apps_dir().iterdir()] == ["3.2.0"]
    install("3.1.0", keep_others=True)
    assert sorted(path.name for path in apps_dir().iterdir()) == ["3.1.0", "3.2.0"]


def test_install_of_an_installed_version_calls_no_github(
    github: FakeGitHub, released: Any
):
    released("3.2.0")
    install()
    calls = github.api_calls

    install()
    install("v3.2.0")

    assert (github.api_calls, github.downloads) == (calls, 1)


def test_find_vease_says_how_to_install(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr(launcher.shutil, "which", lambda name: None)

    with pytest.raises(FileNotFoundError, match="python -m vease install"):
        launcher.find_vease()


def test_cli_install_latest(
    github: FakeGitHub, released: Any, capsys: pytest.CaptureFixture[str]
):
    github.versions = ["3.1.0", "3.2.0"]
    released("3.1.0")

    assert main(["install", "--latest"]) == 0

    assert json.loads(capsys.readouterr().out)["version"] == "3.2.0"


def test_cli_install(github: FakeGitHub, capsys: pytest.CaptureFixture[str]):
    assert main(["install", "--version", "3.2.0"]) == 0

    out = json.loads(capsys.readouterr().out)
    assert out["state"] == "installed"
    assert out["version"] == "3.2.0"
    assert Path(out["executable"]).is_file()
    assert main(["install", "--version", "9.9.9"]) == 2
    assert "No Vease release" in capsys.readouterr().err
