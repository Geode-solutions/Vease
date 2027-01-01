// Third party imports
import type { ComputedRef, ShallowRef } from "vue";

// Local imports
import { type CloudProject, useCloudProjects } from "@vease/composables/cloud_projects";
import type { CloudDialogData } from "@vease/composables/cloud_dialog";
import { isAccessLost } from "@vease/composables/save_cloud_project";
import { useCloudAction } from "@vease/composables/cloud_action";
import { useCloudProjectStore } from "@vease/stores/cloud_project";

interface UseDeleteCloudProjectReturn {
  // The project whose deletion is to confirm
  projectToDelete: ShallowRef<CloudProject | undefined>;
  isDeleting: ComputedRef<boolean>;
  isLocked: ComputedRef<boolean>;
  deleteProject: () => Promise<void>;
}

// Deletes from the dialog that lists the projects
function useDeleteCloudProject(
  dialog: Pick<CloudDialogData<unknown>, "isOpen" | "failure" | "reload">,
): UseDeleteCloudProjectReturn {
  const cloudProjectStore = useCloudProjectStore();
  const { remove } = useCloudProjects();
  const { running, isLocked, run } = useCloudAction("Delete from cloud", dialog);
  const projectToDelete = shallowRef<CloudProject>();
  const isDeleting = computed(() => running.value !== undefined);

  watch(dialog.isOpen, () => {
    projectToDelete.value = undefined;
  });

  // The open data stays on screen: it only loses its link
  function unlink(id: string): void {
    if (cloudProjectStore.current?.id === id) {
      cloudProjectStore.clear();
    }
  }

  // One the API no longer has, or no longer shows to the user, is as good as deleted
  async function removeIfPresent(id: string): Promise<void> {
    try {
      await remove(id);
    } catch (error) {
      if (!isAccessLost(error)) {
        throw error;
      }
    }
  }

  async function deleteProject(): Promise<void> {
    const project = projectToDelete.value;
    if (project === undefined) {
      return;
    }
    const isDeleted = await run(
      "delete",
      async () => {
        await removeIfPresent(project.id);
      },
      () => {
        unlink(project.id);
      },
      "The project was deleted from the cloud",
    );
    // The next account can be confirming another one
    if (projectToDelete.value === project) {
      projectToDelete.value = undefined;
    }
    if (isDeleted) {
      await dialog.reload();
    }
  }

  return { projectToDelete, isDeleting, isLocked, deleteProject };
}

export { useDeleteCloudProject };
