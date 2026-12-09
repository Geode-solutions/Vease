"""vease.viewers: manage the viewers; vease.in_viewer(id): script one of them."""

from __future__ import annotations

from collections.abc import Sequence
from typing import Any

from ..client import VeaseClient
from . import Resource
from .data import DataResource
from .export import ExportResource
from .filter import FilterResource
from .style import StyleResource
from .view import ViewResource
from .viewer import ViewerResource


class ViewersResource(Resource):
    """Open, close and link the viewers (at most 4), which all show the same data.

    Each call returns {"viewers": [{"id", "name"}, ...], "links": [[ids], ...],
    "maxViewers"}; create also gives the "id" of the new viewer.
    """

    def __init__(self, client: VeaseClient):
        super().__init__(client, "/viewers")

    def list(self) -> dict[str, Any]:
        """The open viewers ("viewer_1", ...), the groups of synced ones and the maximum."""
        return self.client.get(self.route("list"))

    def create(
        self, source_id: str | None = None, synced: bool = False
    ) -> dict[str, Any]:
        """Open a viewer; returns it as "id".

        source_id: viewer whose camera, z scaling, styles and filters it starts with
        (default: the first open one). synced=True links it to that viewer's camera.
        """
        return self._post("create", source_id=source_id, synced=synced or None)

    def close(self, viewer_id: str) -> dict[str, Any]:
        """Close a viewer; the last one cannot be closed."""
        return self._post("close", viewer_id=viewer_id)

    def count(self, count: int) -> dict[str, Any]:
        """Open or close viewers (last ones first) until there are count, from 1 to 4."""
        return self._post("count", count=count)

    def sync(
        self, synced: bool = True, viewer_ids: Sequence[str] | None = None
    ) -> dict[str, Any]:
        """Link the cameras of two viewers (synced=True) or unlink them (False).

        viewer_ids: [a, b]; the camera of a is copied to b, then they follow each other.
        Without it, all the viewers: the first one's camera is copied to the others.
        """
        ids = list(viewer_ids) if viewer_ids is not None else None
        return self._post("sync", synced=synced, viewer_ids=ids)


SCOPED_PREFIXES = ("/view/", "/style/", "/filter/", "/viewer/")
SCOPED_ROUTES = ("/data/details", "/export/screenshot")


def _is_scoped(path: str) -> bool:
    path = "/" + path.lstrip("/")
    return path.startswith(SCOPED_PREFIXES) or path in SCOPED_ROUTES


class ViewerClient:
    """A VeaseClient whose requests to per-viewer routes target one viewer.

    The other routes (colormaps, data load...) are sent unchanged: they take no viewerId.
    """

    def __init__(self, client: VeaseClient, viewer_id: str):
        self.client = client
        self.viewer_id = viewer_id

    def get(self, path: str, params: dict[str, Any] | None = None) -> Any:
        """GET path, with this viewer's id in the query of a per-viewer route."""
        if _is_scoped(path):
            params = {**(params or {}), "viewerId": self.viewer_id}
        return self.client.get(path, params=params)

    def post(
        self,
        path: str,
        json: dict[str, Any] | None = None,
        files: dict[str, Any] | None = None,
    ) -> Any:
        """POST to path, with this viewer's id in the body of a per-viewer route."""
        if _is_scoped(path):
            json = {**(json or {}), "viewerId": self.viewer_id}
        return self.client.post(path, json=json, files=files)


class ViewerScope:
    """What one viewer can be scripted with: its camera, styles and filters.

    Data load, create, rename, delete and export.project are not per viewer: use vease.data
    and vease.export.
    """

    def __init__(self, client: VeaseClient, viewer_id: str):
        self.viewer_id = viewer_id
        scoped = ViewerClient(client, viewer_id)
        self.style = StyleResource(scoped)  # type: ignore[arg-type]
        self.view = ViewResource(scoped)  # type: ignore[arg-type]
        self.filter = FilterResource(scoped)  # type: ignore[arg-type]
        self.viewer = ViewerResource(scoped)  # type: ignore[arg-type]
        self._data = DataResource(scoped)  # type: ignore[arg-type]
        self._export = ExportResource(scoped)  # type: ignore[arg-type]

    def details(self, id: str) -> dict[str, Any]:
        """vease.data.details(id) for this viewer: the style it shows the data with."""
        return self._data.details(id)

    def screenshot(self, file_path: str, include_background: bool | None = None) -> str:
        """vease.export.screenshot(...) of this viewer."""
        return self._export.screenshot(file_path, include_background)
