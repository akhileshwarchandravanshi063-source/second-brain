// Business logic: capture -> enrich (Claude) -> store (SQLite) -> index (vectors) -> search.
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import * as db from "./db.js";
import { AIError, aiConfigured, enrichLink, enrichPhoto, enrichTweet, rerankSearch } from "./ai.js";
import { EMBEDDING_MODEL, cosine, embed, embeddingText } from "./embeddings.js";
import { UserInputError, fetchPage, fetchTweet, parsePublicUrl } from "./extract.js";
import { UPLOADS_DIR } from "./paths.js";

await fs.mkdir(UPLOADS_DIR, { recursive: true });

const MAX_SEARCH_CANDIDATES = 60; // items sent to the AI for re-ranking in a large vault
const SMALL_VAULT = 150; // below this, the AI sees every item
const MIN_VECTOR_SCORE = 0.25; // vector-only fallback threshold

const trimOrNull = (v) => (typeof v === "string" && v.trim() ? v.trim() : null);

/** Records the outcome of an enrichment attempt in the shape stored on the item. */
function aiFailure(err) {
  if (!(err instanceof AIError)) console.error("Unexpected enrichment error:", err);
  return {
    ai_status: aiConfigured() ? "failed" : "skipped",
    ai_error: err instanceof AIError ? err.message : "AI processing failed unexpectedly.",
  };
}

/** Embeds an item for semantic search. Failures are logged, never fatal. */
async function indexItem(row) {
  try {
    db.saveEmbedding(row.id, EMBEDDING_MODEL, await embed(embeddingText(row)));
  } catch (err) {
    console.warn(`Could not embed item ${row.id}:`, err.message);
  }
}

/** Embeds any items that are missing a vector (e.g. after a model change). */
export async function backfillEmbeddings() {
  const rows = db.rowsMissingEmbedding(EMBEDDING_MODEL);
  for (const row of rows) await indexItem(row);
  if (rows.length) console.log(`Indexed ${rows.length} item(s) for semantic search.`);
}

// --- Links ----------------------------------------------------------------

/** "example.com/some/article" — a fallback title when nothing better is known. */
function readableUrl(url) {
  const pathPart = decodeURIComponent(url.pathname).replace(/\/$/, "");
  return `${url.hostname.replace(/^www\./, "")}${pathPart}`;
}

async function linkEnrichment(url, storedContent) {
  let page = null;
  let fetchError = null;
  if (storedContent) {
    page = { title: "", description: "", siteName: "", text: storedContent, truncated: false };
  } else {
    try {
      page = await fetchPage(url);
    } catch (err) {
      fetchError = err.name === "TimeoutError" ? "the site took too long to respond" : err.message;
    }
  }

  const fields = { content: page?.text || null };
  try {
    Object.assign(fields, await enrichLink({ url: url.toString(), page, fetchError }), {
      ai_status: "done",
      ai_error: null,
    });
  } catch (err) {
    Object.assign(fields, aiFailure(err), {
      title: page?.title || readableUrl(url),
      summary: page?.description || null,
    });
  }
  return fields;
}

export async function createLink({ url, notes }) {
  const parsed = parsePublicUrl(url);
  const fields = await linkEnrichment(parsed);
  const row = db.insertItem({
    id: db.newId(),
    type: "link",
    created_date: new Date().toISOString(),
    url: parsed.toString(),
    notes: trimOrNull(notes),
    tags: [],
    ...fields,
  });
  await indexItem(row);
  return row;
}

// --- Tweets ---------------------------------------------------------------

export async function createTweet({ text, author, tweet_date, tweet_url, notes }) {
  let tweet = {
    text: trimOrNull(text),
    author: trimOrNull(author)?.replace(/^@/, "") ?? null,
    tweet_date: trimOrNull(tweet_date),
    tweet_url: trimOrNull(tweet_url),
  };
  if (tweet.tweet_url) tweet.tweet_url = parsePublicUrl(tweet.tweet_url).toString();

  // Only a link was pasted: look the tweet up to get its text, author and date.
  if (tweet.tweet_url && (!tweet.text || !tweet.author || !tweet.tweet_date)) {
    try {
      const fetched = await fetchTweet(tweet.tweet_url);
      tweet = {
        ...tweet,
        text: tweet.text || fetched.text || null,
        author: tweet.author || fetched.author || null,
        tweet_date: tweet.tweet_date || fetched.tweet_date || null,
      };
    } catch (err) {
      if (!tweet.text) {
        throw new UserInputError(`Couldn't load that tweet (${err.message}). Paste its text instead.`);
      }
    }
  }
  if (!tweet.text) throw new UserInputError("Paste the tweet's text or a link to the tweet.");

  let fields;
  try {
    fields = { ...(await enrichTweet(tweet)), ai_status: "done", ai_error: null };
  } catch (err) {
    fields = aiFailure(err);
  }

  const row = db.insertItem({
    id: db.newId(),
    type: "tweet",
    created_date: new Date().toISOString(),
    notes: trimOrNull(notes),
    tags: [],
    ...tweet,
    ...fields,
  });
  await indexItem(row);
  return row;
}

// --- Photos ---------------------------------------------------------------

const BROWSER_FORMATS = { jpeg: "jpg", png: "png", webp: "webp", gif: "gif", avif: "avif" };

/** Shrinks an image to a size vision models handle well and returns base64 JPEG. */
async function imageForClaude(input) {
  const buffer = await sharp(input)
    .rotate()
    .resize({ width: 1568, height: 1568, fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 85 })
    .toBuffer();
  return { imageBase64: buffer.toString("base64"), mediaType: "image/jpeg" };
}

