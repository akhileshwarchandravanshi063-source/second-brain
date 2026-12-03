// REST API for the AI Second Brain.
import fs from "node:fs";
import path from "node:path";
import express from "express";
import multer from "multer";
import * as db from "./db.js";
import * as vault from "./vault.js";
import { aiConfigured, providerInfo } from "./ai.js";
import { EMBEDDING_MODEL, warmUpEmbeddings } from "./embeddings.js";
import { UserInputError } from "./extract.js";
import { authEnabled, loginHandler, logoutHandler, requireAuth, sessionHandler } from "./auth.js";
import { FRONTEND_DIST, UPLOADS_DIR } from "./paths.js";

const PORT = Number(process.env.PORT) || 3001;
const TYPES = new Set(["link", "tweet", "photo"]);

const app = express();
// Behind a hosting proxy (Render etc.): trust it for the client IP and HTTPS detection.
app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(express.json({ limit: "1mb" }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) =>
    file.mimetype.startsWith("image/")
      ? cb(null, true)
      : cb(new UserInputError("Only image files can be uploaded.")),
});

// Wraps async handlers so thrown errors reach the error middleware.
const route = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const send = (res, row, status = 200) => res.status(status).json(db.toApi(row));

// --- Public routes (no sign-in needed) ---
app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    ai: aiConfigured(),
    ...providerInfo(),
    embeddingModel: EMBEDDING_MODEL,
  });
});
app.get("/api/session", sessionHandler);
app.post("/api/login", loginHandler);
app.post("/api/logout", logoutHandler);

// --- Everything below needs a session when APP_PASSWORD is set ---
// (the vault API and the uploaded photos; the page itself stays public so it can show the sign-in form)
app.use(["/api", "/uploads"], requireAuth);

app.get("/api/items", (req, res) => {
  const type = TYPES.has(req.query.type) ? req.query.type : undefined;
  res.json(db.listRows(type).map(db.toApi));
});

app.get("/api/items/:id", (req, res) => {
  const row = db.getRow(req.params.id);
  if (!row) return res.status(404).json({ error: "Item not found." });
  send(res, row);
});

app.post("/api/links", route(async (req, res) => {
  send(res, await vault.createLink(req.body ?? {}), 201);
}));

app.post("/api/tweets", route(async (req, res) => {
  send(res, await vault.createTweet(req.body ?? {}), 201);
}));

app.post("/api/photos", upload.single("file"), route(async (req, res) => {
  send(res, await vault.createPhoto({ file: req.file, title: req.body?.title, notes: req.body?.notes }), 201);
}));

app.post("/api/items/:id/enrich", route(async (req, res) => {
  const row = await vault.reEnrich(req.params.id);
  if (!row) return res.status(404).json({ error: "Item not found." });
  send(res, row);
}));

app.delete("/api/items/:id", route(async (req, res) => {
  if (!(await vault.deleteItem(req.params.id))) {
    return res.status(404).json({ error: "Item not found." });
  }
  res.status(204).end();
}));

app.post("/api/search", route(async (req, res) => {
  const query = typeof req.body?.query === "string" ? req.body.query.trim() : "";
  if (!query) throw new UserInputError("Type something to search for.");
  const type = TYPES.has(req.body.type) ? req.body.type : undefined;
  const { results, mode, warning } = await vault.search(query, { type, limit: 5 });
  res.json({
    mode,
    warning: warning ?? null,
    results: results.map((r) => ({ ...r, item: db.toApi(r.item) })),
  });
}));

app.use("/api", (_req, res) => res.status(404).json({ error: "Unknown API route." }));

app.use(
  "/uploads",
  express.static(UPLOADS_DIR, {
    // Photos are private: let the browser cache them, but never shared caches.
    setHeaders: (res) => res.setHeader("Cache-Control", "private, max-age=604800, immutable"),
  })
);

// Serve the built frontend (npm run build in ../frontend) when it exists.
if (fs.existsSync(FRONTEND_DIST)) {
  app.use(express.static(FRONTEND_DIST));
  app.get(/^\/(?!api|uploads).*/, (_req, res) => res.sendFile(path.join(FRONTEND_DIST, "index.html")));
}

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err instanceof UserInputError) return res.status(400).json({ error: err.message });
  if (err instanceof multer.MulterError) {
    const message = err.code === "LIMIT_FILE_SIZE" ? "That image is larger than 20 MB." : err.message;
    return res.status(400).json({ error: message });
  }
  console.error(err);
  res.status(500).json({ error: "Something went wrong on the server." });
});

app.listen(PORT, () => {
  console.log(`Second Brain API on http://localhost:${PORT}`);
  console.log(
    authEnabled()
      ? "Password protection on (APP_PASSWORD is set)"
      : "Password protection OFF: anyone who can reach this server can use it. Set APP_PASSWORD to require a password."
  );
  const { provider, model } = providerInfo();
  console.log(
    provider
      ? `AI enrichment on: ${provider} (${model})`
      : "AI enrichment OFF: add GEMINI_API_KEY (free) or ANTHROPIC_API_KEY to backend/.env and restart"
  );
  warmUpEmbeddings().then(() => vault.backfillEmbeddings());
});
