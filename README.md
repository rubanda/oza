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

3. Install, apply migrations, and seed:

```bash
pnpm install
pnpm db:setup
```

4. Run the app:

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) for the marketing site. The car wash plan is **15,000 RWF per month**. Sign in at `/login`. Forgot password is at `/forgot-password`.

### Seed login

The seed creates a local owner account. `/login` does not show or prefill these values unless `SHOW_PILOT_LOGIN=true` in a non-production environment.

- Email: `owner@oza.rw`
- Password: `OzaPilot2026!`

Password reset emails are sent through Resend when `RESEND_API_KEY` is set. In local development without that key, the latest message is written to `apps/web/.dev-email.txt`.

Profile photos are uploaded to Cloudinary. Set `CLOUDINARY_URL` to `cloudinary://API_KEY:API_SECRET@CLOUD_NAME`. The app stores only the returned HTTPS URL on the user record.

The seed creates **Oza Pilot Kigali**, three workers, Small Car / SUV / Big Truck categories, and a standard equipment kit. Existing car washes can add that kit from the Equipment page.

Settings are split into **Profile settings** (the signed-in user) and **Company settings** (the car wash). The owner can add team members from Company settings → Team. Team members sign in as managers and can work in that car wash. Wash workers stay on the Workers list and do not get a login.

## Scripts

- `pnpm dev` — start the web app
- `pnpm db:push` — push the Drizzle schema
- `pnpm db:migrate` — apply checked-in Drizzle SQL migrations
- `pnpm db:seed` — seed the pilot car wash
- `pnpm db:migrate-images` — upload existing base64 profile photos to Cloudinary and replace them with URLs
- `pnpm build` — production build (runs migrations first when `DATABASE_URL` is set)
- `pnpm lint` / `pnpm typecheck`

### Existing profile photos

Older accounts may still have a base64 photo in `user.image`. Login no longer depends on that migration, because session cookies no longer cache the user record. To move those photos to Cloudinary:

1. Set `DATABASE_URL` and `CLOUDINARY_URL`.
2. Preview with `pnpm db:migrate-images -- --dry-run`.
3. Run `pnpm db:migrate-images`.

The script is idempotent: it only uploads values that still start with `data:image/`, writes a stable Cloudinary public ID per user, and skips photos that are already URLs. Do not run it automatically as part of deploy.

## Docker

```bash
docker compose up --build
```

See `AGENT.md` for architecture and design rules.
