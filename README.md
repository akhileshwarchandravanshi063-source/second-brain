# AI Second Brain

Save links, tweets and photos. An AI model (Google Gemini on its free tier, or Claude)
writes summaries, tags, categories and image descriptions, and you can search everything
in plain language
("tweets about steel tariffs, or something similar").

## Setup

Requires Node.js 22.13 or newer (for the built-in SQLite module).

```bash
# 1. Backend
cd backend
npm install
cp .env.example .env        # then paste your key into GEMINI_API_KEY
npm run dev                 # http://localhost:3001

# 2. Frontend (second terminal)
cd frontend
npm install
npm run dev                 # open the URL it prints (usually http://localhost:5173)
```

Get a free Gemini key at https://aistudio.google.com (Get API key). To use Claude
instead, set `ANTHROPIC_API_KEY` (needs prepaid credits from
https://console.anthropic.com) and `AI_PROVIDER=claude`. Without any key the app still
works: items are saved and searchable by similarity, just without AI summaries and tags.
Use **Retry AI** on an item to process it after you add a key.

To run as a single app, `npm run build` in `frontend/`, then `npm start` in `backend/`
and open http://localhost:3001.

## Password protection

Set `APP_PASSWORD` to require a password (do this on any public server). Everything
except the sign-in page is locked: the vault API, search, and the photo files. A sign-in
lasts 30 days in that browser, and 10 wrong attempts from one address block sign-in for
15 minutes. Also set `SESSION_SECRET` to a long random string (`openssl rand -hex 32`)
so sign-ins survive server restarts. Changing `APP_PASSWORD` signs everyone out.

## How it works

| Part | What it does |
|---|---|
| **Capture** | Links are downloaded and their main article text extracted. A tweet can be pasted as text or as just its link (text, author and date are looked up). Photos are stored in `backend/uploads/`. |
| **Enrichment** (Gemini `gemini-3.5-flash-lite` by default, falling back to `gemini-3.1-flash-lite`; or Claude `claude-opus-5-5`) | Links: title, 50-100 word summary, 5-8 tags. Tweets: category and tags. Photos: title, detailed description and tags. |
| **Storage** | SQLite (`backend/data/vault.db`, built into Node) holds the items. Each item also gets a 384-dimension embedding from a small model that runs locally (`all-MiniLM-L6-v2`, downloaded once to `backend/.model-cache/`). |
| **Search** | The query is embedded and compared with every item (vector similarity), then the AI model reads the best candidates, picks the top 5 and says why each one matches. It understands type and time ("photos from last week"). Without AI, results are ranked by similarity alone. |

## API

| Method | Path | Body |
|---|---|---|
| GET | `/api/items?type=link\|tweet\|photo` | |
| GET | `/api/items/:id` | |
| POST | `/api/links` | `{ url, notes? }` |
| POST | `/api/tweets` | `{ text?, tweet_url?, author?, tweet_date?, notes? }`: text or tweet_url required |
| POST | `/api/photos` | multipart: `file`, `title?`, `notes?` |
| POST | `/api/items/:id/enrich` | Re-runs AI enrichment |
| DELETE | `/api/items/:id` | Also deletes the photo file and its embedding |
| POST | `/api/search` | `{ query }` returns `{ mode, warning, results: [{ item, reason, score }] }` |
| GET | `/api/health` | Shows which AI provider and model are in use (public) |
| GET | `/api/session` | `{ authRequired, authenticated }` (public) |
| POST | `/api/login` | `{ password }` sets the session cookie (public) |
| POST | `/api/logout` | Clears the session cookie |

## Costs and limits

Each saved item makes one AI request, and each search makes one. On Gemini's free tier
that costs nothing, but there are per-minute and per-day request limits (see your
project's limits in Google AI Studio). When a limit is hit, the item is still saved and
you can use **Retry AI** later. Google's free-tier terms allow your content to be used to
improve their products; use Claude or a paid Gemini tier if that matters to you.

On Claude, each request costs a few cents with `claude-opus-5-5`. Searches send short
descriptions of up to 150 items, so they cost more as the vault grows.
