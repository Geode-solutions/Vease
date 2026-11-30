"""Download a Vease release from GitHub and install it where Vease.launch() finds it.

    python -m vease install [--version 3.2.0 | --latest]

By default, the release this package was published with (see vease.version). It goes to
~/.vease/app/<version> (or $VEASE_HOME/app/<version>), from the portable zip of the release,
checked against the sha256 digest GitHub gives; the other installed versions are removed.
The portable zip never updates itself: update this package, then install again.
"""

from __future__ import annotations

import hashlib
import logging
import os
import shutil
import stat
import sys
import zipfile
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import requests

from .launcher import executable_names
from .version import is_development, matching_vease_version, version_key

logger = logging.getLogger(__name__)

RELEASES_API = "https://api.github.com/repos/Geode-solutions/Vease/releases"
HOME_ENV = "VEASE_HOME"
TOKEN_ENV = "GITHUB_TOKEN"
API_TIMEOUT = 30.0
DOWNLOAD_TIMEOUT = 60.0
CHUNK_SIZE = 1 << 20

Progress = Callable[[int, int], None]


def vease_home() -> Path:
    """Folder of the installed Vease versions and the session file: $VEASE_HOME or ~/.vease."""
    override = os.environ.get(HOME_ENV)
    if override:
        return Path(override)
    return Path.home() / ".vease"


def apps_dir() -> Path:
    """Folder holding one sub-folder per installed Vease version."""
    return vease_home() / "app"


def asset_name() -> str:
    """Name of the portable release archive for this platform."""
    if sys.platform == "win32":
        return "vease_win32.zip"
    if sys.platform.startswith("linux"):
        return "vease_linux.zip"
    raise RuntimeError(f"Vease is released for Linux and Windows, not {sys.platform}")


@dataclass(frozen=True)
class Installation:
    """An installed Vease version and its executable."""

    version: str
    executable: Path


def find_executable(folder: Path) -> Path | None:
    """The Vease executable at the top of an installed (extracted) release folder."""
    if not folder.is_dir():
        return None
    wanted = {name.lower(): rank for rank, name in enumerate(executable_names())}
    found = sorted(
        (wanted[entry.name.lower()], entry)
        for entry in folder.iterdir()
        if entry.is_file() and entry.name.lower() in wanted
    )
    return found[0][1] if found else None


def installed_versions() -> list[Installation]:
    """Installed Vease versions, oldest first."""
    root = apps_dir()
    if not root.is_dir():
        return []
    installations = []
    for folder in root.iterdir():
        if folder.name.startswith("."):
            continue
        executable = find_executable(folder)
        if executable is not None:
            installations.append(Installation(folder.name, executable))
    return sorted(installations, key=lambda item: version_key(item.version))


def installed_vease() -> Installation | None:
    """The installed Vease this package drives, else the newest installed one, or None."""
    installations = installed_versions()
    wanted = matching_vease_version()
    for installation in installations:
        if installation.version == wanted:
            return installation
    return installations[-1] if installations else None


def _github_headers() -> dict[str, str]:
    headers = {"Accept": "application/vnd.github+json"}
    token = os.environ.get(TOKEN_ENV)
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return headers


def find_release(
    version: str | None = None, *, timeout: float = API_TIMEOUT
) -> dict[str, Any]:
    """GitHub description of a Vease release: the latest one when version is None."""
    url = (
        f"{RELEASES_API}/latest"
        if version is None
        else f"{RELEASES_API}/tags/v{version.removeprefix('v')}"
    )
    response = requests.get(url, headers=_github_headers(), timeout=timeout)
    if response.status_code == 404:
        raise ValueError(f"No Vease release {version or 'published'} on GitHub")
    response.raise_for_status()
    return response.json()


def _download(
    url: str, archive: Path, sha256: str, size: int, progress: Progress | None
) -> None:
    digest = hashlib.sha256()
    done = 0
    with requests.get(url, stream=True, timeout=DOWNLOAD_TIMEOUT) as response:
        response.raise_for_status()
        with open(archive, "wb") as file:
            for chunk in response.iter_content(CHUNK_SIZE):
                file.write(chunk)
                digest.update(chunk)
                done += len(chunk)
                if progress is not None:
                    progress(done, size)
    if digest.hexdigest() != sha256:
        raise RuntimeError(
            f"{url} does not match its published sha256 digest: nothing was installed"
        )


