<script setup lang="ts">
import { useAuth } from "@vease/composables/auth";
import { useTerms } from "@vease/composables/terms";

const { logout } = useAuth();
const { termsStatus, termsVersion, termsText, isAccepting, checkTerms, acceptTerms } = useTerms();
</script>

<template>
  <v-row no-gutters class="fill-height align-center justify-center">
    <v-col cols="12" sm="10" md="8" lg="6" xl="5" class="pa-6">
      <v-sheet color="transparent" class="d-flex flex-column align-center w-100 px-4">
        <v-progress-circular v-if="termsStatus === 'checking'" indeterminate color="primary" />

        <template v-else-if="termsStatus === 'required'">
          <p class="text-h5 font-weight-bold mb-1">Terms of use</p>
          <p class="text-subtitle-1 text-medium-emphasis mb-4">Version {{ termsVersion }}</p>
          <!-- Raw Markdown: the line breaks of the source keep the paragraphs and lists readable -->
          <v-sheet
            rounded="lg"
            border
            class="terms-text pa-4 mb-6 w-100 text-body-2"
            data-testid="termsText"
            v-text="termsText"
          />
          <div class="d-flex justify-center ga-4">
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
              color="primary"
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
.terms-text {
  max-height: 50vh;
  overflow-y: auto;
  white-space: pre-wrap;
}
</style>
