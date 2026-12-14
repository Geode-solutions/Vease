// Third party imports
import type { Ref } from "vue";

interface EventSourceState {
  event: Ref<string | undefined>;
  data: Ref<string | undefined>;
  status: Ref<string>;
  error: Ref<unknown>;
}

// The holder is filled by the test file's vi.mock factory of @vueuse/core
function getEventSourceState(holder: { current: EventSourceState | undefined }): EventSourceState {
  if (holder.current === undefined) {
    throw new Error("useEventSource mock was not initialized");
  }
  return holder.current;
}

export { getEventSourceState };
export type { EventSourceState };
