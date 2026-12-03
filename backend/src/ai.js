// AI enrichment (summaries, tags, categories, image descriptions) and search
// re-ranking. The provider is Gemini (free tier) or Claude, chosen in .env.
import * as claude from "./providers/claude.js";
import * as gemini from "./providers/gemini.js";
import { AIError } from "./providers/errors.js";

export { AIError };

const PROVIDERS = { gemini, claude };

/** AI_PROVIDER wins; otherwise the first provider with a key set (Gemini first). */
function activeProvider() {
  const chosen = PROVIDERS[(process.env.AI_PROVIDER || "").toLowerCase()];
  if (chosen) return chosen.configured() ? chosen : null;
  return [gemini, claude].find((p) => p.configured()) ?? null;
}

export function aiConfigured() {
  return activeProvider() !== null;
}

/** { provider, model } for the health endpoint and logs. */
export function providerInfo() {
  const provider = activeProvider();
  return provider ? { provider: provider.label, model: provider.model } : { provider: null, model: null };
}

/**
 * Sends one request and returns the reply as JSON matching `schema`.
 * `image` is optional: { data: base64, mediaType }.
 */
async function askForJSON({ system, text, image, schema, effort = "low" }) {
  const provider = activeProvider();
  if (!provider) {
    throw new AIError(
      "No AI key configured. Add GEMINI_API_KEY (free) or ANTHROPIC_API_KEY to backend/.env and restart the server."
    );
  }
  return provider.generateJSON({ system, text, image, schema, effort });
}

const stringArray = { type: "array", items: { type: "string" } };

function cleanTags(tags, max) {
  const seen = new Set();
  return (tags || [])
    .map((t) => String(t).trim())
    .filter((t) => t && !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase()))
    .slice(0, max);
}

const ENRICH_SYSTEM = `You organize items saved to a personal knowledge base ("second brain").
Your metadata is used later to find items by meaning, so be specific and concrete:
name the actual people, organizations, products, places and ideas involved rather than generic labels.
Tags are short (1-3 words), Title Case, and mix specific entities with broader topics.`;

/** Link: title (if needed), 50-100 word summary, 5-8 tags. */
export async function enrichLink({ url, page, fetchError }) {
  const parts = [`URL: ${url}`];
  if (page) {
    if (page.siteName) parts.push(`Site: ${page.siteName}`);
    if (page.title) parts.push(`Page title: ${page.title}`);
    if (page.description) parts.push(`Meta description: ${page.description}`);
    parts.push(
      `Page content${page.truncated ? " (first part of a long page)" : ""}:\n<page_content>\n${page.text || "(no readable text found)"}\n</page_content>`
    );
  } else {
    parts.push(
      `The page could not be downloaded (${fetchError}). Work only from the URL itself and say so in the summary; do not invent details you can't infer from it.`
    );
  }
  parts.push(`Produce:
- title: the page's real title, cleaned of site-name clutter (or a clear descriptive title if it has none)
- summary: 50-100 words on what the content says and why it matters
- tags: 5-8 tags`);

  const result = await askForJSON({
    system: ENRICH_SYSTEM,
    text: parts.join("\n\n"),
    schema: {
      type: "object",
      properties: { title: { type: "string" }, summary: { type: "string" }, tags: stringArray },
      required: ["title", "summary", "tags"],
      additionalProperties: false,
    },
  });
  return { title: result.title.trim(), summary: result.summary.trim(), tags: cleanTags(result.tags, 8) };
}

/** Tweet: one category and 3-6 tags. */
export async function enrichTweet({ text, author, tweet_date }) {
  const result = await askForJSON({
    system: ENRICH_SYSTEM,
    text: `Tweet${author ? ` by @${author}` : ""}${tweet_date ? ` posted ${tweet_date}` : ""}:
<tweet>
${text}
</tweet>

Produce:
- category: one short category, such as Politics, Tech News, Business, Science, Inspiration, Humor, Sports, Culture, Personal, Health, Finance (use another if none fit)
- tags: 3-6 tags covering the specific subjects of the tweet`,
    schema: {
      type: "object",
      properties: { category: { type: "string" }, tags: stringArray },
      required: ["category", "tags"],
      additionalProperties: false,
    },
  });
  return { category: result.category.trim(), tags: cleanTags(result.tags, 6) };
}

/** Photo: detailed description, 3-6 tags, and a title if the user gave none. */
export async function enrichPhoto({ imageBase64, mediaType, title, notes }) {
  const context = [
    title && `The user titled this photo: "${title}".`,
    notes && `The user's notes: "${notes}".`,
  ].filter(Boolean);

  const result = await askForJSON({
    system: ENRICH_SYSTEM,
    image: { data: imageBase64, mediaType },
    text: `${context.join("\n")}

Describe this image so it can be found later by someone searching from memory.
Produce:
- title: a short descriptive title (4-8 words)
- description: 2-4 sentences covering the subject, setting, notable objects, any readable text, and the mood or purpose
- tags: 3-6 tags`.trim(),
    schema: {
      type: "object",
      properties: { title: { type: "string" }, description: { type: "string" }, tags: stringArray },
      required: ["title", "description", "tags"],
      additionalProperties: false,
    },
  });
  return {
    title: result.title.trim(),
    description: result.description.trim(),
    tags: cleanTags(result.tags, 6),
  };
}

function candidateLine(row) {
  const tags = JSON.parse(row.tags || "[]");
  const snippet = (row.summary || row.text || row.description || "").replace(/\s+/g, " ").slice(0, 400);
  return JSON.stringify({
    id: row.id,
    type: row.type,
    saved: row.created_date.slice(0, 10),
    title: row.title || undefined,
    author: row.author ? `@${row.author}` : undefined,
    posted: row.tweet_date || undefined,
    category: row.category || undefined,
    content: snippet || undefined,
    tags: tags.length ? tags : undefined,
    notes: row.notes ? row.notes.slice(0, 200) : undefined,
  });
}

/**
 * Picks the items that best answer `query` from `candidates` (already
 * pre-ranked by vector similarity) and explains each match.
 * Returns [{ id, reason }] in relevance order.
 */
export async function rerankSearch({ query, candidates, limit }) {
  const today = new Date().toISOString().slice(0, 10);
  const result = await askForJSON({
    system: `You are the search engine for a personal knowledge base of saved links, tweets and photos.
Match on meaning, not keywords: an item about "import taxes on metal" matches a query about "steel tariffs".
Honor explicit constraints in the query: content type ("tweets", "photos", "articles"), author, and time ("last week" is relative to today, ${today}; use the saved date unless the query is about when something was posted).
When the query says "or something similar", include closely related items too. Leave out items that are only loosely related.`,
    text: `Query: ${query}

Candidate items, one JSON object per line:
${candidates.map(candidateLine).join("\n")}

Return up to ${limit} matching items, most relevant first, each with a one-sentence reason it matches. Return an empty list if nothing genuinely matches.`,
    schema: {
      type: "object",
      properties: {
        results: {
          type: "array",
          items: {
            type: "object",
            properties: { id: { type: "string" }, reason: { type: "string" } },
            required: ["id", "reason"],
            additionalProperties: false,
          },
        },
      },
      required: ["results"],
      additionalProperties: false,
    },
  });

  const valid = new Set(candidates.map((c) => c.id));
  const seen = new Set();
  return result.results
    .filter((r) => valid.has(r.id) && !seen.has(r.id) && seen.add(r.id))
    .slice(0, limit);
}
