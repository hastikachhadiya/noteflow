# NoteFlow

A notes workspace with a **React 19 + Vite** client and an **Express 5 + MongoDB** API.

## Quick start

```bash
npm run install:all   # root + server dependencies
npm run dev           # React client + API together
```

- Client → http://localhost:5173 (Vite proxies `/api` to the server)
- API → http://localhost:5000/api/health

The API reads `server/.env` (MongoDB Atlas). Without `MONGODB_URI` it can use a
throwaway in-memory database (`USE_MEMORY_DB=true`).

Demo account after seeding: `demo@noteflow.app` / `Demo!Pass123`.

## Database

```bash
cd server
npm run db:init    # create/update collections, validators and indexes
npm run db:seed    # optional demo data
```

| Collection | Purpose |
| --- | --- |
| `users` | accounts (bcrypt, unique email) |
| `notes` | notes with status, tags, colour, due date, reminder, trash/archive |
| `noteversions` | last 25 snapshots per note |
| `plannertasks` | daily planner items (`date` = YYYY-MM-DD) |
| `attachments` | file metadata + binary (max 1 MB) |
| `settings` | per-user preferences |

## Tests

```bash
npm test
```

Covers auth, notes CRUD/search/import/export, trash and versions, planner,
settings, attachments, AI error handling and cross-user isolation, plus i18n
and static checks.

## Production

```bash
npm run build      # outputs dist/
npm --prefix server start
```

When `dist/` exists the Express server serves the built SPA and the API from
the same origin (cookies just work).

## Structure

```
index.html            Vite entry
src/
  main.jsx            React root
  App.jsx             routes + providers
  components/         Layout, AuthShell, NoteCard, Markdown
  lib/                api client, auth, theme, counts, toasts, utils
  pages/              Notes, NoteView, Editor, Archive, Trash, Dashboard,
                      Kanban, Planner, Calendar, Assistant, Settings, Profile
server/
  app.js              Express app factory
  routes/             auth, notes (+versions), ai, assistant, planner,
                      settings, attachments
  models/             Mongoose schemas
  scripts/            db:init, db:seed
  test/               node:test + supertest
docs/API.md           REST contract
```

## Features

- Cookie-session auth with signup/login/logout and validation
- Notes: create/edit/delete, pin, archive, trash/restore/purge, Markdown
  preview, tags, colours, status, due dates and reminders
- Version history (last 25 per note) with restore
- Search, filters (category/colour/tag/pinned) and sorting
- Kanban board with drag-and-drop status changes
- Daily planner with carry-over of unfinished tasks
- Indian calendar with festivals, due dates and reminders
- Dashboard with live stats and charts
- AI assistant (DeepSeek via the server) with an offline fallback
- Attachments up to 1 MB stored with the note
- Export/import JSON and full backups
- Dark/light theme, reduced motion, accessible controls
