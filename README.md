# Wishbone

Feature requests and suggested updates for a company's internal software, managed through many iterations, with storage, AI work and mocks. Standalone; see PLAN.md.

## Stack
- **Next.js (App Router) + TypeScript + Tailwind** — one app for UI and API routes.
- **Postgres + Drizzle** — schema in `src/db/schema.ts`, migrations in `drizzle/`.
- **pg-boss** worker (`npm run worker`) — AI sweep and release version checks as jobs in the same Postgres; no Redis.
- **S3-compatible storage** (R2) — attachments.
- **Anthropic SDK** — research, evaluate, implementation prompts.

## Dev
```
docker compose up -d && cp .env.example .env.local
npm run db:migrate && npm run dev
```
