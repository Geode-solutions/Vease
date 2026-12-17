<script setup lang="ts">
import { CLOUD_UNAVAILABLE_MESSAGE } from "@vease/utils/chat_messages";
import ChatMessage from "@vease/components/chat/ChatMessage.vue";
import ResizablePiP from "@vease/components/Layout/ResizablePiP.vue";
import { useAuth } from "@vease/composables/auth";
import { useCloudAccess } from "@vease/composables/cloud_access";
import { useUserInterfaceStore } from "@vease/stores/user_interface";
import { useVeaseChat } from "@vease/composables/chat";

const userInterfaceStore = useUserInterfaceStore();
const { isUserAuthenticated } = useAuth();
const { isCloudAccessAllowed } = useCloudAccess();
const {
  messages,
  sendMessage,
  regenerate,
  status,
  error,
  clearError,
  isCheckingEntitlement,
  notEntitled,
} = useVeaseChat();

const input = ref("");
const messagesEnd = useTemplateRef("messagesEnd");

const isBusy = computed(() => status.value === "submitted" || status.value === "streaming");

function close(): void {
  userInterfaceStore.setShowChatPiP(false);
}

function submit(): void {
  const text = input.value.trim();
  if (!text || status.value !== "ready") {
    return;
  }
  sendMessage({ text });
  input.value = "";
}

async function retry(): Promise<void> {
  clearError();
  await regenerate();
}

watch(
  () => [messages.value.length, status.value],
  async () => {
    await nextTick();
    messagesEnd.value?.scrollIntoView({ behavior: "smooth" });
  },
);
</script>

<template>
  <ResizablePiP
    storage-key="chat-pip"
    :escapeFunction="close"
    :default-width="420"
    :default-height="560"
    :min-width="320"
    :min-height="360"
  >
    <template #handle>
      <div
        class="pip-header d-flex align-center px-4"
        style="height: 40px; min-height: 40px; user-select: none"
      >
        <v-icon size="18" color="primary" class="mr-2">ph-chat</v-icon>
        <span class="text-subtitle-2 font-weight-bold">Chat (beta)</span>
        <v-spacer />
        <v-btn icon size="x-small" variant="text" @click="close">
          <v-icon size="16">ph-x</v-icon>
          <v-tooltip activator="parent" location="top">Close</v-tooltip>
        </v-btn>
      </div>
    </template>

    <div
      v-if="!isUserAuthenticated"
      data-testid="chatSignInRequired"
      class="d-flex flex-column align-center justify-center text-center fill-height px-6"
    >
      <v-icon size="36" color="primary" class="mb-2">ph-lock</v-icon>
      <div class="text-subtitle-2">Sign in to use the chat</div>
      <div class="text-caption text-medium-emphasis mt-1 mb-4">
        The assistant is available to signed in users.
      </div>
      <v-btn
        color="accent"
        variant="flat"
        rounded="pill"
        prepend-icon="ph-sign-in"
        class="text-none font-weight-bold"
        to="/account"
      >
        Sign In
      </v-btn>
    </div>

    <div
      v-else-if="!isCloudAccessAllowed"
      data-testid="chatTermsRequired"
      class="d-flex flex-column align-center justify-center text-center fill-height px-6"
    >
      <v-icon size="36" color="primary" class="mb-2">ph-lock</v-icon>
      <div class="text-subtitle-2 mb-4">Accept the Terms of Use to use the chat</div>
      <v-btn
        color="accent"
        variant="flat"
        rounded="pill"
        class="text-none font-weight-bold"
        to="/account"
      >
        Review the terms
      </v-btn>
    </div>

    <div
      v-else-if="isCheckingEntitlement"
      data-testid="chatCheckingEntitlement"
      class="d-flex align-center justify-center text-caption fill-height px-6"
    >
      <v-progress-circular indeterminate size="14" width="2" class="mr-2 flex-shrink-0" />
      Checking access to the AI chat...
    </div>

    <div
      v-else-if="notEntitled"
      data-testid="chatNotEntitled"
      class="d-flex flex-column align-center justify-center text-center fill-height px-6"
    >
      <v-icon size="36" color="primary" class="mb-2">ph-lock</v-icon>
      <div class="text-subtitle-2">{{ CLOUD_UNAVAILABLE_MESSAGE }}</div>
    </div>

    <div v-else class="d-flex flex-column fill-height overflow-hidden">
      <div class="messages flex-grow-1 overflow-y-auto px-4 py-2">
        <div
          v-if="messages.length === 0"
          data-testid="chatEmptyState"
          class="d-flex flex-column align-center justify-center text-center fill-height px-4"
        >
          <v-icon size="36" color="primary" class="mb-2">ph-chat-dots</v-icon>
          <div class="text-subtitle-2">How can I help?</div>
          <div class="text-caption text-medium-emphasis mt-1">
            Ask a question about Vease or your project, the assistant can use Vease tools to answer.
          </div>
        </div>
        <ChatMessage v-for="message in messages" :key="message.id" :message="message" />
        <div
          v-if="status === 'submitted'"
          data-testid="chatPendingAnswer"
          class="d-flex justify-start mb-2"
        >
          <div class="pending-bubble pa-3 rounded-lg d-flex align-center text-caption">
            <v-progress-circular indeterminate size="14" width="2" class="mr-2 flex-shrink-0" />
            Thinking...
          </div>
        </div>
        <v-alert
          v-if="error"
          data-testid="chatError"
          type="error"
          variant="tonal"
          density="compact"
          class="text-caption"
        >
          {{ error.message }}
          <template #append>
            <v-btn size="x-small" variant="text" @click="retry">Retry</v-btn>
          </template>
        </v-alert>
        <div ref="messagesEnd" />
      </div>

      <v-divider />

      <form class="d-flex align-center pa-2" @submit.prevent="submit">
        <v-text-field
          v-model="input"
          placeholder="Ask the AI..."
          density="compact"
          variant="solo"
          flat
          hide-details
          :disabled="status !== 'ready'"
          class="chat-input mr-2"
          @keydown.enter.exact.prevent="submit"
        />
        <v-btn
          icon
          size="small"
          color="primary"
          :loading="isBusy"
          :disabled="!input.trim() || status !== 'ready'"
          @click="submit"
        >
          <v-icon size="18">ph-paper-plane-right</v-icon>
        </v-btn>
      </form>
    </div>
  </ResizablePiP>
</template>

<style scoped>
.pip-header {
  cursor: grab;
}

.pip-header:active {
  cursor: grabbing;
}

.messages {
  min-height: 0;
}

/* Concentric with the PiP corners: its radius (rounded-xl, 24px) minus the form padding (8px) */
.chat-input :deep(.v-field) {
  border-radius: 16px;
}

.pending-bubble {
  max-width: 80%;
  background-color: rgba(var(--v-theme-on-surface), 0.06);
}
</style>
