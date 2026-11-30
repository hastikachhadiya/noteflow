# NoteFlow

A local-first note tracking app: a vanilla HTML/JS client (`legacy/`) and an
Express + MongoDB API (`server/`). The API is the contract the upcoming React
client will use.

## Quick start

```bash
npm run install:all   # first time only
npm run dev           # frontend + API together
```

- Frontend → http://localhost:3210
- API → http://localhost:5000/api/health

`npm run dev` starts both processes. The API reads `server/.env`; without a
`MONGODB_URI` it can fall back to a throwaway in-memory MongoDB
(`USE_MEMORY_DB=true`).

Demo account after seeding: `demo@noteflow.app` / `Demo!Pass123`.

## Database

MongoDB Atlas is configured in `server/.env` (not committed). The schema is
created explicitly — collections, JSON-Schema validation and indexes:

```bash
cd server
npm run db:init    # create/update collections + indexes (idempotent)
npm run db:seed    # optional demo data (idempotent)
```

| Collection | Purpose |
| --- | --- |
| `users` | accounts (bcrypt hash, unique email) |
| `notes` | notes with status, tags, colour, due date, reminder, trash/archive |
| `noteversions` | last-25 snapshots per note |
| `plannertasks` | daily planner items (`date` = YYYY-MM-DD) |
| `attachments` | file metadata + binary, linked to a note |
| `settings` | per-user preferences (theme, language, motion, AI config) |

Indexes cover the hot paths: `owner + updatedAt`, `owner + trashed/archived`,
`owner + pinned`, `owner + dueDate`, `owner + reminderAt`, plus a text index on
`title/content/tags`.

## Tests

```bash
npm test          # API (supertest + in-memory MongoDB) + static/i18n checks
```

The suite covers auth (signup/login/me/logout, validation, rate-limit wiring),
notes CRUD, search, counts, trash/restore/purge, import/export, cross-user
isolation, AI endpoint failure handling, dead asset links, missing translation
keys and ES-module syntax.

## API

See [docs/API.md](docs/API.md).

## Moving to React

The client can be replaced without touching the server:

1. `POST /api/auth/login` → cookie session, then `GET /api/auth/me`.
2. `GET /api/notes?view=active` replaces the localStorage list.
3. Map the local note shape to the API shape (`status`, `reminderAt`,
   `dueDate` are already supported).
4. Keep polling `GET /api/notes/counts` for the sidebar badges.

`legacy/js/api.js` is a ready-made fetch wrapper (credentials, timeouts,
errors) you can copy into the React app or import as a starting point.
