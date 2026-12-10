// Third party imports
import { vi } from "vitest";

// Local imports
import { importProject } from "@ogw_front/composables/project_manager";

// Requires the test file to vi.mock the project manager composable
function importedFile(): File {
  const [file] = vi.mocked(importProject).mock.calls[0] ?? [];
  if (file === undefined) {
    throw new Error("importProject was not called");
  }
  return file;
}

export { importedFile };
