import { useAppStore } from "@ogw_front/stores/app.js";

export function useExtensionsStore(): ReturnType<typeof useAppStore> {
  return useAppStore();
}
