// Google Gemini provider (free tier via Google AI Studio).
import { ApiError, GoogleGenAI } from "@google/genai";
import { AIError, parseJSONReply } from "./errors.js";

export const label = "Gemini";

// Flash-Lite models answer in ~1-2s on the free tier; larger Flash models were
// timing out there. Free-tier quotas are per model, so when one model is
// rate-limited or overloaded we retry on the next.
const models = [
  process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  ...(process.env.GEMINI_FALLBACK_MODELS ?? "gemini-3.1-flash-lite").split(","),
]
  .map((m) => m.trim())
  .filter((m, i, all) => m && all.indexOf(m) === i);

export const model = models[0];

const REQUEST_TIMEOUT_MS = 45_000;

export function configured() {
  return Boolean(process.env.GEMINI_API_KEY);
}

let client = null;

/** Errors worth retrying on the next model: quota, overload, timeouts. */
function isRetryable(err) {
  if (err instanceof ApiError) return err.status === 429 || err.status >= 500;
  return err?.name === "AbortError" || err?.name === "TimeoutError";
}

function friendlyError(err) {
  if (err instanceof AIError) return err;
  if (err instanceof ApiError) {
    const message = err.message || "";
    if (err.status === 429) {
      return new AIError("Gemini's free-tier limit was reached. Wait a minute (or until tomorrow for the daily limit), then use Retry AI.");
    }
    if (/api key|API_KEY_INVALID|permission denied|unauthenticated/i.test(message) || err.status === 401 || err.status === 403) {
      return new AIError("Gemini rejected the API key. Check GEMINI_API_KEY in backend/.env.");
    }
    if (err.status === 404) {
      return new AIError("The Gemini model in use isn't available to this key. Set GEMINI_MODEL in backend/.env.");
    }
    if (err.status >= 500) return new AIError("Gemini is overloaded right now. Try again shortly.");
    return new AIError(`Gemini couldn't process this request (HTTP ${err.status}).`);
  }
  if (err?.name === "AbortError" || err?.name === "TimeoutError") {
    return new AIError("Gemini took too long to respond. Try again shortly.");
  }
  if (/fetch failed|ENOTFOUND|ECONNREFUSED|network/i.test(err?.message || "")) {
    return new AIError("Couldn't reach the Gemini API. Check your internet connection.");
  }
  return new AIError(`AI processing failed: ${err?.message || err}`);
}

const BLOCKED = new Set(["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "RECITATION", "IMAGE_SAFETY"]);

async function callModel(modelName, { system, text, image, schema }) {
  const parts = [];
  if (image) parts.push({ inlineData: { mimeType: image.mediaType, data: image.data } });
  parts.push({ text });

  const response = await client.models.generateContent({
    model: modelName,
    contents: [{ role: "user", parts }],
    config: {
      systemInstruction: system,
      responseMimeType: "application/json",
      responseJsonSchema: schema,
      maxOutputTokens: 8192,
    },
  });

  if (response.promptFeedback?.blockReason) {
    throw new AIError("Gemini declined to process this content.");
  }
  const finishReason = response.candidates?.[0]?.finishReason;
  if (BLOCKED.has(finishReason)) throw new AIError("Gemini declined to process this content.");
  if (finishReason === "MAX_TOKENS") throw new AIError("Gemini's reply was cut off before it finished. Try again.");
  if (!response.text) throw new AIError("Gemini returned an empty reply. Try again.");
  return parseJSONReply(response.text, label);
}

/**
 * One request; returns the reply parsed against `schema`.
 * `image` is optional: { data: base64, mediaType }.
 */
export async function generateJSON(request) {
  client ??= new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { timeout: REQUEST_TIMEOUT_MS },
  });

  let lastError;
  for (const modelName of models) {
    try {
      return await callModel(modelName, request);
    } catch (err) {
      lastError = err;
      if (!isRetryable(err)) break;
      console.warn(`Gemini ${modelName} unavailable (${err.status ?? err.name}); trying next model.`);
    }
  }
  throw friendlyError(lastError);
}
