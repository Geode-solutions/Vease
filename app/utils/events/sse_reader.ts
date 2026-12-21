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
  // Failed attempts in a row before giving up, the first connection included
  retries: number;
  delayMs: number;
  onFailed: () => void;
  signal: AbortSignal;
}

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

// Resolves when the back ends the stream; rejects when the connection fails or is refused
async function readStream(options: SseStreamOptions, onOpen: () => void): Promise<void> {
  const { url, headers } = options.connection();
  const response = await fetch(url, { headers, signal: options.signal });
  if (!response.ok || response.body === null) {
    await response.body?.cancel();
    throw new Error(`HTTP ${response.status} ${response.statusText}`);
  }
  onOpen();
  const parse = createEventParser(options.onEvent);
  // The decoder keeps a character whose bytes the network split until its last byte arrives
  await response.body.pipeThrough(new TextDecoderStream()).pipeTo(
    new WritableStream({
      write(chunk: string): void {
        parse(chunk);
      },
    }),
  );
}

// Unlike EventSource, fetch sends the headers the microservices require. Reconnects after a failure
// Or the end of the stream, and gives up after `retries` failed attempts in a row
async function readEventStream(options: SseStreamOptions): Promise<void> {
  const { signal, retries, delayMs, onFailed } = options;
  let failures = 0;
  async function attempt(): Promise<void> {
    try {
      await readStream(options, () => {
        failures = 0;
      });
    } catch (error) {
      if (!signal.aborted) {
        consola.warn("[SSE] Event stream connection failed:", error);
      }
    }
    if (signal.aborted) {
      return;
    }
    failures += 1;
    if (failures >= retries) {
      onFailed();
      return;
    }
    await promiseTimeout(delayMs);
    await attempt();
  }
  await attempt();
}

export { readEventStream };
