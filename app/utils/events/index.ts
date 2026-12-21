// Third party imports
import { consola } from "consola";

// Local imports
import { EVENTS_SOURCE } from "@vease/utils/activity_display";
import { getBackStore } from "@vease/utils/external_stores";
import { useActivityStore } from "@ogw_front/stores/activity";
import { withInstanceToken } from "@ogw_internal/utils/instance_token";

import { EVENT_STREAM_RETRIES, EVENT_STREAM_RETRY_DELAY_MS, readEventStream } from "./sse_reader";
import type { MicroserviceId } from "@ogw_front/types/identifiers";
import { backEventHandlers } from "./back";

// The name of an event the back sends, such as "save_viewable_file"
type EventName = string;

type EventHandlerMap = Record<EventName, (payload: unknown) => unknown>;

// The stream of the last connected back: a new connection replaces it
let eventStream: AbortController | undefined = undefined;

// "2 objects" for the events carrying a data list (save_viewable_file)
function eventLabel(payload: unknown): string | undefined {
  if (typeof payload !== "object" || payload === null || !("data" in payload)) {
    return undefined;
  }
  if (!Array.isArray(payload.data)) {
    return undefined;
  }
  const count = payload.data.length;
  return `${count} ${count === 1 ? "object" : "objects"} received`;
}

function getEventHandler(
  eventName: EventName,
  handlerMap: EventHandlerMap,
): (payload: unknown) => unknown {
  const handler = handlerMap[eventName];
  if (!handler) {
    throw new Error(`No handler found for event "${eventName}"`);
  }
  return handler;
}

function dispatchEvent(
  eventName: EventName,
  rawPayload: unknown,
  handlerMap: EventHandlerMap,
  source: MicroserviceId,
): void {
  consola.debug(`[${source}] Event received:`, eventName, rawPayload);

  const handler = getEventHandler(eventName, handlerMap);

  let payload: unknown = rawPayload;
  try {
    if (typeof rawPayload === "string") {
      payload = JSON.parse(rawPayload) as unknown;
    }
  } catch (error) {
    consola.error(`[${source}] Failed to parse payload for "${eventName}":`, rawPayload, error);
    return;
  }

  useActivityStore().log({
    source: EVENTS_SOURCE,
    kind: "event",
    route: eventName,
    status: "info",
    label: eventLabel(payload),
    params: payload,
  });
  handler(payload);
}

function onBackEvent(event: EventName, data: string): void {
  // Like EventSource, only the events with a handler are listened to
  if (!Object.hasOwn(backEventHandlers, event)) {
    return;
  }
  consola.debug("[Back] Event received:", event, data);
  try {
    dispatchEvent(event, data, backEventHandlers, "BACK");
  } catch (error) {
    consola.error(`[Back] Handling of the "${event}" event failed:`, error);
  }
}

function connectToEventSource(): void {
  const backStore = getBackStore();
  consola.info("[PLUGIN] Connecting to EventSource...");
  consola.info("[PLUGIN] EventSource URL:", `${backStore.base_url}/events`);
  eventStream?.abort();
  const controller = new AbortController();
  eventStream = controller;

  void readEventStream({
    connection: () => ({
      url: `${backStore.base_url}/events`,
      headers: withInstanceToken({ instance_token: true }, { Accept: "text/event-stream" }),
    }),
    onEvent: onBackEvent,
    retries: EVENT_STREAM_RETRIES,
    delayMs: EVENT_STREAM_RETRY_DELAY_MS,
    onFailed() {
      consola.error(
        `[PLUGIN] EventSource connection failed after ${EVENT_STREAM_RETRIES} retries.`,
      );
    },
    signal: controller.signal,
  });
}

export { connectToEventSource };
