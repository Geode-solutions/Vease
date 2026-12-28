<script setup lang="ts">
import type { Member } from "@vease/composables/cloud_projects";
import type { MemberAction } from "@vease/composables/share_cloud_project";
import MemberRow from "@vease/components/CloudProjects/MemberRow.vue";

interface Props {
  ownerEmail: string;
  members: Member[] | undefined;
  // The action that runs on a member
  memberAction: (member: Member) => MemberAction | undefined;
  disabled: boolean;
}
const { ownerEmail, members, memberAction, disabled } = defineProps<Props>();

interface Emits {
  level: [member: Member, level: Member["level"]];
  makeOwner: [member: Member];
  remove: [member: Member, index: number];
}
const emit = defineEmits<Emits>();

const list = useTemplateRef<HTMLElement>("list");

defineExpose({
  // To its access level, not its Remove button: Enter held down would empty the list
  focusMember: (index: number): void => {
    const member = list.value?.querySelectorAll("[data-member]")[index];
    // Vuetify's select also has a hidden input
    member?.querySelector<HTMLElement>("input:not([type='hidden'])")?.focus();
  },
});
</script>

<template>
  <ul ref="list" class="members my-4 pa-0" aria-label="Who has access">
    <li class="d-flex align-center ga-2 py-1" data-testid="cloudShareOwner">
      <span class="flex-1-1 text-break">{{ ownerEmail }}</span>
      <span class="text-medium-emphasis">Owner</span>
    </li>
    <MemberRow
      v-for="(member, index) in members"
      :key="`${member.kind} ${member.id}`"
      data-member
      :member="member"
      :running="memberAction(member)"
      :disabled="disabled"
      @level="emit('level', member, $event)"
      @make-owner="emit('makeOwner', member)"
      @remove="emit('remove', member, index)"
    />
  </ul>
</template>

<style scoped>
.members {
  /* What the rest of the dialog leaves in a high window: 5 entries then show without scrolling */
  max-height: max(40vh, 100vh - 430px);
  overflow-y: auto;
}
</style>
