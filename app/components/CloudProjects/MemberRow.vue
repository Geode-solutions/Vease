<script setup lang="ts">
import { type MemberAction, memberName } from "@vease/composables/share_cloud_project";
import LevelSelect from "@vease/components/CloudProjects/LevelSelect.vue";
import type { Member } from "@vease/composables/cloud_projects";

interface Props {
  member: Member;
  // Its own action that runs
  running: MemberAction | undefined;
  disabled: boolean;
}
const { member, running, disabled } = defineProps<Props>();

interface Emits {
  level: [level: Member["level"]];
  makeOwner: [];
  remove: [];
}
const emit = defineEmits<Emits>();

const name = computed(() => memberName(member));
</script>

<template>
  <li class="d-flex flex-wrap align-center ga-2 py-1">
    <span class="flex-1-1 text-break" data-testid="cloudMemberName">{{ name }}</span>
    <LevelSelect
      :model-value="member.level"
      :label="`Access of ${name}`"
      :loading="running === 'level'"
      :disabled="disabled"
      @update:model-value="emit('level', $event)"
    />
    <v-btn
      v-if="member.kind === 'person'"
      variant="text"
      color="primary"
      class="text-none rounded-pill"
      :aria-label="`Make owner: ${name}`"
      :disabled="disabled"
      @click="emit('makeOwner')"
    >
      Make owner
    </v-btn>
    <v-btn
      variant="text"
      color="error"
      class="text-none rounded-pill"
      :aria-label="`Remove ${name}`"
      :loading="running === 'remove'"
      :disabled="disabled"
      @click="emit('remove')"
    >
      Remove
    </v-btn>
  </li>
</template>
