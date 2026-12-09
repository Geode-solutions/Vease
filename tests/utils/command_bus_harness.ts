// Third party imports
import { type Mock, vi } from "vitest";

// Local imports
import type { ControllerCommand } from "@vease_server/utils/command_bus";

type PushMock = Mock<(message: string) => void>;

// A subscriber of the command bus, recording the messages pushed to it
function createSink(): PushMock {
  return vi.fn<(message: string) => void>();
}

function pushedCommand(push: PushMock, call = 0): ControllerCommand {
  const [message] = push.mock.calls[call] ?? [];
  const command: unknown = JSON.parse(message ?? "{}");
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the bus pushes the JSON of a ControllerCommand
  return command as ControllerCommand;
}

function pushedRequestId(push: PushMock): string {
  return pushedCommand(push).requestId;
}

export { createSink, pushedCommand, pushedRequestId };
