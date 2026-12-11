// Third party imports
import { type Mock, vi } from "vitest";

// Local imports
import type { ControllerCommand } from "@vease_server/utils/command_bus_types";
import { resolveReply } from "@vease_server/utils/command_bus";

type PushMock = Mock<(message: string) => void>;

function createSink(): PushMock {
  return vi.fn<(message: string) => void>();
}

function isControllerCommand(value: unknown): value is ControllerCommand {
  return (
    typeof value === "object" &&
    value !== null &&
    "requestId" in value &&
    typeof value.requestId === "string" &&
    "command" in value &&
    typeof value.command === "string" &&
    "params" in value &&
    "timeout" in value &&
    typeof value.timeout === "number"
  );
}

// The bus pushes the JSON of a ControllerCommand
function pushedCommand(push: PushMock, call = 0): ControllerCommand {
  const [message] = push.mock.calls[call] ?? [];
  const command: unknown = JSON.parse(message ?? "{}");
  if (!isControllerCommand(command)) {
    throw new Error("The bus did not push a ControllerCommand");
  }
  return command;
}

function pushedRequestId(push: PushMock): string {
  return pushedCommand(push).requestId;
}

// The browser answers the nth command it received
function replyTo(push: PushMock, call: number, result: unknown = {}): void {
  // oxlint-disable-next-line eslint/id-length -- `ok` is the reply field shared with the browser
  resolveReply({ requestId: pushedCommand(push, call).requestId, ok: true, result });
}

// The browser reports that the nth command it received failed
function failTo(push: PushMock, call: number, error: string): void {
  // oxlint-disable-next-line eslint/id-length -- `ok` is the reply field shared with the browser
  resolveReply({ requestId: pushedCommand(push, call).requestId, ok: false, error });
}

export { createSink, failTo, pushedCommand, pushedRequestId, replyTo };
export type { PushMock };
