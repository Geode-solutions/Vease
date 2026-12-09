// Third party imports
import type { Ref } from "vue";

// Local imports
import { assertDefined } from "@vease_tests/utils";

interface EventSourceState {
  event: Ref<string | undefined>;
  data: Ref<string | undefined>;
  status: Ref<string>;
  error: Ref<unknown>;
}

// The refs of the useEventSource mock, created by its vi.mock factory into the hoisted holder
function getEventSourceState(holder: { current: EventSourceState | undefined }): EventSourceState {
  return assertDefined(holder.current, "useEventSource mock was not initialized");
}

export { getEventSourceState };
export type { EventSourceState };
