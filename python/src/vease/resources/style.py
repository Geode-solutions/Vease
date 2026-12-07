"""Style routes, mirroring the dataStyle store: style.<image|mesh|model>.<target>[.<location>].<property>.

Every setter styles all the given ids, then returns {"ids": [...]}, with "failed" listing the
ids it could not style and why. data.details(id) lists the targets and attributes of a data.

    vease.style.image.opacity(ids, 0.5)
    vease.style.mesh.polygons.color(ids, "#ff8800")
    vease.style.mesh.polygons.vertex.attribute(ids, "depth", colormap="batlow")
    vease.style.model.surfaces.visibility(model_id, False, component_ids=[surface_id])

In a model, the blocks are drawn over the surfaces that bound them: hide them
(vease.style.model.blocks.visibility(model_id, False)) to see what is set on those surfaces.

Helpers that read data.details(id) to pick the routes themselves:

    vease.style.attribute(ids, "depth", colormap="batlow")
    vease.style.distinct_colors(ids)
    vease.style.color_collections(model_id, collection_ids, color="random")
"""

from __future__ import annotations

import colorsys
import math
import random
from collections.abc import Sequence
from typing import Any, Literal

from ..client import VeaseClient, VeaseError
from . import Resource, id_list

# Same search order as server/mcp/utils/style_plan_attribute.ts: keep both in sync.
# The highest-dimension target first, then an element attribute before a vertex one
TARGET_PRIORITY = [
    "polyhedra",
    "cells",
    "polygons",
    "edges",
    "points",
    "blocks",
    "surfaces",
    "lines",
    "corners",
]
LOCATION_PRIORITY = ["edge", "cell", "polygon", "polyhedron", "vertex"]
MODEL_COMPONENT_TARGETS = {
    "Corner": "corners",
    "Line": "lines",
    "Surface": "surfaces",
    "Block": "blocks",
}

# Same colors as server/mcp/utils/distinct_colors.ts: stepping the hue by the golden ratio
# keeps any number of consecutive colors far apart
GOLDEN_RATIO_CONJUGATE = 0.618034
SATURATION = 0.65
LIGHTNESS = 0.55


def distinct_hex_colors(count: int, start_hue: float | None = None) -> list[str]:
    """count "#rrggbb" colors, each far from the previous ones; random first hue by default."""
    hue = random.random() if start_hue is None else start_hue
    colors = []
    for index in range(count):
        red, green, blue = colorsys.hls_to_rgb(
            (hue + index * GOLDEN_RATIO_CONJUGATE) % 1, LIGHTNESS, SATURATION
        )
        # Rounds half up, as JavaScript does, so both sides give the same colors
        colors.append(
            "#"
            + "".join(
                f"{math.floor(channel * 255 + 0.5):02x}"
                for channel in (red, green, blue)
            )
        )
    return colors


class _StyleNode(Resource):
    # Model components (corners, lines, surfaces, blocks) can be restricted to some of their
    # components; the other targets style whole data
    has_components = False

    def _set(
        self,
        prop: str,
        ids: str | Sequence[str],
        component_ids: Sequence[str] | None,
        **params: Any,
    ) -> dict[str, Any]:
        if component_ids is not None and not self.has_components:
            raise TypeError(f"{self.base_path} does not take component_ids")
        return self._post(prop, ids=id_list(ids), component_ids=component_ids, **params)


class _Visibility(_StyleNode):
    def visibility(
        self,
        ids: str | Sequence[str],
        visibility: bool,
        component_ids: Sequence[str] | None = None,
    ) -> dict[str, Any]:
        """Show (True) or hide (False)."""
        return self._set("visibility", ids, component_ids, visibility=visibility)


class _Color(_StyleNode):
    def color(
        self,
        ids: str | Sequence[str],
        color: str,
        component_ids: Sequence[str] | None = None,
    ) -> dict[str, Any]:
        """Constant color, as a "#rrggbb" hex string."""
        return self._set("color", ids, component_ids, color=color)


class _Opacity(_StyleNode):
    def opacity(self, ids: str | Sequence[str], opacity: float) -> dict[str, Any]:
        """Opacity, from 0 (transparent) to 1 (opaque)."""
        return self._set("opacity", ids, None, opacity=opacity)


class _Size(_StyleNode):
    def size(self, ids: str | Sequence[str], size: float) -> dict[str, Any]:
        """Point size, in pixels."""
        return self._set("size", ids, None, size=size)


class _Width(_StyleNode):
    def width(self, ids: str | Sequence[str], width: float) -> dict[str, Any]:
        """Edge width, in pixels."""
        return self._set("width", ids, None, width=width)


