// Third party imports
import { type EventStream, createEventStream } from "h3";

// Local imports
import { defineRawEventHandler } from "@ogw_server/utils/typed_handler";
import schemas from "vease/vease_typed_schemas.js";
import { subscribeCommands } from "@vease_server/utils/command_bus";

// Shorter than the time a proxy keeps a silent connection, commonly 60 s
const KEEP_ALIVE_INTERVAL_MS = 25_000;
// The page only listens to the "command" events
const KEEP_ALIVE_EVENT = "keep-alive";

// Sends an event at once, as the headers leave with the first one, then at each interval until the stream closes
function keepAlive(stream: EventStream): void {
  let timer: ReturnType<typeof setInterval> | undefined = undefined;
  async function sendKeepAlive(): Promise<void> {
    try {
      await stream.push({ event: KEEP_ALIVE_EVENT, data: "" });
    } catch {
      // The stream is closed
      clearInterval(timer);
    }
  }
  timer = setInterval(() => {
    void sendKeepAlive();
  }, KEEP_ALIVE_INTERVAL_MS);
  stream.onClosed(() => {
    clearInterval(timer);
  });
  void sendKeepAlive();
}

// Server-sent events: the response is not JSON, so the route cannot go through defineTypedEventHandler
export default defineRawEventHandler(
  schemas.api.controller.internal.commands.stream,
  async (event) => {
    const stream = createEventStream(event);
    const unsubscribe = subscribeCommands({
      push: async (message) => {
        await stream.push({ event: "command", data: message });
      },
    });
    stream.onClosed(async () => {
      unsubscribe();
      await stream.close();
    });
    // Not awaited: an event is only written once the stream is being sent
    keepAlive(stream);
    await stream.send();
  },
);
