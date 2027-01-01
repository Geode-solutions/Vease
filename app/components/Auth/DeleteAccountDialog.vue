<script setup lang="ts">
import GlassCard from "@ogw_front/components/GlassCard.vue";
import { useAuth } from "@vease/composables/auth";
import { useFeedbackStore } from "@ogw_front/stores/feedback";

const feedbackStore = useFeedbackStore();
const { deleteAccount } = useAuth();
const showDeleteAccount = defineModel({ type: Boolean, default: false });
const loading = ref(false);
const password = ref("");
const passwordVisible = ref(false);

async function handleDeleteAccount(): Promise<void> {
  loading.value = true;
  try {
    await deleteAccount(password.value);
    feedbackStore.add_success("Account successfully deleted");
  } catch (error) {
    const code = 500;
    feedbackStore.add_error(code, "/delete-account", "Delete account", error);
  } finally {
    loading.value = false;
    password.value = "";
  }
}
</script>

<template>
  <v-dialog v-model="showDeleteAccount" max-width="450">
    <GlassCard variant="panel" padding="pa-8" rounded="xl" border="border-primary">
      <v-card-title class="text-h4 font-weight-bold mb-4 px-0"> Delete Account </v-card-title>
      <v-card-text class="text-body-1 text-medium-emphasis mb-8 px-0">
        Are you sure you want to delete your account? This action is irreversible.
        <p class="my-4">
          Your cloud projects will be deleted too, for everyone they are shared with. First transfer
          the ones others need.
        </p>
        Please enter your password to confirm.
      </v-card-text>

      <v-text-field
        v-model="password"
        label="Password"
        :type="passwordVisible ? 'text' : 'password'"
        variant="outlined"
        prepend-inner-icon="ph-lock"
        :append-inner-icon="passwordVisible ? 'ph-eye-slash' : 'ph-eye'"
        @click:append-inner="passwordVisible = !passwordVisible"
        class="mb-4"
        color="primary"
        autocomplete="current-password"
        hide-details="auto"
      />

      <v-card-actions class="px-0 ga-4">
        <v-btn
          variant="text"
          color="primary"
          rounded="pill"
          class="flex-grow-1 text-none"
          @click="showDeleteAccount = false"
        >
          Cancel
        </v-btn>
        <v-btn
          type="submit"
          color="error"
          :loading="loading"
          :disabled="!password"
          variant="flat"
          rounded="pill"
          class="flex-grow-1 text-none font-weight-black"
          @click="handleDeleteAccount"
        >
          Delete Account
        </v-btn>
      </v-card-actions>
    </GlassCard>
  </v-dialog>
</template>
