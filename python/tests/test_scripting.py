from __future__ import annotations

import os
from pathlib import Path

import pytest
from helpers import FakeClient, FakeResponse, client_answering

from vease import Vease
from vease.resources import body
from vease.resources.data import DataResource
from vease.resources.export import ExportResource
from vease.resources.filter import FilterResource
from vease.resources.horizon_stack import HorizonStackResource
from vease.resources.style import StyleResource
from vease.resources.view import ViewResource
from vease.resources.viewer import ViewerResource
from vease.resources.viewers import ViewersResource

DATA_ID = "0123456789abcdef0123456789abcdef"
OTHER_ID = "fedcba9876543210fedcba9876543210"


def test_body_camel_cases_keys_and_drops_unset_ones():
    assert body(component_ids=["s1"], time_step=None, no_data_color="#000000") == {
        "componentIds": ["s1"],
        "noDataColor": "#000000",
    }


def test_style_routes_mirror_the_data_style_store():
    client = FakeClient()
    style = StyleResource(client)

    style.mesh.polygons.color(DATA_ID, "#ff8800")
    style.mesh.points.size([DATA_ID, OTHER_ID], 4)
    style.mesh.edges.width(DATA_ID, 2)
    style.mesh.cells.coloring(DATA_ID, "textures")
    style.model.visibility(DATA_ID, False)
    style.model.surfaces.coloring(DATA_ID, "random", component_ids=["s1"])

    assert [call[1] for call in client.calls] == [
        "/style/mesh/polygons/color",
        "/style/mesh/points/size",
        "/style/mesh/edges/width",
        "/style/mesh/cells/coloring",
        "/style/model/visibility",
        "/style/model/surfaces/coloring",
    ]
    assert [call[2]["json"] for call in client.calls] == [
        {"ids": [DATA_ID], "color": "#ff8800"},
        {"ids": [DATA_ID, OTHER_ID], "size": 4},
        {"ids": [DATA_ID], "width": 2},
        {"ids": [DATA_ID], "coloring": "textures"},
        {"ids": [DATA_ID], "visibility": False},
        {"ids": [DATA_ID], "componentIds": ["s1"], "coloring": "random"},
    ]


def test_style_attribute_posts_to_its_location_route():
    client = FakeClient()
    style = StyleResource(client)

    style.mesh.polygons.vertex.attribute(
        [DATA_ID], "depth", colormap="batlow", time_step=2
    )
    style.model.blocks.polyhedron.attribute(DATA_ID, "rock", component_ids=["b1"])

    assert [call[1] for call in client.calls] == [
        "/style/mesh/polygons/vertex/attribute",
        "/style/model/blocks/polyhedron/attribute",
    ]
    assert [call[2]["json"] for call in client.calls] == [
        {"ids": [DATA_ID], "name": "depth", "colormap": "batlow", "timeStep": 2},
        {"ids": [DATA_ID], "componentIds": ["b1"], "name": "rock"},
    ]


def test_style_rejects_component_ids_outside_model_components():
    style = StyleResource(FakeClient())

    with pytest.raises(TypeError, match="component_ids"):
        style.mesh.polygons.color(DATA_ID, "#ff8800", component_ids=["s1"])
    with pytest.raises(TypeError, match="component_ids"):
        style.mesh.points.vertex.attribute(DATA_ID, "depth", component_ids=["s1"])


def test_data_actions():
    client = FakeClient()
    data = DataResource(client)

    data.create("curve", "loop", [(0, 0, 0), (1, 0, 0), (1, 1, 0)], closed=True)
    data.rename(DATA_ID, "renamed")
    data.delete([DATA_ID, OTHER_ID])

    assert [call[1] for call in client.calls] == [
        "/data/create",
        "/data/rename",
        "/data/delete",
    ]
    assert [call[2]["json"] for call in client.calls] == [
        {
            "name": "loop",
            "kind": "curve",
            "points": [[0, 0, 0], [1, 0, 0], [1, 1, 0]],
            "closed": True,
        },
        {"id": DATA_ID, "name": "renamed"},
        {"ids": [DATA_ID, OTHER_ID]},
    ]


def test_data_list_and_details():
    client = FakeClient({"data": [{"id": DATA_ID}]})
    data = DataResource(client)

    assert data.list() == [{"id": DATA_ID}]
    data.details(DATA_ID)

    assert client.calls[1] == ("GET", "/data/details", {"params": {"id": DATA_ID}})


def test_data_load_uploads_the_file(tmp_path: Path):
    file = tmp_path / "surface.og_tsf3d"
    file.write_bytes(b"content")
    loaded = {
        "data": [
            {
                "id": DATA_ID,
                "name": "first",
                "geode_object_type": "TriangulatedSurface3D",
            },
            {
                "id": OTHER_ID,
                "name": "second",
                "geode_object_type": "TriangulatedSurface3D",
            },
        ]
    }
    client = FakeClient(loaded)

    assert DataResource(client).load(str(file)) == loaded  # type: ignore[arg-type]

    method, path, kwargs = client.calls[0]
    assert (method, path) == ("POST", "/data/load")
    assert kwargs["files"]["file"][0] == "surface.og_tsf3d"


