// Third party imports
import { consola } from "consola";
import { promiseTimeout } from "@vueuse/core";

// A server-sent event: its name and its raw data
interface SseEvent {
  event: string;
  data: string;
}

// Read again at every connection attempt: the back URL or the token may have changed since the last one
interface SseConnection {
  url: string;
  headers: Record<string, string>;
}

interface SseStreamOptions {
  connection: () => SseConnection;
  onEvent: (event: string, data: string) => void;
  // The wait before each reconnection in a row, the last one repeated. A connection that opened restarts the list
  delaysMs: readonly number[];
  // Failed attempts in a row before giving up, the first connection included. Never gives up by default
  retries?: number;
  onFailed?: () => void;
  // Never stops by default
  signal?: AbortSignal;
}

// The reconnection of EventSource as the app used it: 3 attempts in a row, 1 s apart
const EVENT_STREAM_RETRIES = 3;
const EVENT_STREAM_DELAY_MS = 1000;
const EVENT_STREAM_DELAYS_MS = [EVENT_STREAM_DELAY_MS];
const EVENT_STREAM_TYPE = "text/event-stream";
const DEFAULT_EVENT_NAME = "message";
const FIELD_SEPARATOR = ":";
// Line ends are \n, \r\n or \r. A \r ending the buffer waits for the next chunk, which may start with \n
const LINE_END = /\r\n|\r(?!$)/gu;

function fieldOf(line: string): { name: string; value: string } {
  const separatorIndex = line.indexOf(FIELD_SEPARATOR);
  if (separatorIndex === -1) {
    return { name: line, value: "" };
  }
  const name = line.slice(0, separatorIndex);
  const value = line.slice(separatorIndex + 1);
  if (value.startsWith(" ")) {
    return { name, value: value.slice(1) };
  }
  return { name, value };
}

// One event block of the stream; undefined for a block without data, such as the back's keep-alive comments
function parseEventBlock(block: string): SseEvent | undefined {
  let event = DEFAULT_EVENT_NAME;
  const dataLines: string[] = [];
  for (const line of block.split("\n")) {
    if (line !== "" && !line.startsWith(FIELD_SEPARATOR)) {
      const { name, value } = fieldOf(line);
      if (name === "event") {
        event = value;
      } else if (name === "data") {
        dataLines.push(value);
      }
    }
  }
  if (dataLines.length === 0) {
    return undefined;
  }
  return { event, data: dataLines.join("\n") };
}

// Feeds decoded text chunks, wherever the network split them, and emits every complete event
function createEventParser(
  onEvent: (event: string, data: string) => void,
): (chunk: string) => void {
  let buffer = "";
  return (chunk: string): void => {
    buffer = `${buffer}${chunk}`.replaceAll(LINE_END, "\n");
    const blocks = buffer.split("\n\n");
    buffer = blocks.pop() ?? "";
    for (const block of blocks) {
      const parsed = parseEventBlock(block);
      if (parsed !== undefined) {
        onEvent(parsed.event, parsed.data);
      }
    }
  };
}

function isEventStream(response: Response): boolean {
  const [type = ""] = (response.headers.get("Content-Type") ?? "").split(";");
  return type.trim().toLowerCase() === EVENT_STREAM_TYPE;
}

// Proxies cut idle streams: a drop after the opening is normal, a failed opening is not
function logStreamError(opened: boolean, error: unknown): void {
  if (opened) {
    consola.debug("[SSE] Event stream dropped:", error);
  } else {
    consola.warn("[SSE] Event stream connection failed:", error);
  }
}

// Whether the connection opened, before the back ended it or it broke. A failure is logged, unless aborted
async function readStream(options: SseStreamOptions): Promise<boolean> {
  let opened = false;
  try {
    const { url, headers } = options.connection();
    const response = await fetch(url, { headers, signal: options.signal });
    if (!response.ok || response.body === null) {
      await response.body?.cancel();
      throw new Error(`HTTP ${response.status} ${response.statusText}`);
    }
    if (!isEventStream(response)) {
      await response.body.cancel();
      throw new Error("The response is not an event stream");
    }
    opened = true;
    const parse = createEventParser(options.onEvent);
    // The decoder keeps a character whose bytes the network split until its last byte arrives
    await response.body.pipeThrough(new TextDecoderStream()).pipeTo(
      new WritableStream({
        write(chunk: string): void {
          parse(chunk);
        },
      }),
    );
  } catch (error) {
    if (options.signal?.aborted !== true) {
      logStreamError(opened, error);
    }
  }
  return opened;
}

// One step per connection attempt: every step but the first waits
function connectionAttempts(nextDelayMs: () => number): AsyncIterable<number> {
  let attempt = 0;
  return {
    [Symbol.asyncIterator]: (): AsyncIterator<number> => ({
      async next(): Promise<IteratorResult<number>> {
        if (attempt > 0) {
          await promiseTimeout(nextDelayMs());
        }
        attempt += 1;
        return { done: false, value: attempt };
      },
    }),
  };
}

function reconnectionDelay(delaysMs: readonly number[], failures: number): number {
  return delaysMs[Math.min(failures, delaysMs.length) - 1] ?? 0;
}

// Unlike EventSource, fetch sends the headers the microservices require. Reconnects after a failure
// Or the end of the stream, and gives up after `retries` failed attempts in a row
async function readEventStream(options: SseStreamOptions): Promise<void> {
  const { signal, delaysMs, retries = Number.POSITIVE_INFINITY, onFailed } = options;
  let failures = 0;
  for await (const _ of connectionAttempts(() => reconnectionDelay(delaysMs, failures))) {
    const opened = await readStream(options);
    if (signal?.aborted === true) {
      return;
    }
    // A connection that opened restarts the count
    if (opened) {
      failures = 1;
    } else {
      failures += 1;
    }
    if (failures >= retries) {
      onFailed?.();
      return;
    }
  }
}

export { EVENT_STREAM_DELAYS_MS, EVENT_STREAM_RETRIES, readEventStream };