def _extract(archive: Path, destination: Path) -> None:
    # zipfile neither restores Unix permissions nor symbolic links: do it from the attributes
    with zipfile.ZipFile(archive) as zip_file:
        for info in zip_file.infolist():
            mode = info.external_attr >> 16
            if stat.S_ISLNK(mode) and sys.platform != "win32":
                link = destination / info.filename
                link.parent.mkdir(parents=True, exist_ok=True)
                target = zip_file.read(info).decode()
                if Path(target).is_absolute() or ".." in Path(target).parts:
                    raise RuntimeError(f"Unsafe link {info.filename} -> {target}")
                link.symlink_to(target)
                continue
            path = Path(zip_file.extract(info, destination))
            if sys.platform != "win32" and mode & 0o777:
                path.chmod(mode & 0o777)


def _remove_others(kept: str) -> None:
    for installation in installed_versions():
        if installation.version == kept:
            continue
        folder = apps_dir() / installation.version
        try:
            shutil.rmtree(folder)
            logger.info("Removed Vease %s from %s", installation.version, folder)
        except OSError as error:
            # A Vease still running from it, on Windows: removed on a later install
            logger.warning("Could not remove %s: %s", folder, error)


def install(
    version: str | None = None,
    *,
    latest: bool = False,
    force: bool = False,
    keep_others: bool = False,
    progress: Progress | None = None,
) -> Installation:
    """Install a Vease release and return it.

    version: by default the release this package drives (the latest one for a package
    installed from a checkout); latest=True takes the latest release instead. Does not
    download a version already installed, unless force. Removes the other installed
    versions, unless keep_others. progress, if given, is called with (bytes downloaded,
    total bytes) while downloading. Set $GITHUB_TOKEN to lift GitHub's rate limit on
    anonymous API calls.
    """
    if version is None and not latest:
        matching = matching_vease_version()
        version = None if is_development(matching) else matching
    # A known version already installed needs no GitHub call
    installation = None if force else _installed(version)
    if installation is None:
        release = find_release(version)
        installation = None if force else _installed(str(release["tag_name"]))
        if installation is None:
            installation = _download_release(release, progress)
    else:
        logger.info("Vease %s is already installed", installation.version)
    if not keep_others:
        _remove_others(installation.version)
    return installation


def _installed(version: str | None) -> Installation | None:
    if version is None:
        return None
    version = version.removeprefix("v")
    executable = find_executable(apps_dir() / version)
    return None if executable is None else Installation(version, executable)


def _download_release(
    release: dict[str, Any], progress: Progress | None
) -> Installation:
    tag = str(release["tag_name"])
    version = tag.removeprefix("v")
    target = apps_dir() / version
    name = asset_name()
    asset = next((a for a in release.get("assets", []) if a["name"] == name), None)
    if asset is None:
        raise RuntimeError(f"Vease release {tag} has no {name}")
    digest = str(asset.get("digest") or "")
    if not digest.startswith("sha256:"):
        raise RuntimeError(f"Vease release {tag} publishes no sha256 digest for {name}")
    apps_dir().mkdir(parents=True, exist_ok=True)
    archive = apps_dir() / f".{version}.zip.part"
    staging = apps_dir() / f".{version}.staging"
    try:
        logger.info("Downloading %s", asset["browser_download_url"])
        _download(
            asset["browser_download_url"],
            archive,
            digest.removeprefix("sha256:"),
            int(asset.get("size", 0)),
            progress,
        )
        shutil.rmtree(staging, ignore_errors=True)
        _extract(archive, staging)
        if find_executable(staging) is None:
            raise RuntimeError(f"{name} of {tag} holds no Vease executable")
        shutil.rmtree(target, ignore_errors=True)
        staging.rename(target)
    finally:
        archive.unlink(missing_ok=True)
        shutil.rmtree(staging, ignore_errors=True)
    executable = find_executable(target)
    assert executable is not None
    return Installation(version, executable)
