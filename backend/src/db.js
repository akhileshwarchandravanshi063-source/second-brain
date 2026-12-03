// Structured storage (SQLite, built into Node) plus a vector table for semantic search.
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DATA_DIR } from "./paths.js";

fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(path.join(DATA_DIR, "vault.db"));
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS items (
    id            TEXT PRIMARY KEY,
    type          TEXT NOT NULL CHECK (type IN ('link', 'tweet', 'photo')),
    created_date  TEXT NOT NULL,
    title         TEXT,
    notes         TEXT,
    tags          TEXT NOT NULL DEFAULT '[]',   -- JSON array of strings
    -- links
    url           TEXT,
    summary       TEXT,
    content       TEXT,                         -- text extracted from the page
    -- tweets
    text          TEXT,
    author        TEXT,
    tweet_date    TEXT,
    tweet_url     TEXT,
    category      TEXT,
    -- photos
    image_file    TEXT,
    description   TEXT,
    -- AI enrichment state: pending | done | failed | skipped
    ai_status     TEXT NOT NULL DEFAULT 'pending',
    ai_error      TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_items_type_date ON items (type, created_date DESC);
  CREATE INDEX IF NOT EXISTS idx_items_date ON items (created_date DESC);

  -- One embedding per item (normalized float32 vector stored as a BLOB).
  CREATE TABLE IF NOT EXISTS embeddings (
    item_id  TEXT PRIMARY KEY REFERENCES items (id) ON DELETE CASCADE,
    model    TEXT NOT NULL,
    vector   BLOB NOT NULL
  );
`);

const COLUMNS = [
  "title", "notes", "tags", "url", "summary", "content", "text", "author",
  "tweet_date", "tweet_url", "category", "image_file", "description", "ai_status", "ai_error",
];

/** Converts a DB row into the JSON shape the frontend uses. */
export function toApi(row) {
  if (!row) return null;
  const { content, image_file, tags, ...rest } = row;
  return {
    ...rest,
    tags: JSON.parse(tags || "[]"),
    image_url: image_file ? `/uploads/${image_file}` : null,
  };
}

export function newId() {
  return crypto.randomUUID();
}

export function insertItem(item) {
  const row = { ...item, tags: JSON.stringify(item.tags ?? []) };
  const cols = ["id", "type", "created_date", ...COLUMNS.filter((c) => row[c] !== undefined)];
  db.prepare(
    `INSERT INTO items (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`
  ).run(...cols.map((c) => row[c] ?? null));
  return getRow(item.id);
}

export function updateItem(id, fields) {
  const row = { ...fields };
  if (row.tags) row.tags = JSON.stringify(row.tags);
  const cols = COLUMNS.filter((c) => row[c] !== undefined);
  if (cols.length === 0) return getRow(id);
  db.prepare(`UPDATE items SET ${cols.map((c) => `${c} = ?`).join(", ")} WHERE id = ?`)
    .run(...cols.map((c) => row[c] ?? null), id);
  return getRow(id);
}

export function getRow(id) {
  return db.prepare("SELECT * FROM items WHERE id = ?").get(id) ?? null;
}

export function listRows(type) {
  return type
    ? db.prepare("SELECT * FROM items WHERE type = ? ORDER BY created_date DESC").all(type)
    : db.prepare("SELECT * FROM items ORDER BY created_date DESC").all();
}

export function deleteRow(id) {
  return db.prepare("DELETE FROM items WHERE id = ?").run(id).changes > 0;
}

export function countRows() {
  return db.prepare("SELECT COUNT(*) AS n FROM items").get().n;
}

// --- Vectors -------------------------------------------------------------

export function saveEmbedding(itemId, model, vector) {
  const blob = Buffer.from(vector.buffer, vector.byteOffset, vector.byteLength);
  db.prepare(
    `INSERT INTO embeddings (item_id, model, vector) VALUES (?, ?, ?)
     ON CONFLICT (item_id) DO UPDATE SET model = excluded.model, vector = excluded.vector`
  ).run(itemId, model, blob);
}

/** Returns [{ item_id, vector: Float32Array }] for every embedded item made with `model`. */
export function allEmbeddings(model) {
  return db
    .prepare("SELECT item_id, vector FROM embeddings WHERE model = ?")
    .all(model)
    .map(({ item_id, vector }) => {
      const bytes = new Uint8Array(vector);
      // Copy into an aligned buffer before viewing it as float32.
      return { item_id, vector: new Float32Array(bytes.slice().buffer) };
    });
}

export function rowsMissingEmbedding(model) {
  return db
    .prepare(
      `SELECT i.* FROM items i
       LEFT JOIN embeddings e ON e.item_id = i.id AND e.model = ?
       WHERE e.item_id IS NULL`
    )
    .all(model);
}
