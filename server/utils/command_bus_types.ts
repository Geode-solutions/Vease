// Messages exchanged with the browser, and the requests waiting for its reply

interface ControllerCommand {
  requestId: string;
  command: string;
  params: unknown;
  // Ms the server waits for the reply: relative, as the browser clock may differ from the server's
  timeout: number;
}

type ControllerReply =
  // oxlint-disable-next-line eslint/id-length -- `ok` is the reply field shared with the browser
  | { requestId: string; ok: true; result: unknown }
  // oxlint-disable-next-line eslint/id-length -- `ok` is the reply field shared with the browser
  | { requestId: string; ok: false; error: string; code?: number; name?: string };

interface CommandSink {
  push: (message: string) => void | Promise<void>;
}

interface PendingRequest {
  command: string;
  resolve: (result: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
  sink: CommandSink;
  onSettled?: () => void;
}

interface CommandOptions {
  timeout?: number;
  // Called once the browser is done with the command, even after the timeout: the reply came, or the connection was lost.
  // A late reply is waited for LATE_REPLY_WAIT_MS at most.
  onSettled?: () => void;
}

export type { CommandOptions, CommandSink, ControllerCommand, ControllerReply, PendingRequest };
