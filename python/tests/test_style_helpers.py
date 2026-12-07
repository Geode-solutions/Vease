from __future__ import annotations

import ast
from pathlib import Path

import pytest
from helpers import IMAGE, MESH, MODEL, OTHER_MESH, DetailsClient, style_with

import vease
from vease.client import VeaseError
from vease.resources.style import distinct_hex_colors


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
    package = Path(vease.__file__).parent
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
