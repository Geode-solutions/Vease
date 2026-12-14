<script setup lang="ts">
import AuthAccount from "@vease/components/Auth/Account.vue";
import AuthLogin from "@vease/components/Auth/Login.vue";
import { useAuth } from "@vease/composables/auth";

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
</script>

<template>
  <AuthLogin v-if="!isUserAuthenticated" />
  <AuthAccount v-else :show-load-button="showLoadButton" @load-app="emit('loadApp')" />
</template>