def test_view_actions():
    client = FakeClient()
    view = ViewResource(client)

    view.orient("zplus")
    view.focus(DATA_ID, component_ids=["s1"])
    view.scene(z_scaling=2, axes=True)

    assert [call[1] for call in client.calls] == [
        "/view/orient",
        "/view/focus",
        "/view/scene",
    ]
    assert [call[2]["json"] for call in client.calls] == [
        {"orientation": "zplus"},
        {"id": DATA_ID, "componentIds": ["s1"]},
        {"zScaling": 2, "axes": True},
    ]


def test_filters_post_to_their_own_route():
    client = FakeClient()
    filters = FilterResource(client)

    filters.threshold(DATA_ID, attribute="depth", minimum=0, maximum=10)
    filters.shrink([DATA_ID, OTHER_ID], factor=0.5)
    filters.clip(DATA_ID, remove=True)

    assert [call[1] for call in client.calls] == [
        "/filter/threshold",
        "/filter/shrink",
        "/filter/clip",
    ]
    assert [call[2]["json"] for call in client.calls] == [
        {"ids": [DATA_ID], "attribute": "depth", "minimum": 0, "maximum": 10},
        {"ids": [DATA_ID, OTHER_ID], "factor": 0.5},
        {"ids": [DATA_ID], "remove": True},
    ]


def test_filter_rejects_an_unknown_parameter():
    with pytest.raises(TypeError):
        filter_resource = FilterResource(FakeClient())
        filter_resource.threshold(DATA_ID, minimun=0)  # type: ignore[call-arg]


def test_style_colormaps_reads_the_categories():
    client = FakeClient({"categories": {"Sequential": ["batlow"]}})

    assert StyleResource(client).colormaps() == {"Sequential": ["batlow"]}
    assert client.calls[0][:2] == ("GET", "/colormaps")


def test_export_sends_an_absolute_path():
    client = FakeClient({"filePath": "/abs/shot.png"})

    saved = ExportResource(client).screenshot("shot.png", include_background=False)

    assert saved == "/abs/shot.png"

    assert client.calls[0] == (
        "POST",
        "/export/screenshot",
        {
            "json": {
                "filePath": os.path.abspath("shot.png"),
                "includeBackground": False,
            },
            "files": None,
        },
    )


def test_client_unwraps_the_controller_response():
    payload = {"statusCode": 200, "response": {"ids": [DATA_ID]}}
    client = client_answering(FakeResponse(200, payload))

    assert client.post("/style/mesh/color", json={}) == {"ids": [DATA_ID]}


def test_client_raises_the_controller_error():
    client = client_answering(FakeResponse(500, {"message": "No data with id"}))

    with pytest.raises(RuntimeError, match="No data with id"):
        client.post("/style/mesh/color", json={})


def test_style_image_posts_visibility_and_opacity():
    client = FakeClient()
    style = StyleResource(client)

    style.image.visibility([DATA_ID, OTHER_ID], False)
    style.image.opacity(DATA_ID, 0.5)

    assert [call[1] for call in client.calls] == [
        "/style/image/visibility",
        "/style/image/opacity",
    ]
    assert [call[2]["json"] for call in client.calls] == [
        {"ids": [DATA_ID, OTHER_ID], "visibility": False},
        {"ids": [DATA_ID], "opacity": 0.5},
    ]
    with pytest.raises(TypeError):
        style.image.visibility(DATA_ID, True, component_ids=["s1"])
    assert not hasattr(style.image, "color")


def test_horizon_stack_create_keeps_unit_names_in_snake_case():
    client = FakeClient({"id": DATA_ID, "name": "stack"})
    stack = HorizonStackResource(client)

    assert stack.create("stack", ("top", "base"), unit_names=["u1", "u2", "u3"]) == {
        "id": DATA_ID,
        "name": "stack",
    }
    stack.create("other", ["top"])

    assert [call[1] for call in client.calls] == ["/horizon_stack/create"] * 2
    assert [call[2]["json"] for call in client.calls] == [
        {
            "name": "stack",
            "horizons": ["top", "base"],
            "unit_names": ["u1", "u2", "u3"],
        },
        {"name": "other", "horizons": ["top"]},
    ]


def test_horizon_stack_info_reads_by_id():
    client = FakeClient()

    HorizonStackResource(client).info(DATA_ID)

    assert client.calls == [("GET", "/horizon_stack/info", {"params": {"id": DATA_ID}})]


def test_view_camera_positions():
    client = FakeClient()
    view = ViewResource(client)

    view.reset()
    view.save("top")
    view.restore(2)

    assert [call[1] for call in client.calls] == [
        "/view/reset",
        "/view/save",
        "/view/restore",
    ]
    assert [call[2]["json"] for call in client.calls] == [
        {},
        {"name": "top"},
        {"positionId": 2},
    ]


