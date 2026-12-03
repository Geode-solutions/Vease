"""vease.export: write a screenshot or the project to a file."""

from __future__ import annotations

import os
from typing import Any

from ..client import VeaseClient
from . import Resource


class ExportResource(Resource):
    """Write the viewer or the project to a file."""

    def __init__(self, client: VeaseClient):
        super().__init__(client, "/export")

    def screenshot(self, file_path: str, include_background: bool | None = None) -> str:
        """Save the viewer to a new .png or .jpg file; returns its absolute path.

        The image has the size of the Vease viewer. include_background (default True) only
        applies to .png: .jpg always keeps it. Existing files are never overwritten: the
        directory must exist and the file must not. The path is resolved on this machine,
        so it only works with a Vease running locally.
        """
        return self._export(
            "screenshot", file_path, include_background=include_background
        )

    def project(self, file_path: str) -> str:
        """Save the project to a new .vease file; returns its absolute path.

        Like screenshot, it only works with a Vease running locally.
        """
        return self._export("project", file_path)

    # Vease runs on this machine and wants an absolute path to a file that does not exist yet
    def _export(self, kind: str, file_path: str, **params: Any) -> str:
        response = self._post(kind, file_path=os.path.abspath(file_path), **params)
        return response["filePath"]
