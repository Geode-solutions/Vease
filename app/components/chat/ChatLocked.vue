<script setup lang="ts">
// Shown instead of the chat when the user cannot use it, with a link to the account page when it unlocks the chat
interface Props {
  title: string;
  description?: string;
  accountLabel?: string;
  accountIcon?: string;
}
const {
  title,
  description = undefined,
  accountLabel = undefined,
  accountIcon = undefined,
} = defineProps<Props>();
</script>

<template>
  <div class="d-flex flex-column align-center justify-center text-center fill-height px-6">
    <v-icon size="36" color="primary" class="mb-2">ph-lock</v-icon>
    <div class="text-subtitle-2">{{ title }}</div>
    <div v-if="description" class="text-caption text-medium-emphasis mt-1">{{ description }}</div>
    <v-btn
      v-if="accountLabel"
      color="accent"
      variant="flat"
      rounded="pill"
      :prepend-icon="accountIcon"
      class="text-none font-weight-bold mt-4"
      to="/account"
    >
      {{ accountLabel }}
    </v-btn>
  </div>
</template>
