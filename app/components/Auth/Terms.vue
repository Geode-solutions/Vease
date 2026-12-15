<script setup lang="ts">
import MarkdownText from "@vease/components/MarkdownText.vue";
import PageHeader from "@vease/components/Layout/PageHeader.vue";
import { useAuth } from "@vease/composables/auth";
import { useTerms } from "@vease/composables/terms";

const { logout } = useAuth();
const { termsStatus, termsVersion, termsText, isAccepting, checkTerms, acceptTerms } = useTerms();
</script>

<template>
  <v-row no-gutters class="fill-height align-center justify-center">
    <v-col cols="12" class="terms-column pa-6">
      <v-sheet color="transparent" class="d-flex flex-column align-center w-100 px-4">
        <v-progress-circular v-if="termsStatus === 'checking'" indeterminate color="primary" />

        <template v-else-if="termsStatus === 'required'">
          <PageHeader
            title="Terms of use"
            :subtitle="`Version ${termsVersion}`"
            class="w-100 mb-6"
          />
          <!-- Focusable: the text scrolls with the keyboard too -->
          <v-sheet
            rounded="lg"
            border
            color="surface-bright"
            class="terms-text pa-6 mb-6 w-100"
            tabindex="0"
            role="region"
            aria-label="Terms of use"
            data-testid="termsText"
          >
            <MarkdownText :source="termsText ?? ''" />
          </v-sheet>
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
              text="Accept"
              color="accent"
              variant="flat"
              rounded="pill"
              class="text-none font-weight-bold px-6"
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
/* A line length that stays easy to read, whatever the width of the window */
.terms-column {
  max-width: 820px;
}

.terms-text {
  max-height: 50vh;
  overflow-y: auto;
}
</style>
