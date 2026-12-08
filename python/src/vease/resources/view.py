"""vease.view: camera and scene of the 3D viewer."""

from __future__ import annotations

from collections.abc import Sequence
from typing import Any, Literal

from ..client import VeaseClient
from . import Resource

Point = Sequence[float]
Orientation = Literal["xplus", "xminus", "yplus", "yminus", "zplus", "zminus"]


class ViewResource(Resource):
    """Camera and scene of the 3D viewer."""

    def __init__(self, client: VeaseClient):
        super().__init__(client, "/view")

    def reset(self) -> dict[str, Any]:
        """Fit the camera on every visible data."""
        return self._post("reset")

    def focus(
        self, id: str, component_ids: Sequence[str] | None = None
    ) -> dict[str, Any]:
        """Fit the camera on one data, or on some components (geode ids) of a model."""
        return self._post("focus", id=id, component_ids=component_ids)

    def orient(self, orientation: Orientation) -> dict[str, Any]:
        """Look along an axis: "zminus" looks down from above, "zplus" up from below."""
        return self._post("orient", orientation=orientation)

    def look_at(
        self,
        direction: Point,
        center: Point | None = None,
        view_up: Point | None = None,
        fit: str | None = None,
        component_ids: Sequence[str] | None = None,
        view_angle: float | None = None,
    ) -> dict[str, Any]:
        """Look at a point from a direction; returns {"camera": ...}.

        center, direction and view_up are data coordinates [x, y, z], as
        data.details() reports them, whatever the z scaling. direction is taken as a
        surface normal: the camera looks face-on at the plane it is normal to, from
        the side it points to. With z scaling, the camera is not exactly on the
        data-space ray center + t * direction. Give center, fit (a data id) or both:
        fit sets the distance to frame that data, or some components (geode ids) of
        a model, and the center defaults to its middle. view_angle is in degrees.
        The returned camera is in scene coordinates (z multiplied by the z scaling),
        like viewer.state() and camera().
        Returns once the view is final, ready for export.screenshot().
        """
        return self._post(
            "look_at",
            direction=_vector(direction),
            center=_vector(center),
            view_up=_vector(view_up),
            id=fit,
            component_ids=component_ids,
            view_angle=view_angle,
        )

    def camera(
        self,
        position: Point | None = None,
        focal_point: Point | None = None,
        view_up: Point | None = None,
        view_angle: float | None = None,
        azimuth: float | None = None,
        elevation: float | None = None,
        roll: float | None = None,
        zoom: float | None = None,
    ) -> dict[str, Any]:
        """Set the camera, then move it around its focal point; returns {"camera": ...}.

        position, focal_point and view_up are world [x, y, z]; view_angle is in degrees.
        Then, in degrees: azimuth turns around the view up axis, elevation raises the
        camera (looking down more), roll rotates the image. zoom > 1 comes closer.
        Starting from reset() or focus(), azimuth=30, elevation=30 gives an oblique view.
        Returns once the view is final, ready for export.screenshot().
        """
        return self._post(
            "camera",
            position=_vector(position),
            focal_point=_vector(focal_point),
            view_up=_vector(view_up),
            view_angle=view_angle,
            azimuth=azimuth,
            elevation=elevation,
            roll=roll,
            zoom=zoom,
        )

    def save(self, name: str) -> dict[str, Any]:
        """Save the current camera under name; returns {"positions": [{"id", "name"}, ...]}."""
        return self._post("save", name=name)

    def restore(self, position_id: int) -> dict[str, Any]:
        """Move the camera back to a position view.save() stored (ids in viewer.state())."""
        return self._post("restore", position_id=position_id)

    def scene(
        self,
        z_scaling: float | None = None,
        background_color: str | None = None,
        axes: bool | None = None,
        grid: bool | None = None,
    ) -> dict[str, Any]:
        """Scene settings; give at least one.

        z_scaling: vertical exaggeration. background_color: "#rrggbb".
        axes, grid: show the orientation axes and the grid scale.
        """
        return self._post(
            "scene",
            z_scaling=z_scaling,
            background_color=background_color,
            axes=axes,
            grid=grid,
        )


def _vector(point: Point | None) -> list[float] | None:
    return None if point is None else list(point)
