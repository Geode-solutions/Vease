"""Which Vease this package drives: the release with its own version number.

Each Vease release vX.Y.Z publishes the vease package X.Y.Z from the same commit, and only
that pair is tested together. Vease.launch() and Vease.connect() check the Vease they reach,
and warn (at most once a day) when a newer release is out.
"""

from __future__ import annotations

import json
import logging
import os
import re
import time
from importlib import metadata
from typing import TYPE_CHECKING, Any

import requests

from .client import VeaseError

if TYPE_CHECKING:
    from .client import VeaseClient

logger = logging.getLogger(__name__)

# Version of a package or a Vease built from a checkout, not released: never checked
DEVELOPMENT_VERSION = "0.0.0"
# Versions of the cloud images, which name no release: never checked
CLOUD_VERSIONS = ("latest", "next")
VERSION_ROUTE = "version"
# Set to any value to never look for a newer release
NO_UPDATE_CHECK_ENV = "VEASE_NO_UPDATE_CHECK"
UPDATE_CHECK_INTERVAL = 24 * 3600.0
UPDATE_CHECK_TIMEOUT = 3.0
VERSION_PATTERN = re.compile(r"^(\d+(?:\.\d+)*)(?:-([0-9A-Za-z.-]+))?$")
PEP440_RC_PATTERN = re.compile(r"^(\d+\.\d+\.\d+)rc(\d+)$")


def package_version() -> str:
    """Version of this vease package, as pip shows it (3.3.0, 3.3.0rc1)."""
    try:
        return metadata.version("vease")
    except metadata.PackageNotFoundError:
        return DEVELOPMENT_VERSION


def matching_vease_version() -> str:
    """The Vease release this package was published with (3.3.0, 3.3.0-rc.1)."""
    version = package_version()
    match = PEP440_RC_PATTERN.match(version)
    if match is not None:
        return f"{match.group(1)}-rc.{match.group(2)}"
    return version


def is_development(version: str) -> bool:
    """Whether a version comes from a checkout rather than a release."""
    return version == DEVELOPMENT_VERSION


def version_key(version: str) -> tuple[Any, ...]:
    """Sort key of Vease versions: 3.2.0 after 3.2.0-rc.10 after 3.2.0-rc.9."""
    match = VERSION_PATTERN.match(version.removeprefix("v"))
    if match is None:
        return ((), 0, ())
    release = tuple(int(part) for part in match.group(1).split("."))
    pre = match.group(2)
    if pre is None:
        return (release, 1, ())
    parts = tuple(
        (0, int(part), "") if part.isdigit() else (1, 0, part)
        for part in pre.split(".")
    )
    return (release, 0, parts)


class VersionMismatchError(VeaseError):
    """The Vease reached is not the release this package drives.

    expected: the Vease version this package needs; actual: the one reached, None when it
    is too old to tell (no version route, before 3.3.0).
    """

    def __init__(self, expected: str, actual: str | None, url: str):
        self.expected = expected
        self.actual = actual
        if actual is not None and version_key(actual) > version_key(expected):
            fix = "update this package: `pip install -U vease`"
        else:
            fix = (
                f"install Vease {expected}: `python -m vease install`, "
                "or Vease.launch(install=True)"
            )
        found = actual or "older than 3.3.0"
        super().__init__(
            None,
            f"Vease {found} at {url} does not match the vease package "
            f"{package_version()}, made for Vease {expected}: {fix}. "
            "check_version=False skips this check, at your own risk",
        )


def vease_version(client: VeaseClient) -> str | None:
    """Version of the Vease client talks to; None when it is too old to tell."""
    try:
        response = client.get(VERSION_ROUTE)
    except VeaseError as error:
        if error.status_code == 404:
            return None
        raise
    return str(response["version"])


def check_version(client: VeaseClient) -> None:
    """Raise VersionMismatchError unless client talks to the Vease this package drives.

    Development builds, of this package or of Vease, and cloud Veases are never checked.
    """
    expected = matching_vease_version()
    if is_development(expected):
        return
    actual = vease_version(client)
    if actual is not None and (
        is_development(actual) or actual in CLOUD_VERSIONS or actual == expected
    ):
        return
    raise VersionMismatchError(expected, actual, client.app_url)


def _update_cache_path() -> Any:
    # Imported here: the installer imports this module
    from .installer import vease_home

    return vease_home() / "latest_release.json"


def _latest_release() -> str | None:
    """Latest Vease release on GitHub, asked at most once a day; None if unknown."""
    from .installer import find_release

    path = _update_cache_path()
    try:
        cached = json.loads(path.read_text())
        if time.time() - float(cached["checked_at"]) < UPDATE_CHECK_INTERVAL:
            return str(cached["version"])
    except (OSError, ValueError, KeyError, TypeError):
        pass
    try:
        latest = str(find_release(timeout=UPDATE_CHECK_TIMEOUT)["tag_name"])
    except (requests.RequestException, ValueError, KeyError, TypeError):
        return None
    latest = latest.removeprefix("v")
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps({"checked_at": time.time(), "version": latest}))
    except OSError:
        pass
    return latest


def warn_if_outdated() -> None:
    """Log a warning when a Vease release newer than this package is out.

    Only the latest release is supported. Never raises; $VEASE_NO_UPDATE_CHECK turns it off.
    """
    if os.environ.get(NO_UPDATE_CHECK_ENV):
        return
    current = matching_vease_version()
    if is_development(current):
        return
    latest = _latest_release()
    if latest is not None and version_key(latest) > version_key(current):
        logger.warning(
            "Vease %s is out, this package drives Vease %s: update both with "
            "`pip install -U vease` then `python -m vease install`",
            latest,
            current,
        )
