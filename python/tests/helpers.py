"""Fakes of Vease, of its HTTP layer and of GitHub, shared by the tests."""

from __future__ import annotations

import hashlib
import http.server
import json
import os
import stat
import sys
import textwrap
import threading
import zipfile
from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest
import requests

from vease import launcher
from vease.__main__ import main
from vease.client import READY_ROUTE, VeaseClient, VeaseError
from vease.installer import apps_dir, asset_name
from vease.launcher import VeaseProcess
from vease.resources.style import StyleResource

posix_only = pytest.mark.skipif(
    sys.platform == "win32",
    reason="runs a fake Vease by its shebang, or checks Unix permissions",
)


# A whole Vease, for VeaseProcess and the CLI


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


def write_fake_vease(folder: Path) -> Path:
    """The fake Vease, as the executable of a Vease folder."""
    executable = folder / "vease"
    executable.write_text(f"#!{sys.executable}\n" + textwrap.dedent(FAKE_VEASE))
    executable.chmod(0o755)
    return executable


def child_alive(pid: int) -> bool:
    """Whether a process runs, a zombie not counting (Linux; elsewhere, whether it exists)."""
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    status = Path(f"/proc/{pid}/stat")
    try:
        # The state follows the parenthesized command name: Z for a zombie
        return status.read_text().rsplit(")", 1)[1].split()[0] != "Z"
    except (OSError, IndexError):
        return True


def write_script(folder: Path, name: str, script: str = "") -> Path:
    """An executable shell script in folder."""
    path = folder / name
    path.write_text("#!/bin/sh\n" + textwrap.dedent(script))
    path.chmod(0o755)
    return path


def run_cli(
    capsys: pytest.CaptureFixture[str], *args: str
) -> tuple[int, dict[str, Any]]:
    """Runs `python -m vease args`: its exit code and printed JSON."""
    code = main(list(args))
    return code, json.loads(capsys.readouterr().out)


def recording_wait_for_url(
    started: list[VeaseProcess],
) -> Callable[[VeaseProcess, float], str]:
    """VeaseProcess._wait_for_url, recording each process into started."""
    original_wait = VeaseProcess._wait_for_url

    def record(self: VeaseProcess, timeout: float) -> str:
        started.append(self)
        return original_wait(self, timeout)

    return record


# Launches refused, and Vease or GitHub out of reach


class Started(Exception):
    """Raised instead of starting a Vease."""


def refuse(*args: Any) -> None:
    raise Started


def missing(*args: Any) -> str:
    raise FileNotFoundError


def unreachable(*args: Any, **kwargs: Any) -> Any:
    raise requests.ConnectionError("offline")


# The HTTP layer of VeaseClient


class FakeResponse:
    """A requests response: a str payload is a body that is not JSON."""

    def __init__(self, status: int, payload: Any):
        self.status_code = status
        self.ok = status < 400
        self.payload = payload
        self.text = str(payload)

    def json(self) -> Any:
        if isinstance(self.payload, str):
            # What requests raises for a body that is not JSON
            raise ValueError("not JSON")  # noqa: TRY004
        return self.payload


class FakeSession:
    """Answers each request with the next item of answers; an exception item is raised."""

    def __init__(self, *answers: Any):
        self.answers = list(answers)
        self.urls: list[str] = []
        self.timeouts: list[Any] = []

    def _next(self, url: str, timeout: Any) -> Any:
        self.urls.append(url)
        self.timeouts.append(timeout)
        answer = self.answers.pop(0) if len(self.answers) > 1 else self.answers[0]
        if isinstance(answer, BaseException):
            raise answer
        return answer

    def request(self, method: str, url: str, timeout: Any = None, **kwargs: Any) -> Any:
        return self._next(url, timeout)

    def get(self, url: str, timeout: Any = None, **kwargs: Any) -> Any:
        return self._next(url, timeout)

    def close(self) -> None:
        pass


def client_with(
    session: FakeSession, request_timeout: float | None = 300
) -> VeaseClient:
    client = VeaseClient("http://127.0.0.1:3000/", request_timeout)
    client.session = session  # type: ignore[assignment]
    return client


def client_answering(response: FakeResponse) -> VeaseClient:
    """A client whose every request gets response."""
    return client_with(FakeSession(response))


# Clients the resources call instead of VeaseClient


class FakeClient:
    """Records every call and answers each with answer."""

    def __init__(self, answer: Any = None):
        self.calls: list[tuple[str, str, dict[str, Any]]] = []
        self.answer = answer

    def get(self, path: str, params: dict | None = None) -> Any:
        self.calls.append(("GET", path, {"params": params}))
        return self.answer

    def post(
        self, path: str, json: dict | None = None, files: dict | None = None
    ) -> Any:
        self.calls.append(("POST", path, {"json": json, "files": files}))
        return self.answer


