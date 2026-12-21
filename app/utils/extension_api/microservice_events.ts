import {
  EVENT_STREAM_RETRIES,
  EVENT_STREAM_RETRY_DELAY_MS,
  readEventStream,
} from "@vease/utils/events/sse_reader";
import type { ExtensionAPI, ExtensionMicroservice } from "./contract";
import { consola } from "consola";
import { useInfraStore } from "@ogw_front/stores/infra";
import { watch } from "vue";
import { withInstanceToken } from "@ogw_internal/utils/instance_token";

// The data of an event as the back sends it: JSON, else plain text
function eventData(data: string): unknown {
  try {
    return JSON.parse(data) as unknown;
  } catch {
    return data;
  }
}

// Reads the events of the store until the signal aborts, the named ones delivered to onEvent
function openEventStream(
  store: ExtensionMicroservice,
  eventNames: string[],
  onEvent: (event: string, data: unknown) => void,
  signal: AbortSignal,
): void {
  const listened = new Set(eventNames);

  function deliver(event: string, data: string): void {
    if (!listened.has(event)) {
      return;
    }
    try {
      onEvent(event, eventData(data));
    } catch (error) {
      consola.error(
        `[ExtensionAPI] The "${event}" event listener of "${store.$id}" failed:`,
        error,
      );
    }
  }

  void readEventStream({
    connection: () => ({
      url: `${store.base_url}/events`,
      headers: withInstanceToken({ instance_token: true }, { Accept: "text/event-stream" }),
    }),
    onEvent: deliver,
    retries: EVENT_STREAM_RETRIES,
    delayMs: EVENT_STREAM_RETRY_DELAY_MS,
    onFailed() {
      consola.error(
        `[ExtensionAPI] The event stream of "${store.$id}" failed after ${EVENT_STREAM_RETRIES} retries.`,
      );
    },
    signal,
  });
}

// Starts once the instance token is known, never if the signal aborts first. In local and desktop
// Modes, an extension may ask for its stream before the launch of the back gives the token: the
// Attempts made without it would be refused, and use up the retries of the stream
function onceInstanceToken(
  store: ExtensionMicroservice,
  signal: AbortSignal,
  start: () => void,
): void {
  const infraStore = useInfraStore();
  if (infraStore.microservices_token !== undefined) {
    start();
    return;
  }
  consola.debug(`[ExtensionAPI] The event stream of "${store.$id}" waits for the instance token.`);
  const stop = watch(
    () => infraStore.microservices_token,
    (token) => {
      if (token === undefined) {
        return;
      }
      stop();
      signal.removeEventListener("abort", stop);
      start();
    },
  );
  signal.addEventListener("abort", stop, { once: true });
}

// The event streams an extension opens on its microservice; dispose closes those still open
function createMicroserviceEvents(registeredStore: () => ExtensionMicroservice): {
  events: ExtensionAPI["microservice"]["events"];
  dispose: () => void;
} {
  const streams = new Set<AbortController>();

  function events(
    eventNames: string[],
    onEvent: (event: string, data: unknown) => void,
  ): () => void {
    const store = registeredStore();
    const controller = new AbortController();
    streams.add(controller);
    onceInstanceToken(store, controller.signal, () => {
      openEventStream(store, eventNames, onEvent, controller.signal);
    });
    return (): void => {
      controller.abort();
      streams.delete(controller);
    };
  }

  function dispose(): void {
    for (const controller of streams) {
      controller.abort();
    }
    streams.clear();
  }

  return { events, dispose };
}

export { createMicroserviceEvents };
