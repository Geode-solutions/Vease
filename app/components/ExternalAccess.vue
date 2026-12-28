<script setup lang="ts">
import { type AccessSnippet, accessSnippets, accessUrl } from "@vease/utils/external_access";
import CopyButton from "@ogw_front/components/CopyButton.vue";
import { isCloudMode } from "@ogw_front/utils/stores";
import { useAppStore } from "@ogw_front/stores/app";
import { useInfraStore } from "@ogw_front/stores/infra";

// The documentation names the card by this title
const TITLE = "Connect a script or an agent";
const MASKED_TOKEN = "••••••••";

const appStore = useAppStore();
const infraStore = useInfraStore();

const token = computed(() => infraStore.microservices_token);
// The app server of a local Vease is open: only a cloud one needs a token
const available = computed(() => isCloudMode() && Boolean(token.value));
const url = computed(() => accessUrl(appStore.base_url));

const currentTab = ref<AccessSnippet["id"]>("python");
const maskedSnippets = computed(() => accessSnippets(url.value, MASKED_TOKEN));
const shownSnippet = computed(() =>
  maskedSnippets.value.find((snippet) => snippet.id === currentTab.value),
);

// The snippet with the real token, which is only ever copied
const copiedText = computed(() => {
  const snippets = accessSnippets(url.value, token.value ?? "");
  return snippets.find((snippet) => snippet.id === currentTab.value)?.text ?? "";
});
</script>

<template>
  <v-card v-if="available" flat border rounded="xl" data-testid="externalAccess">
    <v-card-title class="d-flex align-center text-wrap">
      <v-icon icon="ph-plugs-connected" size="20" class="mr-2 text-primary" />{{
        TITLE
      }}</v-card-title
    >
    <v-card-text>
      <p class="mb-2">
        This token gives full access to this Vease until it is closed: treat it like a password.
      </p>
      <div class="d-flex align-center">
        <span class="breakable">URL: {{ url }}</span>
        <CopyButton
          :text="url"
          label="Copy URL"
          :icon-size="18"
          size="small"
          class="ml-1"
          data-testid="accessCopyUrl"
        />
      </div>
      <div class="d-flex align-center">
        <span>Token: {{ MASKED_TOKEN }}</span>
        <CopyButton
          :text="token ?? ''"
          label="Copy token"
          :icon-size="18"
          size="small"
          class="ml-1"
          data-testid="accessCopyToken"
        />
      </div>

      <v-tabs
        v-model="currentTab"
        color="primary"
        slider-color="primary"
        density="compact"
        show-arrows
        class="border-b mt-2 mb-3"
      >
        <v-tab
          v-for="snippet in maskedSnippets"
          :key="snippet.id"
          :value="snippet.id"
          class="text-none font-weight-medium"
          :data-testid="`accessTab-${snippet.id}`"
          >{{ snippet.title }}</v-tab
        >
      </v-tabs>

      <template v-if="shownSnippet">
        <v-sheet
          :key="shownSnippet.id"
          border
          rounded="lg"
          color="transparent"
          class="d-flex align-start pa-2"
        >
          <pre class="snippet breakable flex-grow-1 ma-0 pa-1" data-testid="accessSnippet">{{
            shownSnippet.text
          }}</pre>
          <CopyButton
            :text="copiedText"
            label="Copy snippet"
            :icon-size="18"
            size="small"
            class="ml-1"
            data-testid="accessCopySnippet"
          />
        </v-sheet>
        <p v-if="shownSnippet.hint" class="text-medium-emphasis mt-2 mb-0">
          {{ shownSnippet.hint }}
        </p>
      </template>
    </v-card-text>
  </v-card>
</template>

<style scoped>
/* A long url or command wraps in the card instead of widening it */
.breakable {
  min-width: 0;
  overflow-wrap: anywhere;
}
.snippet {
  font-family: monospace;
  white-space: pre-wrap;
}
</style>
