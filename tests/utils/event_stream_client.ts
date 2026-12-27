// Node imports
import { type IncomingMessage, createServer, get } from "node:http";
import { once } from "node:events";

// Third party imports
import { type EventHandler, createApp, toNodeListener } from "h3";

interface EventStreamClient {
  contentType: string | undefined;
  // Every event received, once there are at least `count`
  events: (count: number) => Promise<string[]>;
  // Resolves once the server saw the client leave
  disconnect: () => Promise<void>;
}

interface RouteServer {
  url: string;
  connect: () => Promise<EventStreamClient>;
  close: () => void;
}

const LOOPBACK = "127.0.0.1";

// Serves the route over HTTP: a mocked event would not show when the headers leave
async function serveRoute(handler: EventHandler): Promise<RouteServer> {
  const server = createServer(toNodeListener(createApp().use(handler)));
  const clientLeft = Promise.withResolvers<undefined>();
  server.on("request", (request) => {
    request.on("close", () => {
      clientLeft.resolve(undefined);
    });
  });
  server.listen(0, LOOPBACK);
  await once(server, "listening");
  const address = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("The server has no port");
  }
  const { port } = address;

  async function connect(): Promise<EventStreamClient> {
    const answered = Promise.withResolvers<IncomingMessage>();
    const request = get({ host: LOOPBACK, port }, answered.resolve);
    const response = await answered.promise;
    let text = "";
    response.setEncoding("utf8");
    response.on("data", (chunk: string) => {
      text += chunk;
    });
    // The test leaves on purpose
    response.on("error", () => undefined);

    async function events(count: number): Promise<string[]> {
      const received = text.split("\n\n").slice(0, -1);
      if (received.length >= count) {
        return received;
      }
      await once(response, "data");
      return events(count);
    }

    return {
      contentType: response.headers["content-type"],
      events,
      disconnect: async (): Promise<void> => {
        request.destroy();
        await clientLeft.promise;
      },
    };
  }

  return {
    url: `http://${LOOPBACK}:${port}`,
    connect,
    close: (): void => {
      server.closeAllConnections();
      server.close();
    },
  };
}

export { serveRoute };
export type { RouteServer };
