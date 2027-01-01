import { type CloudDialog, useCloudProjectStore } from "@vease/stores/cloud_project";
import type { ComputedRef, Ref, ShallowRef } from "vue";

interface CloudDialogState {
  isOpen: ComputedRef<boolean>;
  close: () => void;
}

function useCloudDialog(name: CloudDialog): CloudDialogState {
  const cloudProjectStore = useCloudProjectStore();
  const isOpen = computed(() => cloudProjectStore.dialog === name);

  // Another dialog can have taken its place while an action ran: that one stays
  function close(): void {
    if (isOpen.value) {
      cloudProjectStore.dialog = undefined;
    }
  }

  return { isOpen, close };
}

interface CloudDialogData<Data> extends CloudDialogState {
  data: ShallowRef<Data | undefined>;
  failure: Ref<unknown>;
  loading: Ref<boolean>;
  reload: () => Promise<void>;
}

/* What a dialog shows, loaded each time it opens. An answer that comes once the dialog was closed,
   or asked again, is dropped */
function useCloudDialogData<Data>(
  name: CloudDialog,
  load: () => Promise<Data>,
): CloudDialogData<Data> {
  const { isOpen, close } = useCloudDialog(name);
  const data = shallowRef<Data>();
  const failure = ref<unknown>();
  const loading = ref(false);
  let latestRequest = 0;

  async function reload(): Promise<void> {
    latestRequest += 1;
    const request = latestRequest;
    data.value = undefined;
    failure.value = undefined;
    loading.value = isOpen.value;
    if (!isOpen.value) {
      return;
    }
    try {
      const loaded = await load();
      if (request === latestRequest) {
        data.value = loaded;
      }
    } catch (error) {
      if (request === latestRequest) {
        failure.value = error;
      }
    } finally {
      if (request === latestRequest) {
        loading.value = false;
      }
    }
  }

  watch(isOpen, reload, { immediate: true });

  return { isOpen, close, data, failure, loading, reload };
}

export { useCloudDialog, useCloudDialogData };
export type { CloudDialogData };
