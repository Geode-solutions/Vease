// Third party imports
import type { LanguageModelV4 } from "@ai-sdk/provider";
import { createGateway } from "@ai-sdk/gateway";

const LOOPBACK_HOST = "127.0.0.1";
const DEFAULT_GATEWAY_MODEL = "openai/gpt-4o-mini";

function getChatModel({
  model,
  gatewayApiKey,
}: {
  model?: string;
  gatewayApiKey?: string;
}): LanguageModelV4 {
  // Without a key, the gateway would fall back to the server's own credentials
  if (gatewayApiKey === undefined || gatewayApiKey === "") {
    throw new Error("Missing AI Gateway key for this request");
  }
  const provider = createGateway({ apiKey: gatewayApiKey });
  return provider.languageModel(model ?? DEFAULT_GATEWAY_MODEL);
}

export { LOOPBACK_HOST, getChatModel };
