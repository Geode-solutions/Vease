// Local imports
import type { CloudProject } from "@vease/composables/cloud_projects";

// The link to a cloud project only carries it around: its id is enough to tell two apart
function cloudProject(id: string): CloudProject {
  // oxlint-disable-next-line no-unsafe-type-assertion -- partial project: only the id is compared
  return { id, name: `Project ${id}` } as unknown as CloudProject;
}

// A load that stays pending until the test ends it
function pendingLoad(): {
  promise: Promise<undefined>;
  resolve: () => void;
  reject: () => void;
} {
  const { promise, resolve, reject } = Promise.withResolvers<undefined>();
  return {
    promise,
    resolve: (): void => {
      resolve(undefined);
    },
    reject: (): void => {
      reject(new Error("load failed"));
    },
  };
}

export { cloudProject, pendingLoad };
