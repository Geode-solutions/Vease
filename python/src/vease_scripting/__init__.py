"""Drive the Vease app from Python.

    from vease_scripting import VeaseScripting

    with VeaseScripting() as vease:  # starts Vease, closes it at the end of the block
        loaded = vease.data.load("model.og_brep")["data"]
        model_id = loaded[0]["id"]
        vease.style.model.surfaces.coloring(model_id, "random")
        vease.view.orient("zplus")
        vease.export.screenshot("model.png")

To keep one Vease open across scripts, start it once from a terminal:

    python -m vease_scripting start   # then: status, stop

VeaseScripting() then attaches to it, and leaves it open on close(); so does
VeaseScripting(url="http://127.0.0.1:3000") for any running Vease.

Entry points (help() on each gives its parameters and what it returns):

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
from .launcher import DEFAULT_START_TIMEOUT, VeaseProcess
from .resources.data import DataResource
from .resources.export import ExportResource
from .resources.filter import FilterResource
from .resources.horizon_stack import HorizonStackResource
from .resources.style import StyleResource
from .resources.view import ViewResource
from .resources.viewer import ViewerResource
from .session import running_session

__all__ = ["VeaseClient", "VeaseError", "VeaseProcess", "VeaseScripting"]


class VeaseScripting:
    """Entry point: vease.data, .style, .view, .filter, .viewer, .export and .horizon_stack.

    url: connect to a running Vease (e.g. "http://127.0.0.1:3000").
    Without url nor folder: attach to the Vease `python -m vease_scripting start` started,
    if it still runs (attach=False to never do so).
    Otherwise start the Vease executable found in folder, or on PATH without folder; its
    output goes to log_path (a new temporary file by default), and close() closes it.
    """

    def __init__(
        self,
        url: str | None = None,
        *,
        folder: str | os.PathLike[str] | None = None,
        attach: bool = True,
        log_path: str | os.PathLike[str] | None = None,
        start_timeout: float = DEFAULT_START_TIMEOUT,
        ready_timeout: float = DEFAULT_READY_TIMEOUT,
        request_timeout: float | None = DEFAULT_REQUEST_TIMEOUT,
    ):
        if url is not None and folder is not None:
            raise ValueError(
                "Give either url (a running Vease) or folder (to start one)"
            )
        if url is not None and not url.startswith(("http://", "https://")):
            raise ValueError(
                f"url must start with http:// or https://, got {url!r}; "
                "to start Vease from a folder, pass folder= instead"
            )
        self.process: VeaseProcess | None = None
        if url is None and folder is None and attach:
            session = running_session()
            if session is not None:
                url = session.url
        if url is None:
            self.process = VeaseProcess(folder, log_path, start_timeout)
            url = self.process.url
        self.client = VeaseClient(url, request_timeout)
        try:
            self.client.wait_until_ready(
                ready_timeout, self.process.is_alive if self.process else None
            )
        except BaseException:
            self.close()
            raise
        self.data = DataResource(self.client)
        self.style = StyleResource(self.client)
        self.view = ViewResource(self.client)
        self.filter = FilterResource(self.client)
        self.viewer = ViewerResource(self.client)
        self.export = ExportResource(self.client)
        self.horizon_stack = HorizonStackResource(self.client)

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
