"""vease.horizon_stack: create and read stratigraphic horizon stacks."""

from __future__ import annotations

from collections.abc import Sequence
from typing import Any

from ..client import VeaseClient
from . import Resource


class HorizonStackResource(Resource):
    """Stratigraphic horizon stacks: ordered horizons and the units between them."""

    def __init__(self, client: VeaseClient):
        super().__init__(client, "/horizon_stack")

    def create(
        self,
        name: str,
        horizons: Sequence[str],
        unit_names: Sequence[str] | None = None,
    ) -> dict[str, Any]:
        """Create a horizon stack from horizon names, top to bottom; returns its id and name.

        unit_names, when given, names the units around the horizons: one more than horizons.
        """
        params: dict[str, Any] = {"name": name, "horizons": list(horizons)}
        # The route schema takes unit_names in snake_case: body() would camelCase it
        if unit_names is not None:
            params["unit_names"] = list(unit_names)
        return self.client.post(self.route("create"), json=params)

    def info(self, id: str) -> dict[str, Any]:
        """Horizons and units of a horizon stack, each as {"id": ..., "name": ...}, top to bottom."""
        return self.client.get(self.route("info"), params={"id": id})
