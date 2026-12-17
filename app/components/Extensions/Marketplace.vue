<script setup lang="ts">
import GlassCard from "@ogw_front/components/GlassCard.vue";
import MarketplaceDetails from "./MarketplaceDetails.vue";
import type { MarketplaceExtension } from "@vease/types/marketplace_extension";
import MarketplaceSidebar from "./MarketplaceSidebar.vue";
import { useAuth } from "@vease/composables/auth";
import { useCloudAccess } from "@vease/composables/cloud_access";
import { useExtensions } from "@vease/composables/extensions";

const { allowedExtensions } = useExtensions();
const { user } = useAuth();
const { isCloudAccessAllowed } = useCloudAccess();

async function listExtensions(): Promise<MarketplaceExtension[]> {
  if (!isCloudAccessAllowed.value) {
    return [];
  }
  return await allowedExtensions();
}

const {
  data: extensions,
  pending,
  error: fetchError,
} = useAsyncData<MarketplaceExtension[]>("extensions", () => listExtensions(), {
  lazy: true,
  watch: [user, isCloudAccessAllowed],
});

const selectedExtension = ref<MarketplaceExtension | undefined>(undefined);
</script>

<template>
  <v-row v-if="isCloudAccessAllowed" class="responsive-height-row ma-0 pt-4">
    <v-col
      cols="12"
      md="4"
      lg="3"
      class="d-flex flex-column pa-0 pr-md-4 pb-4 pb-md-0"
      style="min-height: 0"
    >
      <MarketplaceSidebar
        v-model="selectedExtension"
        :extensions="extensions || []"
        :pending="pending"
        :fetch-error="fetchError"
      />
    </v-col>

    <v-col cols="12" md="8" lg="9" class="d-flex flex-column pa-0 pl-md-2" style="min-height: 0">
      <MarketplaceDetails :extension="selectedExtension" :pending="pending" />
    </v-col>
  </v-row>

  <v-row v-else class="responsive-height-row ma-0 pt-4 align-center justify-center">
    <v-col cols="12" sm="8" md="6" lg="5" class="d-flex justify-center">
      <GlassCard
        variant="ui"
        padding="pa-8"
        class="d-flex flex-column align-center text-center w-100"
      >
        <v-sheet
          class="mx-auto mb-6 d-flex align-center justify-center"
          rounded="circle"
          color="rgba(var(--v-theme-primary), 0.08)"
          width="96"
          height="96"
        >
          <v-icon icon="ph-lock" size="48" color="primary"></v-icon>
        </v-sheet>

        <h2 class="text-h5 font-weight-bold mb-3">
          {{ user ? "Terms of Use" : "Authentication Required" }}
        </h2>

        <p class="text-body-1 text-medium-emphasis mb-8">
          {{
            user
              ? "You must accept the Terms of Use to access the marketplace."
              : "You must be logged in to access the marketplace, browse available extensions, and install them on your project."
          }}
        </p>

        <v-btn
          color="accent"
          variant="flat"
          :prepend-icon="user ? undefined : 'ph-sign-in'"
          rounded="pill"
          class="text-none px-8 font-weight-bold"
          to="/account"
        >
          {{ user ? "Review the terms" : "Sign In" }}
        </v-btn>
      </GlassCard>
    </v-col>
  </v-row>
</template>

<style scoped>
.responsive-height-row {
  min-height: 0;
}

@media (min-width: 960px) {
  .responsive-height-row {
    height: 100%;
  }
}
</style>