class _MeshColoring(_StyleNode):
    def coloring(
        self, ids: str | Sequence[str], coloring: Literal["constant", "textures"]
    ) -> dict[str, Any]:
        """One constant color, or the textures the data carries."""
        return self._set("coloring", ids, None, coloring=coloring)


class _ComponentsColoring(_StyleNode):
    def coloring(
        self,
        ids: str | Sequence[str],
        coloring: Literal["constant", "random"],
        component_ids: Sequence[str] | None = None,
    ) -> dict[str, Any]:
        """coloring="random" gives each component its own color."""
        return self._set("coloring", ids, component_ids, coloring=coloring)


class AttributeStyle(_StyleNode):
    """Coloring by the attributes stored at one location (vertex, edge, cell, ...) of a target.

    Reached as <target>.<location>, e.g. vease.style.mesh.polygons.vertex; data.details(id)
    lists the attributes of each target and location. vease.style.attribute finds them itself.
    """

    def attribute(
        self,
        ids: str | Sequence[str],
        name: str,
        item: int | None = None,
        colormap: str | None = None,
        minimum: float | None = None,
        maximum: float | None = None,
        time_step: float | None = None,
        no_data_color: str | None = None,
        component_ids: Sequence[str] | None = None,
    ) -> dict[str, Any]:
        """Color by an attribute through a colormap (see StyleResource.colormaps).

        item picks the component of a vector attribute (default 0). Each data uses its own
        attribute range unless both minimum and maximum are given. time_step is one of the
        attribute's time_steps. no_data_color ("#rrggbb") colors the values out of range.
        """
        return self._set(
            "attribute",
            ids,
            component_ids,
            name=name,
            item=item,
            colormap=colormap,
            minimum=minimum,
            maximum=maximum,
            time_step=time_step,
            no_data_color=no_data_color,
        )


class _ComponentsAttributeStyle(AttributeStyle):
    has_components = True


def _attribute(node: _StyleNode, location: str) -> AttributeStyle:
    kind = _ComponentsAttributeStyle if node.has_components else AttributeStyle
    return kind(node.client, node.route(location))


class MeshPointsStyle(_Visibility, _Color, _Size):
    """vease.style.mesh.points: visibility, color, size; attributes with .vertex."""

    def __init__(self, client: VeaseClient, base_path: str):
        super().__init__(client, base_path)
        self.vertex = _attribute(self, "vertex")


class MeshEdgesStyle(_Visibility, _Color, _Width):
    """vease.style.mesh.edges: visibility, color, width; attributes with .vertex or .edge."""

    def __init__(self, client: VeaseClient, base_path: str):
        super().__init__(client, base_path)
        self.vertex = _attribute(self, "vertex")
        self.edge = _attribute(self, "edge")


class MeshCellsStyle(_Visibility, _Color, _MeshColoring):
    """vease.style.mesh.cells (grids): visibility, color, coloring; attributes with .vertex or .cell."""

    def __init__(self, client: VeaseClient, base_path: str):
        super().__init__(client, base_path)
        self.vertex = _attribute(self, "vertex")
        self.cell = _attribute(self, "cell")


class MeshPolygonsStyle(_Visibility, _Color, _MeshColoring):
    """vease.style.mesh.polygons: visibility, color, coloring; attributes with .vertex or .polygon."""

    def __init__(self, client: VeaseClient, base_path: str):
        super().__init__(client, base_path)
        self.vertex = _attribute(self, "vertex")
        self.polygon = _attribute(self, "polygon")


class MeshPolyhedraStyle(_Visibility, _Color):
    """vease.style.mesh.polyhedra: visibility, color; attributes with .vertex or .polyhedron."""

    def __init__(self, client: VeaseClient, base_path: str):
        super().__init__(client, base_path)
        self.vertex = _attribute(self, "vertex")
        self.polyhedron = _attribute(self, "polyhedron")


class ImageStyle(_Visibility, _Opacity):
    """vease.style.image: an image shows its own colors, so only visibility and opacity."""


class MeshStyle(_Visibility, _Color):
    """vease.style.mesh: whole-mesh visibility and color, and one node per mesh element.

    .points, .edges, .cells, .polygons, .polyhedra: only those the mesh has (data.details).
    """

    def __init__(self, client: VeaseClient, base_path: str):
        super().__init__(client, base_path)
        self.points = MeshPointsStyle(client, self.route("points"))
        self.edges = MeshEdgesStyle(client, self.route("edges"))
        self.cells = MeshCellsStyle(client, self.route("cells"))
        self.polygons = MeshPolygonsStyle(client, self.route("polygons"))
        self.polyhedra = MeshPolyhedraStyle(client, self.route("polyhedra"))


