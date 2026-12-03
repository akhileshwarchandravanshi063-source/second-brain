/** An AI failure with a message that is safe and useful to show the user. */
export class AIError extends Error {}

/** Parses a model's JSON reply, turning a malformed reply into an AIError. */
export function parseJSONReply(text, providerLabel) {
  try {
    return JSON.parse(text);
  } catch {
    throw new AIError(`${providerLabel} returned an unexpected response format. Try again.`);
  }
}
