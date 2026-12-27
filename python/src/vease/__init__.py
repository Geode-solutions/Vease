"""Drive the Vease app from Python.

    from vease import Vease

    with Vease.launch() as vease:  # starts Vease, closes it at the end of the block
        loaded = vease.data.load("model.og_brep")["data"]
        model_id = loaded[0]["id"]
        vease.style.model.surfaces.coloring(model_id, "random")
        vease.view.orient("zplus")
        vease.export.screenshot("model.png")

Vease.launch() runs the Vease found in folder=, installed by `python -m vease install`, or
on PATH; launch(install=True) installs the Vease release this package drives first, if needed.
Vease starts only once logged in: launch(email=..., password=...) logs it in, as do
$VEASE_EMAIL and $VEASE_PASSWORD, or a login done once in the app.

This package X.Y.Z drives Vease X.Y.Z only: launch() and connect() raise
VersionMismatchError for another Vease (check_version=False skips that), and log a warning
when a newer release is out. Update with `pip install -U vease`, then
`python -m vease install` (or launch(install=True)).

To keep one Vease open across scripts, start it once from a terminal:

    python -m vease start   # then: status, stop

Vease.connect() then connects to it, and leaves it open on close(); so does
Vease.connect("http://127.0.0.1:3000") for any running Vease.

A cloud Vease needs its token too, which its Infos page shows with its URL:

    Vease.connect("https://<host>/server", token="...")

or Vease.connect() with $VEASE_URL and $VEASE_TOKEN set.

To leave several Vease open, one per dataset, launch them with keep_open=True:

    for path in datasets:
        with Vease.launch(keep_open=True) as vease:  # closed only if the block raises
            vease.data.load(path)

Entry points (help() on each gives its parameters and what it returns):

    Vease.launch, Vease.connect, install(version=None), __version__

    vease.data           list, details, load, create, rename, delete
                         details(id) tells what a data can be styled with: start there
    vease.style          .image / .mesh / .model trees, one route per property, and colormaps()
                         attribute(ids, name)        color by an attribute, wherever it is stored
                         distinct_colors(ids)        tell data apart
                         color_collections(model_id, collection_ids, color="random")
    vease.view           reset, focus, orient, look_at (a point from a direction),
                         camera (azimuth, elevation, zoom...), save, restore, scene;
                         each returns once the view is final
    vease.filter         shrink, explode, slice, clip, threshold
    vease.viewer         state: camera, saved positions, z scaling
    vease.export         screenshot, project
    vease.horizon_stack  create, info
    vease.viewers        list, create, close, count, sync: up to 4 viewers of the same data
    vease.in_viewer(id)  .style, .view, .filter, .viewer, details, screenshot of one viewer

Every call raises VeaseError (status_code, message) when Vease refuses it.
"""

from __future__ import annotations

import logging
import os
from types import TracebackType
from typing import Self

