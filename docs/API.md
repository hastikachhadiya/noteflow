# NoteFlow API contract

All routes are JSON, same-origin cookies (`token`, httpOnly) carry the session.
Base URL: `http://localhost:5000` (configurable with `CLIENT_ORIGIN` / `PORT`).

## Auth

| Method | Path | Body | Success |
| --- | --- | --- | --- |
| POST | `/api/auth/signup` | `{ name, email, password }` | `201 { user }` + cookie |
| POST | `/api/auth/login` | `{ email, password }` | `200 { user }` + cookie |
| POST | `/api/auth/logout` | – | `200 { ok: true }` |
| GET | `/api/auth/me` | – | `200 { user }` / `401` |
| GET | `/api/auth/session` | – | `200 { user }` or `{ user: null }` (bootstrap) |

Password policy: min 8 chars, upper + lower + digit + symbol.
Name: 2–50 letters/spaces. Login and signup are rate-limited (30 / 15 min / IP).

## Notes (auth required)

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/notes?q=&category=&colour=&tag=&pin=&view=` | `view`: `active` (default) \| `archived` \| `trash` |
| GET | `/api/notes/counts` | `{ total, pinned, archived, trashed }` |
| GET | `/api/notes/:id` | single note |
| POST | `/api/notes` | `{ title, content, category?, tags?, colour?, pinned?, dueDate? }` |
| PATCH | `/api/notes/:id` | partial update |
| DELETE | `/api/notes/:id` | soft delete → trash |
| POST | `/api/notes/:id/restore` | restore from trash |
| DELETE | `/api/notes/:id/purge` | permanent delete |
| POST | `/api/notes/empty-trash` | delete every trashed note |
| GET | `/api/notes/export` | all notes (for backup) |
| POST | `/api/notes/import` | `{ notes, mode: "merge" \| "replace" }` |

Note shape: `{ _id, title, content, category, tags[], colour, pinned, archived, trashed, status, dueDate, reminderAt, createdAt, updatedAt }`.
Categories: `Personal | Work | Ideas | Shopping`. Colours: `emerald | sky | amber | rose | violet | slate`.
Status: `todo | doing | done`.

## Versions

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/notes/:id/versions` | newest first, max 25 |
| POST | `/api/notes/:id/versions/:versionId/restore` | restores the snapshot |

Every `PATCH /api/notes/:id` snapshots the previous state automatically.

## Planner

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/planner?from=&to=` | defaults to today |
| POST | `/api/planner` | `{ date, title, start?, end?, done?, note? }` |
| PATCH | `/api/planner/:id` | partial update |
| DELETE | `/api/planner/:id` | remove a task |

`date` is `YYYY-MM-DD`, `start`/`end` are `HH:MM`.

## Settings

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/settings` | creates defaults on first call |
| PUT | `/api/settings` | `{ theme?, lang?, motion?, aiBackend?, aiModel? }` |

## Attachments

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/notes/:id/attachments` | metadata only |
| POST | `/api/notes/:id/attachments` | `{ name, type, size, data }`, base64, max 1 MB |
| GET | `/api/attachments/:id` | binary download |
| DELETE | `/api/attachments/:id` | remove |

## AI (auth required)

| Method | Path | Body |
| --- | --- | --- |
| POST | `/api/ai/summarize` | `{ noteId }` or `{ id }` |
| POST | `/api/ai/auto-tags` | `{ noteId }` or `{ content }` |
| POST | `/api/ai/improve` | `{ content }` |
| POST | `/api/ai/action-items` | `{ noteId }` or `{ content }` |
| POST | `/api/ai/chat` | `{ messages: [{ role, content }], noteIds? }` |
| POST | `/api/assistant/complete` | `{ messages, json?, temperature? }` (local requests allowed in dev) |

All AI routes return `502` when the DeepSeek key is missing or the provider fails.

## Health

`GET /api/health` → `{ ok: true, ai: boolean }` — used by the frontend to detect
the backend and whether it has a provider key configured (`ai: false` means the
client should use its offline engine).