async function photoEnrichment(imageInput, { title, notes }) {
  try {
    const result = await enrichPhoto({ ...(await imageForClaude(imageInput)), title, notes });
    return {
      title: title || result.title,
      description: result.description,
      tags: result.tags,
      ai_status: "done",
      ai_error: null,
    };
  } catch (err) {
    return { ...aiFailure(err), title };
  }
}

export async function createPhoto({ file, title, notes }) {
  if (!file) throw new UserInputError("Choose a photo to upload.");

  let metadata;
  try {
    metadata = await sharp(file.buffer).metadata();
  } catch {
    throw new UserInputError("That file isn't an image format this app can read (try JPEG, PNG, WebP or GIF).");
  }

  const id = db.newId();
  // Keep browser-friendly formats as-is; convert anything else (e.g. TIFF) to JPEG.
  const ext = BROWSER_FORMATS[metadata.format];
  const imageFile = `${id}.${ext || "jpg"}`;
  const stored = ext ? file.buffer : await sharp(file.buffer).rotate().jpeg({ quality: 90 }).toBuffer();
  await fs.writeFile(path.join(UPLOADS_DIR, imageFile), stored);

  const cleanTitle = trimOrNull(title);
  const cleanNotes = trimOrNull(notes);
  try {
    const fields = await photoEnrichment(file.buffer, { title: cleanTitle, notes: cleanNotes });
    const row = db.insertItem({
      id,
      type: "photo",
      created_date: new Date().toISOString(),
      image_file: imageFile,
      notes: cleanNotes,
      tags: [],
      ...fields,
      title: fields.title || file.originalname?.replace(/\.[^.]+$/, "") || "Photo",
    });
    await indexItem(row);
    return row;
  } catch (err) {
    await fs.rm(path.join(UPLOADS_DIR, imageFile), { force: true });
    throw err;
  }
}

// --- Retry, delete, search ------------------------------------------------

/** Re-runs AI enrichment for an item (e.g. one saved before the API key was set). */
export async function reEnrich(id) {
  const row = db.getRow(id);
  if (!row) return null;

  let fields;
  if (row.type === "link") {
    fields = await linkEnrichment(new URL(row.url), row.content);
  } else if (row.type === "tweet") {
    try {
      fields = { ...(await enrichTweet(row)), ai_status: "done", ai_error: null };
    } catch (err) {
      fields = aiFailure(err);
    }
  } else {
    const image = await fs.readFile(path.join(UPLOADS_DIR, row.image_file));
    fields = await photoEnrichment(image, { title: row.title, notes: row.notes });
  }

  // Don't wipe existing metadata when the retry fails.
  if (fields.ai_status !== "done") {
    fields = { ai_status: fields.ai_status, ai_error: fields.ai_error };
  }
  const updated = db.updateItem(id, fields);
  await indexItem(updated);
  return updated;
}

export async function deleteItem(id) {
  const row = db.getRow(id);
  if (!row) return false;
  db.deleteRow(id); // the embedding is removed by ON DELETE CASCADE
  if (row.image_file) {
    await fs.rm(path.join(UPLOADS_DIR, row.image_file), { force: true });
  }
  return true;
}

/**
 * Semantic search: vector similarity narrows the field, then the AI model picks
 * and explains the best matches. Falls back to vector-only ranking without AI.
 */
export async function search(query, { type, limit = 5 } = {}) {
  const rows = db.listRows(type);
  if (rows.length === 0) return { results: [], mode: "empty" };

  let scored = null;
  try {
    const queryVector = await embed(query);
    const vectors = new Map(db.allEmbeddings(EMBEDDING_MODEL).map((e) => [e.item_id, e.vector]));
    scored = rows
      .map((row) => ({ row, score: vectors.has(row.id) ? cosine(queryVector, vectors.get(row.id)) : 0 }))
      .sort((a, b) => b.score - a.score);
  } catch (err) {
    console.warn("Vector search unavailable:", err.message);
  }

  let warning = null;
  if (aiConfigured()) {
    const ordered = scored ? scored.map((s) => s.row) : rows;
    const candidates = rows.length <= SMALL_VAULT ? ordered : ordered.slice(0, MAX_SEARCH_CANDIDATES);
    try {
      const picks = await rerankSearch({ query, candidates, limit });
      const byId = new Map(rows.map((r) => [r.id, r]));
      const scores = new Map((scored || []).map((s) => [s.row.id, s.score]));
      return {
        mode: "ai",
        results: picks.map((p) => ({ item: byId.get(p.id), reason: p.reason, score: scores.get(p.id) ?? null })),
      };
    } catch (err) {
      warning = `${err instanceof AIError ? err.message : "AI search failed."} Showing similarity matches instead.`;
    }
  } else {
    warning = "AI isn't configured, so results are ranked by similarity only.";
  }

  if (scored) {
    return {
      mode: "vector",
      warning,
      results: scored
        .filter((s) => s.score >= MIN_VECTOR_SCORE)
        .slice(0, limit)
        .map((s) => ({ item: s.row, reason: null, score: s.score })),
    };
  }

  // Last resort: plain keyword matching.
  const words = query.toLowerCase().split(/\W+/).filter((w) => w.length > 2);
  return {
    mode: "keyword",
    warning,
    results: rows
      .map((row) => {
        const haystack = embeddingText(row).toLowerCase();
        return { row, hits: words.filter((w) => haystack.includes(w)).length };
      })
      .filter((r) => r.hits > 0)
      .sort((a, b) => b.hits - a.hits)
      .slice(0, limit)
      .map((r) => ({ item: r.row, reason: null, score: null })),
  };
}
