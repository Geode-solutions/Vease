// Third party imports
import { beforeEach, describe, expect, test, vi } from "vitest";
import { createGateway } from "@ai-sdk/gateway";

// Local imports
import { getChatModel } from "@vease_server/utils/llm_model";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@ai-sdk/gateway"), () => ({
  // oxlint-disable-next-line no-unsafe-type-assertion -- mock only implements the `languageModel` member this codebase uses, not the full SDK provider shape
  createGateway: vi.fn<typeof createGateway>().mockReturnValue({
    languageModel: vi
      .fn<(modelId: string) => { modelId: string }>()
      .mockImplementation((modelId) => ({ modelId })),
  } as unknown as ReturnType<typeof createGateway>),
}));

describe("the getChatModel helper", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("uses the AI gateway with the default model and the request's key", () => {
    const model = getChatModel({ gatewayApiKey: "gateway-key" });

    expect(createGateway).toHaveBeenCalledWith({ apiKey: "gateway-key" });
    expect(model).toStrictEqual({ modelId: "openai/gpt-4o-mini" });
  });

  test("uses the requested gateway model when one is given", () => {
    const model = getChatModel({ model: "anthropic/claude", gatewayApiKey: "gateway-key" });

    expect(model).toStrictEqual({ modelId: "anthropic/claude" });
  });

  test.each([undefined, ""])("rejects a request whose AI Gateway key is %j", (gatewayApiKey) => {
    expect(() => getChatModel({ gatewayApiKey })).toThrow(
      "Missing AI Gateway key for this request",
    );
    expect(createGateway).not.toHaveBeenCalled();
  });
});
