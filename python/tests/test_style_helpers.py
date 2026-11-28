from __future__ import annotations

import ast
from pathlib import Path
from typing import Any

import pytest

import vease_scripting
from vease_scripting.client import VeaseError
from vease_scripting.resources.style import StyleResource, distinct_hex_colors

MESH = "mesh000000000000000000000000000a"
OTHER_MESH = "mesh000000000000000000000000000b"
MODEL = "model00000000000000000000000000a"
IMAGE = "image00000000000000000000000000a"


def attribute(target: str, location: str, name: str) -> dict[str, Any]:
    return {"target": target, "location": location, "name": name, "nb_items": 1}


DETAILS: dict[str, dict[str, Any]] = {
    MESH: {
        "id": MESH,
        "viewer_object_type": "mesh",
        "targets": ["points", "edges", "polygons"],
        "attributes": [
            attribute("points", "vertex", "depth"),
            attribute("polygons", "vertex", "depth"),
            attribute("polygons", "polygon", "depth"),
        ],
    },
    OTHER_MESH: {
        "id": OTHER_MESH,
        "viewer_object_type": "mesh",
        "targets": ["points", "edges", "polygons"],
        "attributes": [attribute("polygons", "polygon", "depth")],
    },
    MODEL: {
        "id": MODEL,
        "viewer_object_type": "model",
        "targets": ["points", "edges", "lines", "surfaces"],
        "components": [
            {"geode_id": "l1", "name": "Line 1", "type": "Line"},
            {"geode_id": "s1", "name": "Top", "type": "Surface"},
            {"geode_id": "s2", "name": "Fault", "type": "Surface"},
            {
                "geode_id": "f1",
                "name": "Faults",
                "type": "SurfaceCollection",
                "items": ["s2"],
            },
            {
                "geode_id": "b1",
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
        "viewer_object_type": "image",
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


def test_attribute_picks_the_best_location_of_each_data_and_groups_them():
    client = DetailsClient()

    result = style_with(client).attribute(
        [MESH, OTHER_MESH, MODEL], "depth", colormap="batlow"
    )

    assert client.posts == [
        (
            "/style/mesh/polygons/polygon/attribute",
            {"ids": [MESH, OTHER_MESH], "name": "depth", "colormap": "batlow"},
        ),
        (
            "/style/model/surfaces/vertex/attribute",
            {"ids": [MODEL], "name": "depth", "colormap": "batlow"},
        ),
    ]
    assert result == {"ids": [MESH, OTHER_MESH, MODEL]}


def test_attribute_checks_every_data_before_styling_any():
    client = DetailsClient()

    with pytest.raises(ValueError, match=r"has no attribute 'depth'; it has: none"):
        style_with(client).attribute([MESH, IMAGE], "depth")
    with pytest.raises(
        ValueError, match=r"points/vertex: depth; polygons/vertex: depth"
    ):
        style_with(client).attribute(MESH, "porosity")
    assert client.posts == []


def test_distinct_colors_gives_each_mesh_a_color_and_each_model_random_components():
    client = DetailsClient()

    result = style_with(client).distinct_colors([MESH, MODEL, OTHER_MESH])

    mesh_color, other_color = result["colors"][MESH], result["colors"][OTHER_MESH]
    assert mesh_color != other_color
    assert client.posts == [
        ("/style/mesh/color", {"ids": [MESH], "color": mesh_color}),
        ("/style/mesh/color", {"ids": [OTHER_MESH], "color": other_color}),
        ("/style/model/lines/coloring", {"ids": [MODEL], "coloring": "random"}),
        ("/style/model/surfaces/coloring", {"ids": [MODEL], "coloring": "random"}),
    ]
    assert result["ids"] == [MESH, OTHER_MESH, MODEL]


def test_distinct_colors_rejects_images_before_styling():
    client = DetailsClient()

    with pytest.raises(ValueError, match="Images show their own colors"):
        style_with(client).distinct_colors([MESH, IMAGE])
    assert client.posts == []


def test_color_collections_with_one_color_splits_each_collection_by_component_type():
    client = DetailsClient()

    applied = style_with(client).color_collections(MODEL, ["b1", "f1"], color="#ff8800")

    assert applied == {"b1": "#ff8800", "f1": "#ff8800"}
    assert client.posts == [
        (
            "/style/model/surfaces/color",
            {"ids": [MODEL], "componentIds": ["s1"], "color": "#ff8800"},
        ),
        (
            "/style/model/lines/color",
            {"ids": [MODEL], "componentIds": ["l1"], "color": "#ff8800"},
        ),
        (
            "/style/model/surfaces/color",
            {"ids": [MODEL], "componentIds": ["s2"], "color": "#ff8800"},
        ),
    ]


def test_color_collections_at_random_gives_each_collection_its_own_color():
    applied = style_with(DetailsClient()).color_collections(MODEL, ["f1", "b1"])

    assert list(applied) == ["f1", "b1"]
    assert applied["f1"] != applied["b1"]


def test_color_collections_errors():
    client = DetailsClient()

    with pytest.raises(
        ValueError,
        match=r"Unknown collections nope; .*Faults \(SurfaceCollection\): f1",
    ):
        style_with(client).color_collections(MODEL, ["f1", "nope"])
    with pytest.raises(ValueError, match="not a model"):
        style_with(client).color_collections(MESH, ["f1"])
    assert client.posts == []
    with pytest.raises(VeaseError, match="Could not color f1"):
        style_with(
            DetailsClient(failed=[{"id": MODEL, "error": "boom"}])
        ).color_collections(MODEL, "f1")


def test_distinct_hex_colors_match_the_mcp_ones():
    # Same values as distinctHexColors(6, 0) in server/mcp/utils/distinct_colors.ts
    assert distinct_hex_colors(6, 0) == [
        "#d74242",
        "#426dd7",
        "#99d742",
        "#d742c4",
        "#42d7be",
        "#d79242",
    ]


def test_every_public_module_class_and_function_has_a_docstring():
    """help() and the source are how a reader, human or LLM, learns this API."""
    package = Path(vease_scripting.__file__).parent
    missing = []
    for path in sorted(package.rglob("*.py")):
        tree = ast.parse(path.read_text())
        if ast.get_docstring(tree) is None:
            missing.append(f"{path.name}: module")
        for node in ast.walk(tree):
            if (
                isinstance(node, (ast.ClassDef, ast.FunctionDef))
                and not node.name.startswith("_")
                and ast.get_docstring(node) is None
            ):
                missing.append(f"{path.name}:{node.lineno} {node.name}")
    assert missing == []
