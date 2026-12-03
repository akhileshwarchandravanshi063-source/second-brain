// Client for the Second Brain backend (see ../backend). In development Vite
// proxies /api and /uploads to the backend on port 3001.

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`/api${path}`, options);
  } catch {
    throw new Error("Can't reach the server. Is the backend running? (cd backend && npm run dev)");
  }
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed (HTTP ${response.status}).`);
  }
  return data;
}

const postJson = (path, body) =>
  request(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

export const vaultApi = {
  /** { ok, ai, model, embeddingModel, items } */
  health: () => request("/health"),

  listItems: (type) => request(type ? `/items?type=${encodeURIComponent(type)}` : "/items"),
  getItem: (id) => request(`/items/${encodeURIComponent(id)}`),

  createLink: ({ url, notes }) => postJson("/links", { url, notes }),
  createTweet: (tweet) => postJson("/tweets", tweet),
  createPhoto: ({ file, title, notes }) => {
    const form = new FormData();
    form.append("file", file);
    if (title) form.append("title", title);
    if (notes) form.append("notes", notes);
    return request("/photos", { method: "POST", body: form });
  },

  /** Re-runs AI enrichment for an item (e.g. one saved before the API key was set). */
  reEnrich: (id) => request(`/items/${encodeURIComponent(id)}/enrich`, { method: "POST" }),
  deleteItem: (id) => request(`/items/${encodeURIComponent(id)}`, { method: "DELETE" }),

  /** Returns { mode, warning, results: [{ item, reason, score }] } */
  search: (query) => postJson("/search", { query }),
};

export default vaultApi;
