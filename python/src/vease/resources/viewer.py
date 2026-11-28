"""vease.viewer: read the state of the 3D viewer (camera, saved positions, z scaling)."""

from __future__ import annotations

from typing import Any

from ..client import VeaseClient
from . import Resource


class ViewerResource(Resource):
    """Read-only state of the 3D viewer."""

    def __init__(self, client: VeaseClient):
        super().__init__(client, "/viewer")

    def state(self) -> dict[str, Any]:
        """{"camera", "zScaling", "cameraPositions": [{"id", "name"}, ...], "orientations"}.

        camera ({"position", "focalPoint", "viewUp", "viewAngle", "distance"}) is the current
        camera, absent until the viewer showed something. cameraPositions are the positions
        view.save() stored, for view.restore(id).
        """
        return self.client.get(self.route("state"))
