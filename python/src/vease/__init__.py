"""Drive the Vease app from Python.

    from vease import Vease

    with Vease.launch() as vease:  # starts Vease, closes it at the end of the block
        loaded = vease.data.load("model.og_brep")["data"]
        model_id = loaded[0]["id"]
        vease.style.model.surfaces.coloring(model_id, "random")
        vease.view.orient("zplus")
        vease.export.screenshot("model.png")

Vease.launch() runs the Vease found in folder=, on PATH, or installed by
`python -m vease install` (launch(install=True) installs the latest release if none is found).

To keep one Vease open across scripts, start it once from a terminal:

    python -m vease start   # then: status, stop

Vease.connect() then connects to it, and leaves it open on close(); so does
Vease.connect("http://127.0.0.1:3000") for any running Vease.

Entry points (help() on each gives its parameters and what it returns):

    Vease.launch, Vease.connect, install(version=None)

    vease.data           list, details, load, create, rename, delete
                         details(id) tells what a data can be styled with: start there
    vease.style          .image / .mesh / .model trees, one route per property, and colormaps()
                         attribute(ids, name)        color by an attribute, wherever it is stored
                         distinct_colors(ids)        tell data apart
                         color_collections(model_id, collection_ids, color="random")
    vease.view           reset, focus, orient, camera (azimuth, elevation, zoom...), save,
                         restore, scene; each returns once the view is final
    vease.filter         shrink, explode, slice, clip, threshold
    vease.viewer         state: camera, saved positions, z scaling
    vease.export         screenshot, project
    vease.horizon_stack  create, info

Every call raises VeaseError (status_code, message) when Vease refuses it.
"""

from __future__ import annotations

import os
from types import TracebackType
from typing import Self

from .client import (
    DEFAULT_READY_TIMEOUT,
    DEFAULT_REQUEST_TIMEOUT,
    VeaseClient,
    VeaseError,
)
from .installer import Installation, install

# Vease.launch() has an install flag, which hides install() in its body
from .installer import install as install_vease
from .launcher import DEFAULT_START_TIMEOUT, VeaseProcess, find_vease
from .resources.data import DataResource
from .resources.export import ExportResource
from .resources.filter import FilterResource
from .resources.horizon_stack import HorizonStackResource
from .resources.style import StyleResource
from .resources.view import ViewResource
from .resources.viewer import ViewerResource
from .session import running_session

__all__ = [
    "Installation",
    "Vease",
    "VeaseClient",
    "VeaseError",
    "VeaseProcess",
    "install",
]


class Vease:
    """Entry point: vease.data, .style, .view, .filter, .viewer, .export and .horizon_stack.

    Get one with Vease.connect() (a running Vease) or Vease.launch() (start one).
    """

    def __init__(self, client: VeaseClient, process: VeaseProcess | None = None):
        """Wrap a ready client; process is the Vease to close on close(), if owned."""
        self.client = client
        self.process = process
        self.data = DataResource(client)
        self.style = StyleResource(client)
        self.view = ViewResource(client)
        self.filter = FilterResource(client)
        self.viewer = ViewerResource(client)
        self.export = ExportResource(client)
        self.horizon_stack = HorizonStackResource(client)

    @classmethod
    def connect(
        cls,
        url: str | None = None,
        *,
        ready_timeout: float = DEFAULT_READY_TIMEOUT,
        request_timeout: float | None = DEFAULT_REQUEST_TIMEOUT,
    ) -> Self:
        """Connect to a running Vease, which close() leaves open.

        url: e.g. "http://127.0.0.1:3000"; without it, the Vease `python -m vease start`
        started. Raises ConnectionError when no url is given and none was started.
        """
        if url is None:
            session = running_session()
            if session is None:
                raise ConnectionError(
                    "No running Vease was started with `python -m vease start`: "
                    "start one so, pass its url, or use Vease.launch()"
                )
            url = session.url
        if not url.startswith(("http://", "https://")):
            raise ValueError(
                f"url must start with http:// or https://, got {url!r}; "
                "to start Vease from a folder, use Vease.launch(folder)"
            )
        client = VeaseClient(url, request_timeout)
        try:
            client.wait_until_ready(ready_timeout)
        except BaseException:
            client.close()
            raise
        return cls(client)

    @classmethod
    def launch(
        cls,
        folder: str | os.PathLike[str] | None = None,
        *,
        install: bool = False,
        log_path: str | os.PathLike[str] | None = None,
        start_timeout: float = DEFAULT_START_TIMEOUT,
        ready_timeout: float = DEFAULT_READY_TIMEOUT,
        request_timeout: float | None = DEFAULT_REQUEST_TIMEOUT,
    ) -> Self:
        """Start Vease, and close it on close() or at the end of a with block.

        Runs the Vease executable in folder; without folder, the one on PATH, else the
        newest one `python -m vease install` installed. install=True installs the latest
        release first when none is found (a download of several hundred MB). Its output
        goes to log_path, a new temporary file by default.
        """
        if install and folder is None:
            try:
                find_vease()
            except FileNotFoundError:
                install_vease()
        process = VeaseProcess(folder, log_path, start_timeout)
        client = VeaseClient(process.url, request_timeout)
        try:
            client.wait_until_ready(ready_timeout, process.is_alive)
        except BaseException:
            client.close()
            process.stop()
            raise
        return cls(client, process)

    @property
    def url(self) -> str:
        """Root URL of the Vease this object talks to."""
        return self.client.app_url

    @property
    def mcp_url(self) -> str:
        """MCP endpoint of this Vease, for agents that drive it through tools."""
        return self.client.mcp_url

    def close(self) -> None:
        """Close the connection, and Vease itself if this object started it."""
        self.client.close()
        if self.process is not None:
            self.process.stop()

    def __enter__(self) -> Self:
        return self

    def __exit__(
        self,
        exc_type: type[BaseException] | None,
        exc: BaseException | None,
        traceback: TracebackType | None,
    ) -> None:
        self.close()
