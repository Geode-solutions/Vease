// Third party imports
import type { ComputedRef, Ref } from "vue";
import { useFeedbackStore } from "@ogw_front/stores/feedback";

// Local imports
import {
  type CloudProject,
  type Member,
  useCloudProjects,
} from "@vease/composables/cloud_projects";
import type { CloudDialogData } from "@vease/composables/cloud_dialog";
import { useCloudAction } from "@vease/composables/cloud_action";
import { useCloudProjectStore } from "@vease/stores/cloud_project";

type MemberAction = "level" | "remove";

function memberName({ kind, id }: Pick<Member, "kind" | "id">): string {
  return kind === "company" ? `Everyone at ${id}` : id;
}

function memberActionName(action: MemberAction, { kind, id }: Member): string {
  return `${action} ${kind} ${id}`;
}

interface UseShareCloudProjectReturn {
  running: Ref<string | undefined>;
  isLocked: ComputedRef<boolean>;
  // The action that runs on a member of the list
  memberAction: (member: Member) => MemberAction | undefined;
  add: (email: string, level: Member["level"]) => Promise<boolean>;
  addCompany: (domain: string) => Promise<boolean>;
  setLevel: (member: Member, level: Member["level"]) => Promise<boolean>;
  removeMember: (member: Member) => Promise<boolean>;
  makeOwner: (email: string) => Promise<boolean>;
}

// Changes who has access to the project of the share dialog. Each action is true once done
// oxlint-disable-next-line max-lines-per-function
function useShareCloudProject(
  dialog: Pick<CloudDialogData<CloudProject | undefined>, "isOpen" | "failure" | "data">,
): UseShareCloudProjectReturn {
  const { data: project } = dialog;
  const cloudProjectStore = useCloudProjectStore();
  const feedbackStore = useFeedbackStore();
  const { share, unshare, transfer } = useCloudProjects();
  const { running, isLocked, run } = useCloudAction("Share", dialog);

  // The dialog shows the list of the answer
  function applyChange(changed: CloudProject): void {
    project.value = changed;
    cloudProjectStore.updateAccess(changed);
  }

  async function shareWith(name: string, member: Member): Promise<boolean> {
    const id = project.value?.id;
    if (id === undefined) {
      return false;
    }
    const isShared = await run(
      name,
      async () => {
        const changed = await share(id, member);
        return changed;
      },
      applyChange,
    );
    return isShared;
  }

  async function add(email: string, level: Member["level"]): Promise<boolean> {
    const isAdded = await shareWith("add", { kind: "person", id: email, level });
    return isAdded;
  }

  async function addCompany(domain: string): Promise<boolean> {
    const isAdded = await shareWith("company", { kind: "company", id: domain, level: "reader" });
    return isAdded;
  }

  async function setLevel(member: Member, level: Member["level"]): Promise<boolean> {
    const isSet = await shareWith(memberActionName("level", member), { ...member, level });
    return isSet;
  }

  async function removeMember(member: Member): Promise<boolean> {
    const id = project.value?.id;
    if (id === undefined) {
      return false;
    }
    const name = memberActionName("remove", member);
    const isRemoved = await run(
      name,
      async () => {
        const changed = await unshare(id, member);
        return changed;
      },
      applyChange,
    );
    return isRemoved;
  }

  // The dialog is left as is: the user can no longer manage the project it shows
  async function makeOwner(email: string): Promise<boolean> {
    const id = project.value?.id;
    if (id === undefined) {
      return false;
    }
    const isTransferred = await run(
      "transfer",
      async () => {
        const transferred = await transfer(id, email);
        feedbackStore.add_success("The project has a new owner");
        return transferred;
      },
      cloudProjectStore.updateAccess,
    );
    return isTransferred;
  }

  function memberAction(member: Member): MemberAction | undefined {
    const actions = ["level", "remove"] as const;
    return actions.find((action) => running.value === memberActionName(action, member));
  }

  return {
    running,
    isLocked,
    memberAction,
    add,
    addCompany,
    setLevel,
    removeMember,
    makeOwner,
  };
}

export { memberName, useShareCloudProject };
export type { MemberAction };