from .client import (
    DEFAULT_READY_TIMEOUT,
    DEFAULT_REQUEST_TIMEOUT,
    TOKEN_ENV,
    URL_ENV,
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
from .resources.viewers import ViewerScope, ViewersResource
from .session import running_session
from .version import (
    VersionMismatchError,
    check_version,
    is_development,
    matching_vease_version,
    package_version,
    warn_if_outdated,
)

logger = logging.getLogger(__name__)

__version__ = package_version()

__all__ = [
    "Installation",
    "Vease",
    "VeaseClient",
    "VeaseError",
    "VeaseProcess",
    "VersionMismatchError",
    "__version__",
    "install",
]


class Vease:
    """Entry point: vease.data, .style, .view, .filter, .viewer, .export, .horizon_stack and .viewers.

    Get one with Vease.connect() (a running Vease) or Vease.launch() (start one).
    """

    def __init__(
        self,
        client: VeaseClient,
        process: VeaseProcess | None = None,
        *,
        keep_open: bool = False,
    ):
        """Wrap a ready client; process is the Vease to close on close(), if owned.

        keep_open=True: close() leaves process open, a with block that raises closes it.
        It has no effect without process.
        """
        self.client = client
        self.process = process
        self._keep_open = keep_open
        self._reported_open = False
        self.data = DataResource(client)
        self.style = StyleResource(client)
        self.view = ViewResource(client)
        self.filter = FilterResource(client)
        self.viewer = ViewerResource(client)
        self.export = ExportResource(client)
        self.viewers = ViewersResource(client)
        self.horizon_stack = HorizonStackResource(client)

    def in_viewer(self, viewer_id: str) -> ViewerScope:
        """Script one viewer ("viewer_2"): .style, .view, .filter, .viewer, details, screenshot."""
        return ViewerScope(self.client, viewer_id)

    @classmethod
    def connect(
        cls,
        url: str | None = None,
        *,
        token: str | None = None,
        ready_timeout: float = DEFAULT_READY_TIMEOUT,
        request_timeout: float | None = DEFAULT_REQUEST_TIMEOUT,
        check_version: bool = True,
    ) -> Self:
        """Connect to a running Vease, which close() leaves open.

        url: e.g. "http://127.0.0.1:3000", or "https://<host>/server" for a cloud Vease;
        without it, $VEASE_URL, else the Vease `python -m vease start` started.
        token: the token of a cloud Vease; a desktop Vease needs none. Without it,
        $VEASE_TOKEN is sent to $VEASE_URL, never to a url given here.

        Raises ConnectionError when no url is given and none was started, VeaseError
        (status_code 401) when the token is missing or wrong, and VersionMismatchError
        when that Vease is not the release this package drives, unless
        check_version=False.
        """
        url_name = "url"
        env_url = os.environ.get(URL_ENV, "").strip()
        if url is None and env_url:
            url, url_name = env_url, f"${URL_ENV}"
            if token is None:
                token = os.environ.get(TOKEN_ENV)
        if url is None:
            session = running_session()
            if session is None:
                raise ConnectionError(
                    "No running Vease was started with `python -m vease start`: "
                    f"start one so, pass its url, set ${URL_ENV}, or use Vease.launch()"
                )
            url = session.url
        if not url.startswith(("http://", "https://")):
            raise ValueError(
                f"{url_name} must start with http:// or https://, got {url!r}; "
                "to start Vease from a folder, use Vease.launch(folder)"
            )
        client = VeaseClient(url, request_timeout, token)
        try:
            client.wait_until_ready(ready_timeout)
            _check(client, check_version)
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
        check_version: bool = True,
        email: str | None = None,
        password: str | None = None,
        keep_open: bool = False,
    ) -> Self:
        """Start Vease, and close it on close() or at the end of a with block.

        keep_open=True leaves it open instead, and logs its URL, pid and log path at that
        point: Vease.connect(url) connects to it again, and the user closes it from its
        window. An exception in the with block still closes it, sys.exit() and Ctrl+C
        included; without a with block, a script that fails leaves it open.

        Runs the Vease executable in folder; without folder, the installed Vease this
        package drives, else the one on PATH, else the newest installed one.
        install=True first installs the Vease release this package drives, unless it is
        already (a download of several hundred MB), and removes the other installed
        versions. Raises VersionMismatchError when the started Vease is not that release,
        unless check_version=False. Its output goes to log_path, a new temporary file by
        default.

        Vease starts only once logged in to a Vease account with a verified email: with
        email and password, it logs in with them and remembers them, as a login in the
        app does; without, it logs in with $VEASE_EMAIL and $VEASE_PASSWORD if both are
        set, else with the account last logged in on this machine. Raises TimeoutError
        when it is not ready after ready_timeout seconds, most likely for lack of a login.
        """
        if install and folder is None:
            _install_matching()
        process = VeaseProcess(folder, log_path, start_timeout, email, password)
        client = VeaseClient(process.url, request_timeout)
        try:
            _wait_until_ready(client, process, ready_timeout)
            _check(client, check_version)
            return cls(client, process, keep_open=keep_open)
        except BaseException:
            client.close()
            process.stop()
            raise

    @property
    def url(self) -> str:
        """Root URL of the Vease this object talks to."""
        return self.client.app_url

    @property
    def mcp_url(self) -> str:
        """MCP endpoint of this Vease, for agents that drive it through tools."""
        return self.client.mcp_url

    def close(self) -> None:
        """Close the connection, and Vease itself if this object started it.

        A Vease launched with keep_open=True stays open.
        """
        self.client.close()
        if self.process is None:
            return
        if not self._keep_open:
            self.process.stop()
        elif not self._reported_open and self.process.is_alive():
            self._reported_open = True
            # A warning shows even when the script sets up no logging
            logger.warning(
                "Vease left open at %s (pid %s), logging to %s",
                self.url,
                self.process.pid,
                self.process.log_path,
            )

    def __enter__(self) -> Self:
        return self

    def __exit__(
        self,
        exc_type: type[BaseException] | None,
        exc: BaseException | None,
        traceback: TracebackType | None,
    ) -> None:
        if exc_type is not None:
            # A failed block always stops Vease
            self._keep_open = False
        self.close()


def _install_matching() -> None:
    if not is_development(matching_vease_version()):
        install_vease()
        return
    # A package installed from a checkout matches no release: any installed Vease will do
    try:
        find_vease()
    except FileNotFoundError:
        install_vease()


def _wait_until_ready(
    client: VeaseClient, process: VeaseProcess, timeout: float
) -> None:
    try:
        client.wait_until_ready(timeout, process.is_alive)
    except TimeoutError as error:
        # Vease serves its page at once, but starts its servers only once logged in
        raise TimeoutError(
            f"{error}: it starts only once logged in. Pass email= and password= to "
            "Vease.launch(), set $VEASE_EMAIL and $VEASE_PASSWORD, or log in once in "
            f"the app; see {process.log_path}"
        ) from error


def _check(client: VeaseClient, check: bool) -> None:
    if check:
        check_version(client)
    warn_if_outdated()
