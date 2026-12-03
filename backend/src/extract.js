// Fetching content from the web: article text for links, tweet text via oEmbed.
import { parseHTML } from "linkedom";
import { Readability } from "@mozilla/readability";

const FETCH_TIMEOUT_MS = 12_000;
const MAX_HTML_BYTES = 3_000_000;
// Enough for a long article; keeps a single enrichment request at a sensible size.
export const MAX_CONTENT_CHARS = 60_000;

const BROWSER_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
};

export class UserInputError extends Error {}

/** Validates a user-supplied URL and refuses obviously local/private hosts. */
export function parsePublicUrl(raw) {
  let url;
  try {
    url = new URL(String(raw).trim());
  } catch {
    throw new UserInputError("That doesn't look like a valid URL.");
  }
  if (!["http:", "https:"].includes(url.protocol)) {
    throw new UserInputError("Only http and https links can be saved.");
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host.endsWith(".local") ||
    host === "::1" ||
    /^(127|10|0)\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  ) {
    throw new UserInputError("Links to local or private network addresses can't be fetched.");
  }
  return url;
}

const clean = (s) => (s || "").replace(/\s+/g, " ").trim();

async function readCapped(response, maxBytes) {
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  while (total < maxBytes) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.length;
  }
  reader.cancel().catch(() => {});
  return new TextDecoder().decode(Buffer.concat(chunks).subarray(0, maxBytes));
}

/**
 * Downloads a page and extracts its main readable content.
 * Returns { title, description, siteName, text, truncated }.
 */
export async function fetchPage(url) {
  const response = await fetch(url, {
    headers: BROWSER_HEADERS,
    redirect: "follow",
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`The site responded with HTTP ${response.status}.`);

  const contentType = response.headers.get("content-type") || "";
  if (!/html|xml|text\/plain/i.test(contentType)) {
    response.body?.cancel().catch(() => {});
    throw new Error(`The link points to ${contentType || "a non-HTML file"}, not a web page.`);
  }

  const html = await readCapped(response, MAX_HTML_BYTES);
  if (/text\/plain/i.test(contentType)) {
    const text = clean(html);
    return { title: "", description: "", siteName: "", text: text.slice(0, MAX_CONTENT_CHARS), truncated: text.length > MAX_CONTENT_CHARS };
  }

  const { document } = parseHTML(html);
  const meta = (selector) => clean(document.querySelector(selector)?.getAttribute("content"));
  const title = meta('meta[property="og:title"]') || clean(document.querySelector("title")?.textContent);
  const description = meta('meta[name="description"]') || meta('meta[property="og:description"]');
  const siteName = meta('meta[property="og:site_name"]');

  let text = "";
  try {
    const article = new Readability(document).parse();
    text = clean(article?.textContent);
  } catch {
    // Readability can fail on unusual markup; fall back to the raw body text below.
  }
  if (text.length < 200) {
    const { document: fresh } = parseHTML(html);
    fresh.querySelectorAll("script, style, noscript, svg, nav, footer, header").forEach((el) => el.remove());
    text = clean(fresh.body?.textContent);
  }

  return {
    title,
    description,
    siteName,
    text: text.slice(0, MAX_CONTENT_CHARS),
    truncated: text.length > MAX_CONTENT_CHARS,
  };
}

/**
 * Looks up a tweet through X/Twitter's public oEmbed endpoint (no API key needed).
 * Returns { text, author, tweet_date } or throws.
 */
export async function fetchTweet(tweetUrl) {
  const endpoint = new URL("https://publish.twitter.com/oembed");
  endpoint.searchParams.set("url", tweetUrl.toString().replace("://x.com/", "://twitter.com/"));
  endpoint.searchParams.set("omit_script", "true");

  const response = await fetch(endpoint, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`Tweet lookup failed (HTTP ${response.status}).`);
  const data = await response.json();

  const { document } = parseHTML(`<div>${data.html}</div>`);
  const paragraph = document.querySelector("blockquote p");
  // Turn <br> into newlines so multi-line tweets keep their shape.
  paragraph?.querySelectorAll("br").forEach((br) => br.replaceWith("\n"));
  const text = (paragraph?.textContent || "").trim();

  const handle = (data.author_url || "").split("/").filter(Boolean).pop() || data.author_name || "";
  const links = document.querySelectorAll("blockquote a");
  const dateText = links.length ? links[links.length - 1].textContent : "";
  const parsedDate = dateText ? new Date(dateText) : null;

  return {
    text,
    author: handle,
    tweet_date: parsedDate && !isNaN(parsedDate) ? parsedDate.toISOString().slice(0, 10) : "",
  };
}
