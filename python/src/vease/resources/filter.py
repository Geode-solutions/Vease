"""vease.filter: viewer filters (shrink, explode, slice, clip, threshold) on loaded data."""

from __future__ import annotations

from collections.abc import Sequence
from typing import Any, Literal, TypedDict

from ..client import VeaseClient
from . import Resource, id_list

Location = Literal["vertex", "edge", "cell", "polygon", "polyhedron", "point"]


class Slice(TypedDict):
    """One grid slice for filter.slice: axis 0, 1 or 2, and the index along it."""

    axis: Literal[0, 1, 2]
    index: int


class Plane(TypedDict):
    """One clipping plane for filter.clip: a point on it and its normal, world [x, y, z]."""

    origin: Sequence[float]
    normal: Sequence[float]


class FilterResource(Resource):
    """Viewer filters on one or several data; remove=True takes the filter off.

    Each returns {"ids": [...]} plus the settings it applied.
    """

    def __init__(self, client: VeaseClient):
        super().__init__(client, "/filter")

    def shrink(
        self,
        ids: str | Sequence[str],
        factor: float | None = None,
        remove: bool | None = None,
    ) -> dict[str, Any]:
        """Shrink every cell toward its center, by factor (0 to 1)."""
        return self._post("shrink", ids=id_list(ids), factor=factor, remove=remove)

    def explode(
        self,
        ids: str | Sequence[str],
        factor: float | None = None,
        remove: bool | None = None,
    ) -> dict[str, Any]:
        """Move the model components apart from the center, by factor."""
        return self._post("explode", ids=id_list(ids), factor=factor, remove=remove)

    def slice(
        self,
        ids: str | Sequence[str],
        slices: Sequence[Slice] | None = None,
        remove: bool | None = None,
    ) -> dict[str, Any]:
        """Show only grid slices: {"axis": 0|1|2, "index": i} each; returns maxIndices."""
        return self._post("slice", ids=id_list(ids), slices=slices, remove=remove)

    def clip(
        self,
        ids: str | Sequence[str],
        planes: Sequence[Plane] | None = None,
        remove: bool | None = None,
    ) -> dict[str, Any]:
        """Cut away what lies in front of planes: {"origin": [x, y, z], "normal": [x, y, z]}."""
        return self._post("clip", ids=id_list(ids), planes=planes, remove=remove)

    def threshold(
        self,
        ids: str | Sequence[str],
        attribute: str | None = None,
        location: Location | None = None,
        item: int | None = None,
        minimum: float | None = None,
        maximum: float | None = None,
        remove: bool | None = None,
    ) -> dict[str, Any]:
        """Keep the elements whose attribute value lies in [minimum, maximum].

        Bounds default to the attribute range over every id; returns the applied bounds.
        """
        return self._post(
            "threshold",
            ids=id_list(ids),
            attribute=attribute,
            location=location,
            item=item,
            minimum=minimum,
            maximum=maximum,
            remove=remove,
        )