class ModelComponentsStyle(_Visibility, _Color, _ComponentsColoring):
    """vease.style.model.corners (and base of lines, surfaces, blocks).

    visibility, color, coloring; attributes with .vertex. component_ids (geode ids from
    data.details) restricts the change to some components, else all of that type change.
    """

    has_components = True

    def __init__(self, client: VeaseClient, base_path: str):
        super().__init__(client, base_path)
        self.vertex = _attribute(self, "vertex")


class ModelLinesStyle(ModelComponentsStyle):
    """vease.style.model.lines: as corners, plus attributes with .edge."""

    def __init__(self, client: VeaseClient, base_path: str):
        super().__init__(client, base_path)
        self.edge = _attribute(self, "edge")


class ModelSurfacesStyle(ModelComponentsStyle):
    """vease.style.model.surfaces: as corners, plus attributes with .polygon."""

    def __init__(self, client: VeaseClient, base_path: str):
        super().__init__(client, base_path)
        self.polygon = _attribute(self, "polygon")


class ModelBlocksStyle(ModelComponentsStyle):
    """vease.style.model.blocks: as corners, plus attributes with .polyhedron."""

    def __init__(self, client: VeaseClient, base_path: str):
        super().__init__(client, base_path)
        self.polyhedron = _attribute(self, "polyhedron")


class ModelEdgesStyle(_Visibility):
    """vease.style.model.edges: visibility of the mesh edges drawn over the whole model."""


class ModelPointsStyle(_Visibility, _Size):
    """vease.style.model.points: visibility and size of the mesh points of the whole model."""


class ModelStyle(_Visibility):
    """vease.style.model: whole-model visibility, and one node per component type.

    .corners, .lines, .surfaces, .blocks (component styles and attributes), .edges, .points.
    """

    def __init__(self, client: VeaseClient, base_path: str):
        super().__init__(client, base_path)
        self.corners = ModelComponentsStyle(client, self.route("corners"))
        self.lines = ModelLinesStyle(client, self.route("lines"))
        self.surfaces = ModelSurfacesStyle(client, self.route("surfaces"))
        self.blocks = ModelBlocksStyle(client, self.route("blocks"))
        self.edges = ModelEdgesStyle(client, self.route("edges"))
        self.points = ModelPointsStyle(client, self.route("points"))


def _rank(order: list[str], value: str) -> int:
    return order.index(value) if value in order else len(order)


def _available_attributes(details: dict[str, Any]) -> str:
    groups: dict[str, list[str]] = {}
    for attribute in details.get("attributes", []):
        key = f"{attribute['target']}/{attribute['location']}"
        groups.setdefault(key, []).append(attribute["name"])
    return (
        "; ".join(f"{key}: {', '.join(names)}" for key, names in groups.items())
        or "none"
    )


def _merge(results: list[dict[str, Any]]) -> dict[str, Any]:
    """One {"ids", "failed"} out of several route results, each id listed once."""
    ids = list(
        dict.fromkeys(
            data_id for result in results for data_id in result.get("ids", [])
        )
    )
    failed = [failure for result in results for failure in result.get("failed", [])]
    return {"ids": ids, "failed": failed} if failed else {"ids": ids}


