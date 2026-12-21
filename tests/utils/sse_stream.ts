// A text/event-stream response the test writes to, chunk by chunk, as the network would deliver it
interface SseStream {
  response: Response;
  push: (chunk: string | Uint8Array) => void;
  close: () => void;
}

function sseStream(...chunks: (string | Uint8Array)[]): SseStream {
  const encoder = new TextEncoder();
  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const writer = writable.getWriter();
  function push(chunk: string | Uint8Array): void {
    if (typeof chunk === "string") {
      void writer.write(encoder.encode(chunk));
    } else {
      void writer.write(chunk);
    }
  }
  function close(): void {
    void writer.close();
  }
  for (const chunk of chunks) {
    push(chunk);
  }
  const response = new Response(readable, { headers: { "Content-Type": "text/event-stream" } });
  return { response, push, close };
}

export { sseStream };
export type { SseStream };
