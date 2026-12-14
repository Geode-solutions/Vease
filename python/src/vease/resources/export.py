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

    def screenshot(
        self,
        file_path: str,
        include_background: bool | None = None,
        overwrite: bool = False,
    ) -> str:
        """Save the viewer to a .png or .jpg file; returns its absolute path.

        The image has the size of the Vease viewer. include_background (default True) only
        applies to .png: .jpg always keeps it. The directory must exist. An existing file is
        refused unless overwrite is True: then it is replaced atomically by a new file, so
        its permissions are not kept (a directory or a symlink is still refused). The path
        is resolved on this machine, so it only works with a Vease running locally.
        """
        return self._export(
            "screenshot",
            file_path,
            include_background=include_background,
            overwrite=overwrite or None,
        )

    def project(self, file_path: str, overwrite: bool = False) -> str:
        """Save the project to a .vease file; returns its absolute path.

        The directory must exist. An existing file is refused unless overwrite is True:
        then it is replaced atomically by a new file, so its permissions are not kept (a
        directory or a symlink is still refused). Like screenshot, it only works with a
        Vease running locally.
        """
        return self._export("project", file_path, overwrite=overwrite or None)

    # Vease runs on this machine and wants an absolute path; overwrite is sent only when
    # True, so the body stays the same for apps that do not know it
    def _export(self, kind: str, file_path: str, **params: Any) -> str:
        response = self._post(kind, file_path=os.path.abspath(file_path), **params)
        return response["filePath"]