class StyleResource(Resource):
    """vease.style: how loaded data look.

    Routes: .image, .mesh, .model trees (see their classes), and colormaps().
    Helpers that read data.details to pick the routes: attribute(), distinct_colors(),
    color_collections().
    """

    def __init__(self, client: VeaseClient):
        super().__init__(client, "/style")
        self.image = ImageStyle(client, self.route("image"))
        self.mesh = MeshStyle(client, self.route("mesh"))
        self.model = ModelStyle(client, self.route("model"))

    def colormaps(self) -> dict[str, list[str]]:
        """Colormap names attribute() accepts, by category."""
        return self.client.get("/colormaps")["categories"]

    def _details(self, data_id: str) -> dict[str, Any]:
        return self.client.get("/data/details", params={"id": data_id})

    def attribute(
        self,
        ids: str | Sequence[str],
        name: str,
        item: int | None = None,
        colormap: str | None = None,
        minimum: float | None = None,
        maximum: float | None = None,
        time_step: float | None = None,
        no_data_color: str | None = None,
    ) -> dict[str, Any]:
        """Color meshes and models by the attribute called name, wherever each one stores it.

        Reads data.details of every id first, and picks for each the target and location
        holding name: the highest-dimension target first (polyhedra ... points, blocks ...
        corners), an element attribute before a vertex one; a model colors all its components
        of that type (hide its blocks to see an attribute of its boundary surfaces). Raises
        ValueError, before styling anything, for an id without it.
        The other parameters are those of AttributeStyle.attribute.
        Returns {"ids": [...]}, plus "failed" for the ids Vease could not style.
        """
        groups: dict[tuple[str, str, str], list[str]] = {}
        for data_id in id_list(ids):
            details = self._details(data_id)
            kind = details.get("viewer_object_type")
            found = [a for a in details.get("attributes", []) if a["name"] == name]
            if kind not in ("mesh", "model") or not found:
                raise ValueError(
                    f"{data_id} has no attribute {name!r}; it has: {_available_attributes(details)}"
                )
            best = min(
                found,
                key=lambda a: (
                    _rank(TARGET_PRIORITY, a["target"]),
                    _rank(LOCATION_PRIORITY, a["location"]),
                ),
            )
            groups.setdefault((kind, best["target"], best["location"]), []).append(
                data_id
            )
        results = []
        for (kind, target, location), group in groups.items():
            node: AttributeStyle = getattr(
                getattr(getattr(self, kind), target), location
            )
            results.append(
                node.attribute(
                    group,
                    name,
                    item=item,
                    colormap=colormap,
                    minimum=minimum,
                    maximum=maximum,
                    time_step=time_step,
                    no_data_color=no_data_color,
                )
            )
        return _merge(results)

    def distinct_colors(self, ids: str | Sequence[str]) -> dict[str, Any]:
        """Tell data apart: each mesh gets its own color, each model random component colors.

        Seen from outside, a model shows its blocks, which hide the surfaces bounding them.

        Reads data.details of every id first; raises ValueError for an image, which shows its
        own colors. Returns {"ids": [...], "colors": {mesh_id: "#rrggbb"}}, plus "failed"
        for the ids Vease could not style.
        """
        all_details = [self._details(data_id) for data_id in id_list(ids)]
        images = [
            d["id"] for d in all_details if d.get("viewer_object_type") == "image"
        ]
        if images:
            raise ValueError(f"Images show their own colors: {', '.join(images)}")
        meshes = [d for d in all_details if d.get("viewer_object_type") == "mesh"]
        colors = dict(zip((d["id"] for d in meshes), distinct_hex_colors(len(meshes))))
        results = [self.mesh.color(mesh_id, color) for mesh_id, color in colors.items()]
        for details in all_details:
            if details.get("viewer_object_type") != "model":
                continue
            for target in details.get("targets", []):
                if target in MODEL_COMPONENT_TARGETS.values():
                    node: ModelComponentsStyle = getattr(self.model, target)
                    results.append(node.coloring(details["id"], "random"))
        return {**_merge(results), "colors": colors}

    def color_collections(
        self,
        model_id: str,
        collection_ids: str | Sequence[str],
        color: str = "random",
    ) -> dict[str, str]:
        """Color the components of some collections of a model, collection by collection.

        collection_ids are geode ids of collection components: the components of
        data.details(model_id)["components"] that list their "items". color is a
        "#rrggbb" hex for all of them, or "random" for a distinct color per collection.
        Collections are applied in the given order, so a component in several of them ends
        with the last one's color; components in none keep theirs. Blocks hide the surfaces
        bounding them: hide the blocks to see colored boundary surfaces. Raises ValueError for an
        unknown collection id, before styling anything, and VeaseError if Vease refuses one.
        Returns {collection_id: color}, e.g. to build a legend.
        """
        details = self._details(model_id)
        if details.get("viewer_object_type") != "model":
            raise ValueError(f"{model_id} is not a model: only models have collections")
        components = details.get("components", [])
        collections = {c["geode_id"]: c for c in components if "items" in c}
        wanted = id_list(collection_ids)
        unknown = [
            collection_id
            for collection_id in wanted
            if collection_id not in collections
        ]
        if unknown:
            known = ", ".join(
                f"{c['name']} ({c['type']}): {c['geode_id']}"
                for c in collections.values()
            )
            raise ValueError(
                f"Unknown collections {', '.join(unknown)}; {model_id} has: {known or 'none'}"
            )
        component_types = {c["geode_id"]: c["type"] for c in components}
        colors = (
            distinct_hex_colors(len(wanted))
            if color == "random"
            else [color] * len(wanted)
        )
        applied: dict[str, str] = {}
        for collection_id, collection_color in zip(wanted, colors):
            by_target: dict[str, list[str]] = {}
            for component_id in collections[collection_id]["items"]:
                target = MODEL_COMPONENT_TARGETS.get(
                    component_types.get(component_id, "")
                )
                if target is not None:
                    by_target.setdefault(target, []).append(component_id)
            for target, component_ids in by_target.items():
                node: ModelComponentsStyle = getattr(self.model, target)
                result = node.color(
                    model_id, collection_color, component_ids=component_ids
                )
                if result.get("failed"):
                    raise VeaseError(
                        None, f"Could not color {collection_id}: {result['failed']}"
                    )
            applied[collection_id] = collection_color
        return applied
