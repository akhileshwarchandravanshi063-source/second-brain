// Optional single-password protection. Enabled when APP_PASSWORD is set.
//
// Signing in sets an HttpOnly session cookie that holds an expiry time and an
// HMAC signature, so no server-side session store is needed. The signing key
// is derived from SESSION_SECRET (or a random per-process secret) together with
// APP_PASSWORD, so changing the password signs everyone out.
import crypto from "node:crypto";

const COOKIE_NAME = "sb_session";
const SESSION_DAYS = 30;
const SESSION_MS = SESSION_DAYS * 24 * 60 * 60 * 1000;

// Brute-force protection: failed attempts allowed per IP per window.
const MAX_FAILED_ATTEMPTS = 10;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;

export function authEnabled() {
  return Boolean(process.env.APP_PASSWORD);
}

// Without SESSION_SECRET, sessions last until the server restarts.
const processSecret = crypto.randomBytes(32);

function signingKey() {
  const secret = process.env.SESSION_SECRET || processSecret;
  return crypto.createHmac("sha256", secret).update(process.env.APP_PASSWORD || "").digest();
}

function sign(payload) {
  return crypto.createHmac("sha256", signingKey()).update(payload).digest("base64url");
}

function safeEqual(a, b) {
  const ha = crypto.createHash("sha256").update(String(a)).digest();
  const hb = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function makeToken() {
  const expires = Date.now() + SESSION_MS;
  return `${expires}.${sign(`v1.${expires}`)}`;
}

function validToken(token) {
  const [expires, signature] = String(token || "").split(".");
  if (!expires || !signature || !/^\d+$/.test(expires)) return false;
  if (Number(expires) < Date.now()) return false;
  return safeEqual(signature, sign(`v1.${expires}`));
}

function readCookie(req, name) {
  for (const part of (req.headers.cookie || "").split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

function setSessionCookie(req, res, value, maxAgeSeconds) {
  const attributes = [
    `${COOKIE_NAME}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (req.secure) attributes.push("Secure");
  res.setHeader("Set-Cookie", attributes.join("; "));
}

export function isAuthenticated(req) {
  return !authEnabled() || validToken(readCookie(req, COOKIE_NAME));
}

// --- Failed-attempt tracking ------------------------------------------------

const failedAttempts = new Map(); // ip -> { count, resetAt }

function attemptsFor(ip) {
  const now = Date.now();
  let entry = failedAttempts.get(ip);
  if (!entry || entry.resetAt < now) {
    entry = { count: 0, resetAt: now + ATTEMPT_WINDOW_MS };
    failedAttempts.set(ip, entry);
  }
  return entry;
}

setInterval(() => {
  const now = Date.now();
  for (const [ip, entry] of failedAttempts) if (entry.resetAt < now) failedAttempts.delete(ip);
}, ATTEMPT_WINDOW_MS).unref();

// --- Routes and middleware ----------------------------------------------------

/** GET /api/session -> { authRequired, authenticated } */
export function sessionHandler(req, res) {
  res.json({ authRequired: authEnabled(), authenticated: isAuthenticated(req) });
}

/** POST /api/login { password } */
export function loginHandler(req, res) {
  if (!authEnabled()) return res.json({ authenticated: true });

  const attempts = attemptsFor(req.ip);
  if (attempts.count >= MAX_FAILED_ATTEMPTS) {
    const minutes = Math.ceil((attempts.resetAt - Date.now()) / 60000);
    return res.status(429).json({ error: `Too many wrong attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.` });
  }

  const password = typeof req.body?.password === "string" ? req.body.password : "";
  if (!password || !safeEqual(password, process.env.APP_PASSWORD)) {
    attempts.count += 1;
    return res.status(401).json({ error: "Wrong password." });
  }

  failedAttempts.delete(req.ip);
  setSessionCookie(req, res, makeToken(), SESSION_MS / 1000);
  res.json({ authenticated: true });
}

/** POST /api/logout */
export function logoutHandler(req, res) {
  setSessionCookie(req, res, "", 0);
  res.json({ authenticated: false });
}

/** Blocks everything it's mounted on unless the request carries a valid session. */
export function requireAuth(req, res, next) {
  if (isAuthenticated(req)) return next();
  res.status(401).json({ error: "Please sign in." });
}
