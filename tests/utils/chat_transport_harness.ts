// Transport served by the vi.mock of "ai" in the chat composable tests
import type { DefaultChatTransport, UIMessage } from "ai";
import type { TransportOptions } from "@vease_tests/utils/chat_harness";

const transportOptions: TransportOptions[] = [];

// Records the options the composable builds its transport with, so the
// Request headers/body callbacks can be exercised without sending a request.
function recordingChatTransport(
  base: typeof DefaultChatTransport,
): typeof DefaultChatTransport<UIMessage> {
  return class RecordingChatTransport extends base<UIMessage> {
    public constructor(options: ConstructorParameters<typeof DefaultChatTransport>[0]) {
      super(options);
      // oxlint-disable-next-line no-unsafe-type-assertion -- the composable always passes `api` and function-valued `headers`/`body`, which the tests rely on.
      transportOptions.push(options as unknown as TransportOptions);
    }
  };
}

export { recordingChatTransport, transportOptions };
