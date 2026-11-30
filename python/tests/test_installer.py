from __future__ import annotations

import hashlib
import http.server
import json
import stat
import sys
import threading
import zipfile
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest

from vease import installer, launcher
from vease.__main__ import main
from vease.installer import (
    Installation,
    apps_dir,
    asset_name,
    install,
    installed_vease,
)

posix_only = pytest.mark.skipif(sys.platform == "win32", reason="Unix permissions")


class FakeGitHub:
    """Serves the releases API and the release archives, counting the calls."""

    def __init__(self, archive: bytes, digest: str | None = None):
        self.archive = archive
        self.digest = digest or "sha256:" + hashlib.sha256(archive).hexdigest()
        # Oldest first: the last one is the latest
        self.versions = ["3.2.0"]
        self.api_calls = 0
        self.downloads = 0
        fake = self

        class Handler(http.server.BaseHTTPRequestHandler):
            def do_GET(self) -> None:
                tags = {f"/releases/tags/v{v}": v for v in fake.versions}
                if self.path == "/download/archive.zip":
                    fake.downloads += 1
                    self._send(fake.archive, "application/zip")
                elif self.path == "/releases/latest":
                    fake.api_calls += 1
                    release = fake.release(fake.versions[-1])
                    self._send(json.dumps(release).encode(), "application/json")
                elif self.path in tags:
                    fake.api_calls += 1
                    release = fake.release(tags[self.path])
                    self._send(json.dumps(release).encode(), "application/json")
                else:
                    self.send_response(404)
                    self.end_headers()

            def _send(self, body: bytes, content_type: str) -> None:
                self.send_response(200)
                self.send_header("Content-Type", content_type)
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

            def log_message(self, *args: Any) -> None:
                pass

        self.server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.url = f"http://127.0.0.1:{self.server.server_port}"
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def release(self, version: str) -> dict[str, Any]:
        return {
            "tag_name": f"v{version}",
            "assets": [
                {
                    "name": asset_name(),
                    "size": len(self.archive),
                    "digest": self.digest,
                    "browser_download_url": f"{self.url}/download/archive.zip",
                }
            ],
        }


def release_archive(tmp_path: Path) -> bytes:
    path = tmp_path / "release.zip"
    executable = launcher.executable_names()[0]
    with zipfile.ZipFile(path, "w") as archive:
        info = zipfile.ZipInfo(executable)
        info.external_attr = (stat.S_IFREG | 0o755) << 16
        archive.writestr(info, "#!/bin/sh\n")
        archive.writestr("resources/app.asar", "app")
    return path.read_bytes()


@pytest.fixture
def github(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[FakeGitHub]:
    fake = FakeGitHub(release_archive(tmp_path))
    monkeypatch.setattr(installer, "RELEASES_API", f"{fake.url}/releases")
    yield fake
    fake.server.shutdown()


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


def fake_installs(*versions: str) -> str:
    name = launcher.executable_names()[0]
    for version in versions:
        folder = apps_dir() / version
        folder.mkdir(parents=True)
        (folder / name).write_text("")
    return name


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
