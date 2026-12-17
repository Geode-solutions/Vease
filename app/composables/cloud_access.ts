import { useAuth } from "@vease/composables/auth";
import { useTerms } from "@vease/composables/terms";

interface UseCloudAccessReturn {
  isCloudAccessAllowed: ComputedRef<boolean>;
}

// The Cloud API only serves a verified user who accepted the terms of use in force
function useCloudAccess(): UseCloudAccessReturn {
  const { isUserAuthenticated } = useAuth();
  const { termsStatus } = useTerms();
  const isCloudAccessAllowed = computed(
    () => isUserAuthenticated.value && termsStatus.value === "accepted",
  );
  return { isCloudAccessAllowed };
}

export { useCloudAccess };
