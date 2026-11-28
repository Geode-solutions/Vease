"""vease.data: load, list, inspect, create, rename and delete data."""

from __future__ import annotations

import mimetypes
import os
from collections.abc import Sequence
from typing import Any, Literal

from ..client import VeaseClient
from . import Resource, id_list

Point = Sequence[float]


class DataResource(Resource):
    """Data loaded in Vease, each known by its id."""

    def __init__(self, client: VeaseClient):
        super().__init__(client, "/data")

    def list(self) -> list[dict[str, Any]]:
        """Loaded data: id, name, Geode object type, viewer type and visibility of each."""
        return self.client.get(self.route("list"))["data"]

    def details(self, id: str) -> dict[str, Any]:
        """Targets, model components, attributes and current style of one data.

        Read it before styling: it lists the targets, locations and attribute names that
        the style methods accept for this data. A model also lists its components: mesh
        components (Corner, Line, Surface, Block) each with its own "style" (visibility,
        coloring, color), then collection components each with the geode ids of the
        components they hold as "items".
        """
        return self.client.get(self.route("details"), params={"id": id})

    def load(self, filename: str) -> dict[str, Any]:
        """Load a file and return the loaded data: one file may hold several objects.

        Returns {"data": [{"id", "name", "geode_object_type", "viewer_object_type"}, ...]},
        one entry per object of the file, each ready to style; viewer_object_type ("mesh",
        "model" or "image") tells which vease.style tree applies.
        A .vease file imports the whole project instead and returns {"project": filename},
        without id: read the imported data with list().
        """
        mime_type, _ = mimetypes.guess_type(filename)
        with open(filename, "rb") as file:
            files = {
                "file": (
                    os.path.basename(filename),
                    file,
                    mime_type or "application/octet-stream",
                )
            }
            return self.client.post(self.route("load"), files=files)

    def create(
        self,
        kind: Literal["point", "curve", "surface"],
        name: str,
        points: Sequence[Point],
        closed: bool | None = None,
    ) -> dict[str, Any]:
        """Create a point set, a curve or a surface from [x, y, z] coordinates.

        closed joins the last point of a curve to its first. Returns {"id", "name"}.
        """
        return self._post(
            "create",
            name=name,
            kind=kind,
            points=[list(point) for point in points],
            closed=closed,
        )

    def rename(self, id: str, name: str) -> dict[str, Any]:
        """Rename a data; returns {"id", "name"}."""
        return self._post("rename", id=id, name=name)

    def delete(self, ids: str | Sequence[str]) -> dict[str, Any]:
        """Delete one or several data; returns {"ids"}, with "failed" for those not deleted."""
        return self._post("delete", ids=id_list(ids))