def test_filters_explode_and_slice():
    client = FakeClient()
    filters = FilterResource(client)

    filters.explode(DATA_ID, factor=1.5)
    filters.slice([DATA_ID], slices=[{"axis": 2, "index": 10}])

    assert [call[1] for call in client.calls] == ["/filter/explode", "/filter/slice"]
    assert [call[2]["json"] for call in client.calls] == [
        {"ids": [DATA_ID], "factor": 1.5},
        {"ids": [DATA_ID], "slices": [{"axis": 2, "index": 10}]},
    ]


def test_export_project_sends_an_absolute_path():
    client = FakeClient({"filePath": "/abs/project.vease"})

    assert ExportResource(client).project("project.vease") == "/abs/project.vease"

    assert client.calls[0] == (
        "POST",
        "/export/project",
        {"json": {"filePath": os.path.abspath("project.vease")}, "files": None},
    )


def test_export_screenshot_sends_overwrite_when_asked():
    client = FakeClient({"filePath": "/abs/shot.png"})

    ExportResource(client).screenshot("shot.png", overwrite=True)

    assert client.calls[0] == (
        "POST",
        "/export/screenshot",
        {
            "json": {"filePath": os.path.abspath("shot.png"), "overwrite": True},
            "files": None,
        },
    )


def test_export_project_sends_overwrite_when_asked():
    client = FakeClient({"filePath": "/abs/project.vease"})

    ExportResource(client).project("project.vease", overwrite=True)

    assert client.calls[0] == (
        "POST",
        "/export/project",
        {
            "json": {"filePath": os.path.abspath("project.vease"), "overwrite": True},
            "files": None,
        },
    )


def test_viewer_state_reads_the_state():
    state = {"zScaling": 1, "cameraPositions": [], "orientations": ["zplus"]}
    client = FakeClient(state)

    assert ViewerResource(client).state() == state
    assert client.calls == [("GET", "/viewer/state", {"params": None})]


def test_view_camera_sends_vectors_in_camel_case():
    client = FakeClient()

    ViewResource(client).camera(
        position=(1, 2, 3), focal_point=[0, 0, 0], azimuth=30, elevation=20, zoom=1.5
    )

    assert client.calls == [
        (
            "POST",
            "/view/camera",
            {
                "json": {
                    "position": [1, 2, 3],
                    "focalPoint": [0, 0, 0],
                    "azimuth": 30,
                    "elevation": 20,
                    "zoom": 1.5,
                },
                "files": None,
            },
        )
    ]


def test_viewers_routes_post_their_parameters():
    client = FakeClient()
    viewers = ViewersResource(client)

    viewers.sync(True, ["viewer_1", "viewer_2"])
    viewers.create(synced=True)
    viewers.count(3)

    assert [call[1:] for call in client.calls] == [
        (
            "/viewers/sync",
            {
                "json": {"synced": True, "viewerIds": ["viewer_1", "viewer_2"]},
                "files": None,
            },
        ),
        ("/viewers/create", {"json": {"synced": True}, "files": None}),
        ("/viewers/count", {"json": {"count": 3}, "files": None}),
    ]


def test_in_viewer_targets_one_viewer():
    client = FakeClient()
    vease = Vease(client)  # type: ignore[arg-type]
    scope = vease.in_viewer("viewer_2")

    scope.view.reset()
    scope.viewer.state()
    scope.details(DATA_ID)

    assert client.calls == [
        ("POST", "/view/reset", {"json": {"viewerId": "viewer_2"}, "files": None}),
        ("GET", "/viewer/state", {"params": {"viewerId": "viewer_2"}}),
        ("GET", "/data/details", {"params": {"id": DATA_ID, "viewerId": "viewer_2"}}),
    ]


def test_in_viewer_leaves_routes_without_a_viewer_unchanged():
    client = FakeClient({"categories": {}})

    Vease(client).in_viewer("viewer_2").style.colormaps()  # type: ignore[arg-type]

    assert client.calls == [("GET", "/colormaps", {"params": None})]


def test_view_look_at_fits_a_data_seen_along_a_direction():
    client = FakeClient()
    view = ViewResource(client)

    view.look_at((0, 0, 1), center=(1, 2, 3), view_up=[0, 1, 0], view_angle=20)
    view.look_at([1, 0, 0], id=DATA_ID, component_ids=["s1"])

    assert [call[1] for call in client.calls] == ["/view/look_at", "/view/look_at"]
    assert [call[2]["json"] for call in client.calls] == [
        {
            "direction": [0, 0, 1],
            "center": [1, 2, 3],
            "viewUp": [0, 1, 0],
            "viewAngle": 20,
        },
        {"direction": [1, 0, 0], "id": DATA_ID, "componentIds": ["s1"]},
    ]
