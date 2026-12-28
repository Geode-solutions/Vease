// Third party imports
import { computed, ref } from "vue";
import { flushPromises } from "@vue/test-utils";
import { vi } from "vitest";

// Local imports
import { type DataItem, useDataStore } from "@ogw_front/stores/data";
import type { CloudProject } from "@vease/composables/cloud_projects";
import { useOpenProject } from "@vease/composables/open_project";

const OPEN_ITEM: DataItem = {
  data_id: "item-1",
  geode_id: "00000000-0000-0000-0000-000000000001",
  name: "Points",
  geode_object_type: "PointSet3D",
  viewer_object_type: "mesh",
  visible: true,
  created_at: "",
};

// Requires the test file to vi.mock the data store
function mockOpenData(items: DataItem[]): void {
  vi.mocked(useDataStore, { partial: true }).mockReturnValue({ items });
}

function projectFile(): File {
  return new File(["project"], "project.vease");
}

// Opens a project while data is open: resolves once the save choice is asked.
// The opening is wrapped, as an async function would wait for a returned promise
async function openOverData(cloudProject?: CloudProject): Promise<{ opening: Promise<boolean> }> {
  mockOpenData([OPEN_ITEM]);
  const opening = useOpenProject().openProject(projectFile(), cloudProject);
  await flushPromises();
  return { opening };
}

type OpenProject = ReturnType<typeof useOpenProject>["openProject"];

// Requires the test file to vi.mock the open project composable
function mockOpenProject(): ReturnType<typeof vi.fn<OpenProject>> {
  const openProject = vi.fn<OpenProject>();
  vi.mocked(useOpenProject).mockReturnValue({
    openProject,
    pendingChoice: ref(false),
    isOpening: computed(() => false),
    choose: vi.fn<ReturnType<typeof useOpenProject>["choose"]>(),
  });
  return openProject;
}

export { mockOpenData, mockOpenProject, openOverData, projectFile };
