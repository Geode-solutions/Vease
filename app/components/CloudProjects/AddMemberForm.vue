<script setup lang="ts">
import LevelSelect from "@vease/components/CloudProjects/LevelSelect.vue";
import type { Member } from "@vease/composables/cloud_projects";
import type { VTextField } from "vuetify/components";

interface Props {
  loading: boolean;
  disabled: boolean;
}
const { loading, disabled } = defineProps<Props>();

// The caller empties them once the person is added
const email = defineModel<string>("email", { required: true });
const level = defineModel<Member["level"]>("level", { required: true });

interface Emits {
  submit: [];
}
const emit = defineEmits<Emits>();

const emailField = useTemplateRef<VTextField>("emailField");

defineExpose({
  focus: (): void => {
    emailField.value?.focus();
  },
});

const canSubmit = computed(() => email.value.trim() !== "" && !disabled);

function submit(): void {
  if (canSubmit.value) {
    emit("submit");
  }
}
</script>

<template>
  <v-form
    class="d-flex flex-wrap align-center ga-2"
    data-testid="cloudShareForm"
    @submit.prevent="submit()"
  >
    <v-text-field
      ref="emailField"
      v-model="email"
      label="Add someone by email"
      inputmode="email"
      variant="outlined"
      density="compact"
      color="primary"
      hide-details
      class="email"
      :readonly="loading"
    />
    <LevelSelect v-model="level" label="Access of the person to add" :disabled="disabled" />
    <v-btn
      type="submit"
      color="accent"
      variant="flat"
      class="text-none rounded-pill font-weight-bold"
      data-testid="cloudShareAdd"
      :loading="loading"
      :disabled="!canSubmit"
    >
      Add
    </v-btn>
  </v-form>
</template>

<style scoped>
.email {
  flex: 1 1 200px;
}
</style>
