<script setup lang="ts">
import AuthAccount from "@vease/components/Auth/Account.vue";
import AuthLogin from "@vease/components/Auth/Login.vue";
import AuthTerms from "@vease/components/Auth/Terms.vue";
import { useAuth } from "@vease/composables/auth";
import { useTerms } from "@vease/composables/terms";

interface Props {
  // Passed on to the account, see Account.vue
  showLoadButton?: boolean;
}
const { showLoadButton = false } = defineProps<Props>();

interface Emits {
  loadApp: [];
}
const emit = defineEmits<Emits>();

const { isUserAuthenticated } = useAuth();
const { termsStatus } = useTerms();
</script>

<template>
  <AuthLogin v-if="!isUserAuthenticated" />
  <AuthTerms v-else-if="termsStatus !== 'accepted'" />
  <AuthAccount v-else :show-load-button="showLoadButton" @load-app="emit('loadApp')" />
</template>
