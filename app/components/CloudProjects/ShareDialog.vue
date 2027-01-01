<script setup lang="ts">
import { type Member, useCloudProjects } from "@vease/composables/cloud_projects";
import { focusedControl, restoreFocus } from "@vease/utils/restore_focus";
import AddMemberForm from "@vease/components/CloudProjects/AddMemberForm.vue";
import ConfirmDialog from "@vease/components/CloudProjects/ConfirmDialog.vue";
import DialogFrame from "@vease/components/CloudProjects/DialogFrame.vue";
import MemberList from "@vease/components/CloudProjects/MemberList.vue";
import ShareLink from "@vease/components/CloudProjects/ShareLink.vue";
import { errorMessage } from "@ogw_shared/utils/error_message";
import { isAccessLost } from "@vease/composables/save_cloud_project";
import { useCloudDialogData } from "@vease/composables/cloud_dialog";
import { useCloudProjectStore } from "@vease/stores/cloud_project";
import { useShareCloudProject } from "@vease/composables/share_cloud_project";

const cloudProjectStore = useCloudProjectStore();
const { info, link } = useCloudProjects();

const cloudDialog = useCloudDialogData("share", async () => {
  const { shared } = cloudProjectStore;
  if (shared === undefined) {
    return undefined;
  }
  const project = await info(shared.id);
  return project;
});
const { isOpen, close, data: project, failure, loading } = cloudDialog;
const {
  running,
  isLocked,
  doubt,
  memberAction,
  add,
  addCompany,
  setLevel,
  removeMember,
  makeOwner,
} = useShareCloudProject(cloudDialog);

const memberList = useTemplateRef<InstanceType<typeof MemberList>>("memberList");
const memberForm = useTemplateRef<InstanceType<typeof AddMemberForm>>("memberForm");
const newEmail = ref("");
const newLevel = ref<Member["level"]>("reader");
// Who is to become the owner, once confirmed
const nextOwner = ref<string>();

// The dialog opened on a project that is no longer there: the refusal says it all
const isGoneOnOpen = computed(
  () => project.value === undefined && doubt.value !== "lost" && isAccessLost(failure.value),
);
const refusal = computed(() => {
  if (project.value === undefined) {
    return isGoneOnOpen.value || doubt.value === "lost"
      ? "This project was deleted, or is no longer shared with you."
      : undefined;
  }
  return project.value.level === "owner"
    ? undefined
    : `This project now belongs to ${project.value.ownerEmail}. Only its owner can change who has access.`;
});
// The only company a project can be shared with is the one of its owner, if the API gives one
const companyToAdd = computed(() => {
  if (project.value?.members?.some(({ kind }) => kind === "company") === true) {
    return undefined;
  }
  return project.value?.shareableCompany;
});

function resetNewMember(): void {
  newEmail.value = "";
  newLevel.value = "reader";
}

watch(isOpen, () => {
  resetNewMember();
  nextOwner.value = undefined;
});

async function addPerson(): Promise<void> {
  if (await add(newEmail.value.trim(), newLevel.value)) {
    resetNewMember();
  }
}

async function removeEntry(member: Member, index: number): Promise<void> {
  const removeButton = focusedControl();
  const isRemoved = await removeMember(member);
  await nextTick();
  const nextMember = { focus: (): void => memberList.value?.focusMember(index) };
  restoreFocus(isRemoved ? undefined : removeButton, nextMember, memberForm.value);
}

async function transferProject(email: string): Promise<void> {
  const isTransferred = await makeOwner(email);
  // The next account can be confirming another one
  if (nextOwner.value === email) {
    nextOwner.value = undefined;
  }
  if (isTransferred) {
    close();
  }
}
</script>

<template>
  <DialogFrame
    dialog="share"
    :title="`Share “${cloudProjectStore.shared?.name ?? ''}”`"
    icon="ph-share-network"
    :busy="running !== undefined"
    :width="720"
  >
    <div v-if="loading" class="d-flex justify-center pa-6">
      <v-progress-circular indeterminate color="primary" aria-label="Loading who has access" />
    </div>
    <p v-else-if="refusal" class="mb-0 text-break" data-testid="cloudShareRefused">{{ refusal }}</p>
    <template v-else-if="project">
      <ShareLink :link="link(project.id)" />
      <MemberList
        ref="memberList"
        :owner-email="project.ownerEmail"
        :members="project.members"
        :member-action="memberAction"
        :disabled="isLocked"
        @level="setLevel"
        @make-owner="nextOwner = $event.id"
        @remove="removeEntry"
      />
      <AddMemberForm
        ref="memberForm"
        v-model:email="newEmail"
        v-model:level="newLevel"
        :loading="running === 'add'"
        :disabled="isLocked"
        @submit="addPerson()"
      />
      <v-btn
        v-if="companyToAdd"
        variant="tonal"
        color="primary"
        prepend-icon="ph-buildings"
        class="text-none rounded-pill mt-4"
        data-testid="cloudShareCompany"
        :loading="running === 'company'"
        :disabled="isLocked"
        @click="addCompany(companyToAdd)"
      >
        Share with everyone at {{ companyToAdd }}
      </v-btn>
    </template>

    <v-alert
      v-if="failure && !isGoneOnOpen"
      type="error"
      variant="tonal"
      density="compact"
      class="mt-4"
      data-testid="cloudShareError"
    >
      {{ errorMessage(failure) }}
    </v-alert>
    <v-alert
      v-if="doubt === 'outdated'"
      type="warning"
      variant="tonal"
      density="compact"
      class="mt-4"
      data-testid="cloudShareOutdated"
    >
      <span class="text-high-emphasis">
        This list may be out of date. Close this dialog and open it again to see who has access.
      </span>
    </v-alert>

    <p v-if="project && !refusal" class="text-medium-emphasis mt-4 mb-0">
      People you add can keep a copy of the data. Removing them only blocks later imports.
    </p>
    <v-card-actions v-else-if="!loading" class="px-0 pb-0 mt-6">
      <v-spacer />
      <v-btn
        variant="tonal"
        color="primary"
        size="large"
        class="text-none rounded-pill"
        data-testid="cloudShareClose"
        @click="close()"
      >
        Close
      </v-btn>
    </v-card-actions>

    <ConfirmDialog
      v-if="nextOwner"
      title="Change the owner?"
      icon="ph-user-switch"
      confirm-label="Make owner"
      color="accent"
      :loading="running === 'transfer'"
      @cancel="nextOwner = undefined"
      @confirm="transferProject(nextOwner)"
    >
      {{ nextOwner }} will own “{{ project?.name }}”. You can still open it and save to it, but no
      longer share or delete it.
    </ConfirmDialog>
  </DialogFrame>
</template>
