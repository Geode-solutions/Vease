<script setup lang="ts">
import {
  type TermsAcceptance,
  type TermsText,
  fetchTermsAcceptance,
  fetchTermsText,
} from "@vease/utils/terms_requests";
import AuthTermsDialog from "@vease/components/Auth/TermsDialog.vue";
import { consola } from "consola";
import { useAuth } from "@vease/composables/auth";

// Opens the terms of use in force at any time, with the version the user accepted
const { user } = useAuth();

const showText = ref(false);
const isLoading = ref(false);
const message = ref("");
const opened = ref<{ terms: TermsText; acceptance: TermsAcceptance } | undefined>(undefined);

async function openTerms(): Promise<void> {
  isLoading.value = true;
  message.value = "";
  try {
    const acceptance = await fetchTermsAcceptance(user.value);
    if (acceptance.version === undefined) {
      message.value = "No terms of use are in force yet.";
      return;
    }
    opened.value = { terms: await fetchTermsText(user.value), acceptance };
    showText.value = true;
  } catch (error) {
    consola.error("[Terms] Failed to open the terms of use:", error);
    message.value = "Cannot open the terms of use. Check your connection and retry.";
  } finally {
    isLoading.value = false;
  }
}
</script>

<template>
  <div class="d-flex flex-column align-center">
    <v-btn
      text="Terms of Use"
      variant="text"
      class="text-none opacity-70"
      prepend-icon="ph-file-text"
      :loading="isLoading"
      data-testid="termsEntryButton"
      @click="openTerms()"
    />
    <p v-if="message" class="text-caption text-center" data-testid="termsEntryMessage">
      {{ message }}
    </p>
    <AuthTermsDialog
      v-if="opened"
      v-model="showText"
      :version="opened.terms.version"
      :text="opened.terms.text"
      :date="opened.terms.date"
      :accepted-version="opened.acceptance.acceptedVersion"
      :accepted-at="opened.acceptance.acceptedAt"
    />
  </div>
</template>
