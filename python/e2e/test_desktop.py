"""Drive a real Vease desktop app, as an agent would: launch, load, style, snapshot, close.

Runs only with $VEASE_FOLDER set to the folder of a Vease executable, such as the
release/0.0.0/linux-unpacked or win-unpacked folder `npm run build:desktop:unpacked`
makes, and $GEODE_USER_EMAIL and $GEODE_USER_PASSWORD set to a Vease account with a
verified email, which Vease logs in with; on Linux, without a display, under xvfb-run.
CI runs it on the desktop app of the commit it tests:

    VEASE_FOLDER=release/0.0.0/linux-unpacked xvfb-run pytest python/e2e
"""

from __future__ import annotations

import os
import sys
import time
from collections.abc import Iterator
from pathlib import Path

import pytest

from vease import Vease

FOLDER_ENV = "VEASE_FOLDER"
EMAIL_ENV = "GEODE_USER_EMAIL"
PASSWORD_ENV = "GEODE_USER_PASSWORD"
DATA = Path(__file__).resolve().parents[2] / "tests" / "e2e" / "tests" / "data"
# Starting Vease starts its back and viewer too: slow on a CI runner, above all on Windows
READY_TIMEOUT = 600.0
STOP_TIMEOUT = 30.0
PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"

# An empty variable counts as unset: CI passes the secrets a repository may not have
pytestmark = [
    pytest.mark.skipif(
        not os.environ.get(FOLDER_ENV), reason=f"${FOLDER_ENV} is not set"
    ),
    pytest.mark.skipif(
        not (os.environ.get(EMAIL_ENV) and os.environ.get(PASSWORD_ENV)),
        reason=f"${EMAIL_ENV} and ${PASSWORD_ENV} are not both set: Vease needs a login",
    ),
]


@pytest.fixture(scope="module")
def vease() -> Iterator[Vease]:
    """One Vease for the whole module: closing it must leave no process behind."""
    with Vease.launch(
        os.environ[FOLDER_ENV],
        start_timeout=READY_TIMEOUT,
        ready_timeout=READY_TIMEOUT,
        email=os.environ[EMAIL_ENV],
        password=os.environ[PASSWORD_ENV],
    ) as started:
        yield started
        assert started.process is not None
        process = started.process

    assert not process.is_alive()
    if sys.platform != "win32":
        # Vease leads its own process group, with its back and viewer
        deadline = time.monotonic() + STOP_TIMEOUT
        while _group_alive(process.process.pid) and time.monotonic() < deadline:
            time.sleep(0.2)
        assert not _group_alive(process.process.pid), "Vease left processes behind"


def screenshot(vease: Vease, path: Path) -> bytes:
    saved = Path(vease.export.screenshot(str(path)))
    image = saved.read_bytes()
    assert image.startswith(PNG_SIGNATURE)
    return image


def test_reports_the_version_of_this_build(vease: Vease):
    # Built from a checkout: 0.0.0, which the version check leaves alone
    assert vease.client.get("version") == {"version": "0.0.0"}


def test_loads_styles_and_snapshots_a_mesh(vease: Vease, tmp_path: Path):
    loaded = vease.data.load(str(DATA / "test.og_psf3d"))["data"]
    mesh_id = loaded[0]["id"]
    assert loaded[0]["viewer_object_type"] == "mesh"
    details = vease.data.details(mesh_id)
    assert "test_polygon" in {attribute["name"] for attribute in details["attributes"]}

    vease.view.reset()
    vease.view.camera(azimuth=30, elevation=30)
    plain = screenshot(vease, tmp_path / "plain.png")
    result = vease.style.attribute(mesh_id, "test_polygon", colormap="batlow")
    colored = screenshot(vease, tmp_path / "colored.png")

    assert result == {"ids": [mesh_id]}
    assert colored != plain


def test_styles_the_components_of_a_model(vease: Vease):
    loaded = vease.data.load(str(DATA / "test.og_brep"))["data"]
    model_id = loaded[0]["id"]
    components = vease.data.details(model_id)["components"]
    surfaces = [c["geode_id"] for c in components if c["type"] == "Surface"]
    assert surfaces

    vease.style.model.blocks.visibility(model_id, False)
    vease.style.model.surfaces.color(model_id, "#d74242", component_ids=surfaces[:1])

    styled = {c["geode_id"]: c for c in vease.data.details(model_id)["components"]}
    assert styled[surfaces[0]]["style"]["color"] == "#d74242"


def _group_alive(pid: int) -> bool:
    try:
        os.killpg(pid, 0)
    except ProcessLookupError:
        return False
    return True
