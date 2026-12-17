<script setup lang="ts">
import AuthTermsDialog from "@vease/components/Auth/TermsDialog.vue";
import PageHeader from "@vease/components/Layout/PageHeader.vue";
import { useAuth } from "@vease/composables/auth";
import { useTerms } from "@vease/composables/terms";

const { logout } = useAuth();
const {
  termsStatus,
  termsVersion,
  termsText,
  termsDate,
  isTermsUpdate,
  isAccepting,
  hasAcceptFailed,
  checkTerms,
  acceptTerms,
} = useTerms();

const hasAgreed = ref(false);
const showText = ref(false);
const title = computed(() =>
  isTermsUpdate.value ? "We've updated our Terms of Use" : "One last thing before you dive in",
);

// The agreement is given for one version: a newer one asks for it again
watch(termsVersion, () => {
  hasAgreed.value = false;
});
</script>

<template>
  <v-row no-gutters class="fill-height align-center justify-center" data-testid="termsScreen">
    <v-col cols="12" class="terms-column pa-6">
      <v-sheet color="transparent" class="d-flex flex-column align-center w-100 px-4">
        <v-progress-circular v-if="termsStatus === 'checking'" indeterminate color="primary" />

        <template v-else-if="termsStatus === 'required'">
          <PageHeader :title="title" class="w-100 mb-6" />
          <v-checkbox
            v-model="hasAgreed"
            color="primary"
            hide-details
            class="w-100 mb-6"
            :disabled="isAccepting"
            data-testid="termsCheckbox"
          >
            <template #label>
              <span>
                I have read and agree to the
                <!-- Opens the text without ticking the box -->
                <a
                  href="#"
                  class="terms-link"
                  data-testid="termsLink"
                  @click.prevent.stop="showText = true"
                  >Terms of Use</a
                >
              </span>
            </template>
          </v-checkbox>
          <AuthTermsDialog
            v-model="showText"
            :version="termsVersion ?? ''"
            :text="termsText ?? ''"
            :date="termsDate ?? ''"
          />
          <v-alert
            v-if="hasAcceptFailed"
            type="error"
            variant="elevated"
            class="w-100 mb-6 rounded-lg"
            data-testid="termsAcceptError"
          >
            Your acceptance could not be recorded. Please try again.
          </v-alert>
          <div class="d-flex justify-end w-100 ga-4">
            <v-btn
              text="Decline"
              variant="text"
              rounded="pill"
              class="text-none px-6"
              :disabled="isAccepting"
              data-testid="termsDeclineButton"
              @click="logout()"
            />
            <v-btn
              text="Continue"
              color="accent"
              variant="flat"
              rounded="pill"
              class="text-none font-weight-bold px-6"
              :disabled="!hasAgreed"
              :loading="isAccepting"
              data-testid="termsAcceptButton"
              @click="acceptTerms()"
            />
          </div>
        </template>

        <template v-else>
          <p class="text-subtitle-1 text-center mb-6">
            Cannot check the terms of use. Check your connection and retry.
          </p>
          <div class="d-flex justify-center ga-4">
            <v-btn
              text="Log out"
              variant="text"
              rounded="pill"
              class="text-none px-6"
              prepend-icon="ph-sign-out"
              @click="logout()"
            />
            <v-btn
              text="Retry"
              color="primary"
              variant="flat"
              rounded="pill"
              class="text-none font-weight-bold px-6"
              prepend-icon="ph-arrow-clockwise"
              data-testid="termsRetryButton"
              @click="checkTerms()"
            />
          </div>
        </template>
      </v-sheet>
    </v-col>
  </v-row>
</template>

<style scoped>
.terms-column {
  max-width: 560px;
}

.terms-link {
  color: inherit;
  font-weight: 600;
  text-decoration-color: rgb(var(--v-theme-accent));
  text-underline-offset: 3px;
}
</style>