class VersionClient:
    """Answers the version route like a Vease of version; None: one without the route."""

    app_url = "http://127.0.0.1:3000"

    def __init__(self, version: str | None):
        self.version = version

    def get(self, path: str) -> Any:
        assert path == "version"
        if self.version is None:
            raise VeaseError(404, "Page not found: /api/controller/version")
        return {"version": self.version}


MESH = "mesh000000000000000000000000000a"
OTHER_MESH = "mesh000000000000000000000000000b"
MODEL = "model00000000000000000000000000a"
IMAGE = "image00000000000000000000000000a"


def attribute(target: str, location: str, name: str) -> dict[str, Any]:
    return {"target": target, "location": location, "name": name, "nbItems": 1}


DETAILS: dict[str, dict[str, Any]] = {
    MESH: {
        "id": MESH,
        "viewerObjectType": "mesh",
        "targets": ["points", "edges", "polygons"],
        "attributes": [
            attribute("points", "vertex", "depth"),
            attribute("polygons", "vertex", "depth"),
            attribute("polygons", "polygon", "depth"),
        ],
    },
    OTHER_MESH: {
        "id": OTHER_MESH,
        "viewerObjectType": "mesh",
        "targets": ["points", "edges", "polygons"],
        "attributes": [attribute("polygons", "polygon", "depth")],
    },
    MODEL: {
        "id": MODEL,
        "viewerObjectType": "model",
        "targets": ["points", "edges", "lines", "surfaces"],
        "components": [
            {"geodeId": "l1", "name": "Line 1", "type": "Line"},
            {"geodeId": "s1", "name": "Top", "type": "Surface"},
            {"geodeId": "s2", "name": "Fault", "type": "Surface"},
            {
                "geodeId": "f1",
                "name": "Faults",
                "type": "SurfaceCollection",
                "items": ["s2"],
            },
            {
                "geodeId": "b1",
                "name": "Boundary",
                "type": "ModelBoundary",
                "items": ["s1", "l1", "x9"],
            },
        ],
        "attributes": [
            attribute("lines", "vertex", "depth"),
            attribute("surfaces", "vertex", "depth"),
        ],
    },
    IMAGE: {
        "id": IMAGE,
        "viewerObjectType": "image",
        "targets": [],
        "attributes": [],
    },
}


class DetailsClient:
    """Answers data/details per id; every style route styles all its ids."""

    def __init__(self, failed: list[dict[str, Any]] | None = None):
        self.posts: list[tuple[str, dict[str, Any]]] = []
        self.failed = failed

    def get(self, path: str, params: dict[str, Any] | None = None) -> Any:
        assert path == "/data/details" and params is not None
        return DETAILS[params["id"]]

    def post(
        self,
        path: str,
        json: dict[str, Any] | None = None,
        files: dict[str, Any] | None = None,
    ) -> Any:
        assert json is not None
        self.posts.append((path, json))
        result: dict[str, Any] = {"ids": json["ids"]}
        if self.failed:
            result["failed"] = self.failed
        return result


def style_with(client: DetailsClient) -> StyleResource:
    return StyleResource(client)  # type: ignore[arg-type]


# A running Vease, for Vease.connect()


class FakeRunningVease:
    """Answers the readiness, version and controller routes, only to requests with token.

    Without a token, it answers everyone, as a desktop Vease does. requests records the path
    and the Authorization header of each request; redirects maps a path to the URL it
    redirects to.
    """

    def __init__(self, token: str | None = None):
        self.requests: list[tuple[str, str | None]] = []
        self.redirects: dict[str, str] = {}
        fake = self

        class Handler(http.server.BaseHTTPRequestHandler):
            def do_GET(self) -> None:
                authorization = self.headers["Authorization"]
                fake.requests.append((self.path, authorization))
                if token is not None and authorization != f"Bearer {token}":
                    self._send(401, {"statusCode": 401, "message": "Unauthorized"})
                elif self.path in fake.redirects:
                    self.send_response(307)
                    self.send_header("Location", fake.redirects[self.path])
                    self.send_header("Content-Length", "0")
                    self.end_headers()
                elif self.path == READY_ROUTE:
                    self._send(200, {"isReady": True})
                else:
                    response = {"version": "3.3.0"}
                    self._send(200, {"statusCode": 200, "response": response})

            def _send(self, status: int, payload: dict[str, Any]) -> None:
                body = json.dumps(payload).encode()
                self.send_response(status)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

            def log_message(self, *args: Any) -> None:
                pass

        self.server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.url = f"http://127.0.0.1:{self.server.server_port}"
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    @property
    def authorizations(self) -> set[str | None]:
        return {authorization for _, authorization in self.requests}


# GitHub and the installed Vease versions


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


def fake_installs(*versions: str) -> str:
    name = launcher.executable_names()[0]
    for version in versions:
        folder = apps_dir() / version
        folder.mkdir(parents=True)
        (folder / name).write_text("")
    return name
