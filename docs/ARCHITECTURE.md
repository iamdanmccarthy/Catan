# Scalable architecture: “Anyone can open and log”

This doc describes how to turn the Catan tracker into a **multi-user web app** that anyone can open (on the internet), sign in, and log games with data stored in a **scalable database** instead of local SQLite or a single Google Sheet.

---

## Why the current setup doesn’t scale

| Current option   | Limitation for “anyone on the internet” |
|------------------|-----------------------------------------|
| **SQLite (local)** | Only works when your computer is running the app. No auth, no multi-user, single machine. |
| **Google Sheets**  | One sheet per user; no shared “app” identity. Hard to add features like shared clubs, leaderboards, or a single public URL. |

For a **scalable app** you need:

1. **Hosting** – App runs 24/7 on the internet (e.g. Vercel, Railway, Fly.io).
2. **Database** – A managed DB that supports many users and concurrent access (e.g. **PostgreSQL**), not a single SQLite file.
3. **Auth** – Sign-in so each user (or group) only sees and edits their own data.

---

## High-level architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│  Users (any device, anywhere)                                            │
│  → Open https://your-app.vercel.app in browser                           │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│  Next.js app (hosted, e.g. Vercel)                                       │
│  • Serves React UI                                                       │
│  • API routes: /api/games, /api/players, … (read/write)                  │
│  • Auth: “Who is this user?” (session / JWT)                             │
└─────────────────────────────────────────────────────────────────────────┘
                    │                                    │
                    ▼                                    ▼
┌──────────────────────────────┐    ┌──────────────────────────────────────┐
│  Auth provider                │    │  Managed database (PostgreSQL)        │
│  • NextAuth (Google, etc.)   │    │  • Neon / Supabase / Vercel Postgres  │
│  • or Clerk / Supabase Auth  │    │  • Tables: users, games, players,     │
│  • Returns session / user id │    │    locations, game_types              │
└──────────────────────────────┘    │  • All rows scoped by user_id (or      │
                                    │    group_id for “clubs”)               │
                                    └──────────────────────────────────────┘
```

- **Users** hit one public URL.
- **Next.js** handles the UI and API; every request is tied to a **user** (or group) via auth.
- **Database** is a cloud Postgres instance; schema is similar to today’s SQLite, with a **user_id** (and optionally **group_id**) on each table so data is isolated per user/group.

---

## What you’d add or change

### 1. Hosting (where the app runs)

- **Vercel** (good fit for Next.js): connect repo, deploy. Free tier is enough to start.
- Alternatives: **Railway**, **Fly.io**, **Render** – all can run Next.js and connect to a DB.

### 2. Database (replace SQLite with Postgres)

- **Option A – Vercel Postgres** or **Neon**: create a Postgres DB in the dashboard, get a `DATABASE_URL`. Use the same schema as today (games, locations, players, game_types) plus:
  - **users** table (or use auth provider’s user id only).
  - **user_id** (and optionally **group_id**) on games, and on lookup tables so “my locations/players” are per user or per group.
- **Option B – Supabase**: Postgres + built-in auth + optional realtime. You’d use Supabase Auth and Supabase DB; API routes call Supabase client or SQL.
- Use an **ORM** (e.g. **Prisma** or **Drizzle**) so you can:
  - Keep one codebase.
  - Point to SQLite in dev and Postgres in prod via `DATABASE_URL`.

### 3. Auth (who is “anyone” and whose data is it)

- **NextAuth.js**: add Google (and others) sign-in; session gives you `user.id` (and email, etc.). In every API route, require a session and filter reads/writes by `user.id` (or by `group_id` if you add “clubs”).
- **Clerk** or **Supabase Auth**: same idea – after login, every request has a user id; use it to scope all DB access.

So “anyone can open and log” means: **anyone can sign up/sign in**, and each person only sees and edits **their own** (or their group’s) games, locations, and players.

### 4. Data model (scoping by user or group)

Rough schema extension from what you have now:

- **users** – from auth (id, email, name, etc.).
- **games** – same columns as now, plus **user_id** (and optionally **group_id**). Index on `user_id` (and `group_id`) for fast “my games” queries.
- **locations, players, game_types** – same idea: add **user_id** (and optionally **group_id**) so each user (or club) has their own dropdowns.

If you want “Folsom Catan Club” as a shared space: add a **groups** (or **clubs**) table and **group_id** to games/locations/players; invite members to a group; scope all reads/writes by `group_id` for that club.

---

## Example stack (one of many)

| Layer     | Choice              | Why |
|----------|---------------------|-----|
| Hosting  | Vercel              | Simple Next.js deploy, serverless. |
| Database | Neon or Vercel Postgres | Managed Postgres, good free tier, works with serverless. |
| Auth     | NextAuth (Google)   | Fits Next.js, one OAuth app, session in cookie. |
| ORM      | Prisma or Drizzle   | One schema, switch DB via `DATABASE_URL` (SQLite dev, Postgres prod). |

Flow:

1. User opens `https://your-app.vercel.app` → signs in with Google (NextAuth).
2. UI calls `/api/games`, `/api/players`, etc. with the session cookie.
3. API routes: check session → get `user.id` → read/write only that user’s (or group’s) rows in Postgres.
4. Same app codebase; local dev can still use SQLite or a local Postgres; prod uses managed Postgres.

---

## Summary

- **Scalable app** = **hosted app** + **managed DB (Postgres)** + **auth** so data is per user (or per group).
- **Architecture:** Browser → Next.js (hosted) → Auth + API routes → Postgres; all data scoped by `user_id` (and optionally `group_id`).
- You keep the same UX (log a game, pick location/players/game type, winner); the only big change is “always signed in” and “DB is Postgres in the cloud” instead of SQLite or a single Sheet.

If you want to move in this direction, the next concrete steps are: (1) add NextAuth with Google to the repo, (2) introduce Prisma (or Drizzle) with a Postgres schema that includes `user_id`, and (3) switch API routes to use the ORM and require auth, then deploy to Vercel and connect a Neon/Vercel Postgres DB.
