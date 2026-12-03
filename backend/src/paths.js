import path from "node:path";
import { fileURLToPath } from "node:url";

export const BACKEND_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// Overridable so a second copy (e.g. for testing) can use separate storage.
export const DATA_DIR = process.env.DATA_DIR || path.join(BACKEND_ROOT, "data");
export const UPLOADS_DIR = process.env.UPLOADS_DIR || path.join(BACKEND_ROOT, "uploads");
export const MODEL_CACHE_DIR = path.join(BACKEND_ROOT, ".model-cache");
export const FRONTEND_DIST = path.resolve(BACKEND_ROOT, "..", "frontend", "dist");
