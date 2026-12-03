// Anthropic Claude provider (paid API credits).
import Anthropic from "@anthropic-ai/sdk";
import { AIError, parseJSONReply } from "./errors.js";

export const label = "Claude";
export const model = process.env.CLAUDE_MODEL || "claude-opus-5-5";

export function configured() {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

let client = null;

function friendlyError(err) {
  if (err instanceof Anthropic.AuthenticationError) {
    return new AIError("Claude rejected the API key. Check ANTHROPIC_API_KEY in backend/.env.");
  }
  if (err instanceof Anthropic.PermissionDeniedError) {
    return new AIError("This API key doesn't have access to the Claude model in use.");
  }
  if (err instanceof Anthropic.RateLimitError) {
    return new AIError("Claude is rate-limiting requests right now. Try again in a minute.");
  }
  if (err instanceof Anthropic.BadRequestError) {
    const detail = err.error?.error?.message || err.message;
    if (/credit balance/i.test(detail)) {
      return new AIError(
        "Your Anthropic account is out of credits. Add funds at console.anthropic.com (Plans & Billing), then use Retry AI."
      );
    }
    return new AIError(`Claude couldn't process this request: ${detail}`);
  }
  if (err instanceof Anthropic.APIConnectionError) {
    return new AIError("Couldn't reach the Claude API. Check your internet connection.");
  }
  if (err instanceof Anthropic.APIError) {
    return new AIError(`Claude API error (${err.status ?? "unknown"}). Try again shortly.`);
  }
  return new AIError(`AI processing failed: ${err.message}`);
}

/**
 * One request; returns the reply parsed against `schema`.
 * `image` is optional: { data: base64, mediaType }.
 */
export async function generateJSON({ system, text, image, schema, effort = "low" }) {
  client ??= new Anthropic();
  const content = image
    ? [
        { type: "image", source: { type: "base64", media_type: image.mediaType, data: image.data } },
        { type: "text", text },
      ]
    : text;

  let response;
  try {
    response = await client.beta.messages.create({
      model,
      max_tokens: 16000,
      // If a safety classifier declines, the API retries on Anthropic's recommended fallback model.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system,
      messages: [{ role: "user", content }],
      output_config: { effort, format: { type: "json_schema", schema } },
    });
  } catch (err) {
    throw friendlyError(err);
  }

  if (response.stop_reason === "refusal") throw new AIError("Claude declined to process this content.");
  if (response.stop_reason === "max_tokens") {
    throw new AIError("Claude's reply was cut off before it finished. Try again.");
  }
  const reply = response.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("");
  return parseJSONReply(reply, label);
}
