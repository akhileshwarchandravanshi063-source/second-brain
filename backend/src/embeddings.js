// Local embedding model (runs on this machine, no API key needed).
// all-MiniLM-L6-v2 produces 384-dim vectors; first use downloads it (~23 MB).
import { pipeline, env } from "@huggingface/transformers";
import { MODEL_CACHE_DIR } from "./paths.js";

env.cacheDir = MODEL_CACHE_DIR;

export const EMBEDDING_MODEL = "Xenova/all-MiniLM-L6-v2";

let extractorPromise = null;

function getExtractor() {
  extractorPromise ??= pipeline("feature-extraction", EMBEDDING_MODEL, { dtype: "q8" }).catch((err) => {
    extractorPromise = null; // allow a retry later (e.g. after a network hiccup)
    throw err;
  });
  return extractorPromise;
}

/** Loads the model in the background so the first save/search isn't slow. */
export function warmUpEmbeddings() {
  return getExtractor().then(
    () => console.log(`Embedding model ready (${EMBEDDING_MODEL})`),
    (err) => console.warn("Embedding model failed to load:", err.message)
  );
}

/** Returns a normalized Float32Array embedding for `text`. */
export async function embed(text) {
  const extractor = await getExtractor();
  const output = await extractor(text, { pooling: "mean", normalize: true });
  return new Float32Array(output.data);
}

/** Cosine similarity of two normalized vectors. */
export function cosine(a, b) {
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  return dot;
}

/** The text we embed for an item: everything that describes what it's about. */
export function embeddingText(row) {
  const tags = JSON.parse(row.tags || "[]");
  return [
    row.type,
    row.title,
    row.category && `Category: ${row.category}`,
    row.author && `By @${row.author}`,
    row.summary,
    row.text,
    row.description,
    tags.length && `Tags: ${tags.join(", ")}`,
    row.notes && `Notes: ${row.notes}`,
  ]
    .filter(Boolean)
    .join("\n");
}
