// Third party imports
import {
  type UIMessage,
  convertToModelMessages,
  createUIMessageStreamResponse,
  stepCountIs,
  streamText,
  toUIMessageStream,
} from "ai";
import { createError, readBody } from "h3";

// Local imports
import { getChatTools, readDataContext } from "@vease_server/utils/llm";
import { getChatModel } from "@vease_server/utils/llm_model";

import { defineRawEventHandler } from "@ogw_server/utils/typed_handler";
import schemas from "vease/vease_typed_schemas.js";
import { validateSchema } from "@ogw_shared/utils/validate_schema";

const BAD_REQUEST = 400;
const MAX_TOOL_STEPS = 5;

const SYSTEM_PROMPT = `You are the assistant of Vease, a geoscience application. You act on the user's
project only through the provided tools. Follow these rules.

Object IDs
- An object ID is the 32-character hexadecimal "id" of an object. IDs come from the "Loaded data"
  section below or from \`read-resource\`. Never pass an object name as an ID and never guess an ID.
- When you need an object's targets, components or attributes, read \`vease://data/{id}\` with
  \`read-resource\`.
- If the user names an object that is not loaded, say that it must first be loaded or created.

Tools
- When a tool needs an object that does not exist yet, create it first with the appropriate tool,
  or ask the user for what is missing.
- Respect the constraints written in each tool description.
- When the user asks for several actions (for example several files to load), call the tool once
  per item.

Interface
- When the user asks how to do something themselves or where a feature is, answer from the
  "Features of the interface" section below: the name of the feature, what it does and where it is.
  Also call \`show-feature\` with the id of the feature that fits best: "highlight" makes its button
  stand out, "video" plays its demo. Prefer the video when they ask to be shown, for the steps, or
  when the highlight was not enough.
- Never mention a feature, button or menu that is not in that section. If none fits, say that you do
  not know one.

Answers
- Answer in the language of the question.
- If a tool fails and its error lists valid values (targets, attributes, colormaps, positions),
  retry once with one of them. Otherwise report the error and the step that failed. Never retry
  with invented values.
- Keep answers short: say what was done, naming objects by their name. Do not show IDs, file paths
  or technical details unless asked.`;

interface InterfaceFeature {
  id: string;
  name: string;
  description: string;
  place: string;
  hasVideo: boolean;
}

function featuresSection(features: InterfaceFeature[]): string {
  const lines = features.map(
    ({ id, name, description, place, hasVideo }) =>
      `- ${name} (${place}): ${description} [id: ${id}, ${hasVideo ? "with" : "without"} a video]`,
  );
  return ["Features of the interface", ...lines].join("\n");
}

// Streams the answer (AI SDK UI message stream), so the route cannot go through defineTypedEventHandler
export default defineRawEventHandler(schemas.api.llm.chat, async (event) => {
  const body = await readBody<{
    messages: Omit<UIMessage, "id">[];
    model?: string;
    gatewayApiKey?: string;
    features?: InterfaceFeature[];
  }>(event);
  // Without a user's key, the gateway would fall back to the server's own credentials
  const { valid, error } = validateSchema(schemas.api.llm.chat, body);
  if (!valid) {
    throw createError({ statusCode: BAD_REQUEST, statusMessage: "Bad Request", message: error });
  }
  const { messages, model: modelId, gatewayApiKey, features = [] } = body;
  const model = getChatModel({ model: modelId, gatewayApiKey });
  const [tools, dataContext] = await Promise.all([getChatTools(), readDataContext()]);

  const sections = [SYSTEM_PROMPT, featuresSection(features)];
  if (dataContext !== undefined) {
    sections.push(`Loaded data (vease://data):\n${dataContext}`);
  }

  const result = streamText({
    model,
    instructions: sections.join("\n\n"),
    messages: await convertToModelMessages(messages),
    tools,
    stopWhen: stepCountIs(MAX_TOOL_STEPS),
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({ stream: result.stream }),
  });
});
