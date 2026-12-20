# Oza

Mobile-first car wash management for Rwanda. Log a wash quickly, run the queue, settle workers, and close the day in RWF.

## Stack

- Next.js App Router, TypeScript, Tailwind CSS
- Drizzle ORM + PostgreSQL
- Better Auth (email and password)
- Server Actions + Zod

## Setup

1. Copy environment files:

```bash
cp .env.example apps/web/.env
```

2. Start PostgreSQL and create the database:

```bash
createdb oza
```

3. Install, push schema, and seed:

```bash
pnpm install
pnpm db:setup
```

4. Run the app:

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) for the marketing site. The car wash plan is **15,000 RWF per month**. Sign in at `/login`.

### Seed login

- Email: `owner@oza.rw`
- Password: `OzaPilot2026!`

The seed creates **Oza Pilot Kigali**, three workers, Small Car / SUV / Big Truck categories, and a standard equipment kit. Existing car washes can add that kit from the Equipment page.

## Scripts

- `pnpm dev` — start the web app
- `pnpm db:push` — push the Drizzle schema
- `pnpm db:seed` — seed the pilot car wash
- `pnpm build` — production build
- `pnpm lint` / `pnpm typecheck`

## Docker

```bash
docker compose up --build
```

See `AGENT.md` for architecture and design rules.
