# Oza agent rules

Oza is a mobile-first car wash management system for Rwanda. Follow these rules on every change.

## Stack

- Next.js App Router, TypeScript, Tailwind CSS, and Shadcn-style UI.
- App code lives in `apps/web`. Shared UI primitives live in `packages/ui`.
- Database access uses **Drizzle ORM only**. Do not introduce Prisma, raw SQL clients in app code, or a second ORM.
- Authentication uses **Better Auth** with email and password.
- Profile photos are uploaded to **Cloudinary**. Store only the HTTPS URL, never base64 image data. Keep Better Auth session cookies free of large user fields.
- Mutations go through **Server Actions** validated with **Zod**.
- Money is stored and calculated as **integer RWF**. Never use floats for currency.

## Tenancy and authorization

- Every business row belongs to a car wash. Queries and mutations must be scoped by `carWashId` from the authenticated session.
- Never trust a client-supplied `carWashId`.
- Roles: `OWNER` and `MANAGER`.
- A car wash company is separate from a user profile. Profile settings belong to the signed-in person. Company settings belong to the car wash.
- Team members are login users on that car wash. The owner adds them from Company settings → Team. They are managers, distinct from wash workers who do not sign in.
- Destructive actions are **OWNER-only**: voiding a wash, deleting categories, deleting workers, adding or removing equipment, adding or removing team members, and editing car wash settings.
- Managers can log washes, update queue/payment status, settle workers, log expenses, update equipment status and readings, and view operational reports.
- Net owner profit is visible to **OWNER** only.

## Domain rules

- Normalize plates before search or storage: uppercase, strip spaces and punctuation. Example: `raa 123 a` → `RAA123A`.
- Snapshot charged amount, owner cut, settlement mode, category name, and plate onto each wash job so later price changes do not rewrite history.
- Settlement modes:
  - `OWNER_CUT` (Washer pays owner): the worker collects payment and later remits the owner's cut.
  - `PAY_AT_COUNTER`: the counter collects payment and the owner later pays worker shares.
- Settlement period (`DAILY` / `WEEKLY` / `MONTHLY`) is set per car wash and optionally overridden per worker. Balances carry until settled for that period.
- Credit wash policy (OWNER_CUT only):
  - `EXCLUDE_UNTIL_PAID` (default): CREDIT/UNPAID washes are excluded from remittance and reports' collected income until the customer pays, then they enter the next settlement.
  - `WORKER_RESPONSIBLE`: the washer owes the owner's cut even on credit; remitting counts as collected from the washer, not as customer payment.
- Worker advances are loans recovered at settlement. They appear in the worker balance and settlement confirmation, not as operating expense in report net profit.
- Washes may optionally store `customerName`, `customerPhone`, and `notes` (useful for CREDIT). Keep New Wash fast: these fields stay collapsed by default.
- Reports must separate collected owner cut from outstanding/deferred credit. Never treat unpaid customer money as collected income.
- Payment statuses: `UNPAID`, `CASH`, `MOMO`, `AIRTEL_MONEY`, `CREDIT`, `REMITTED`.
- Wash statuses: `IN_PROGRESS`, `DONE`, `VOIDED`.
- Worker settlement statuses: `PENDING`, `PAID`, `DEDUCTED`.
- Equipment statuses: `IN_SERVICE`, `OUT_OF_SERVICE`.
- Equipment readings are stored as integers. Percent levels use `0`–`100`. Bar pressure is stored in tenths, so `3.2` bar is `32`.
- "Today" and daily reports use the `Africa/Kigali` timezone.

## Design system

- Strict monochrome in both themes. Light mode uses `#f4f5f6` backgrounds, black text, white cards, and gray structure. Dark mode uses near-black backgrounds, off-white text, and the same gray structure.
- No brand accent colors. Primary actions are black on light and off-white on dark.
- Marketing site, login, onboarding, and the dashboard share the same site format: Geist type, square corners, square actions, hairline rules, and section labels.
- The public marketing site stays light and keeps the dotted wave canvas. Login, onboarding, and the dashboard keep light and dark themes without the wave.
- Theme follows the device by default and can be switched with the theme control or the `d` key on login, onboarding, and the dashboard.
- Mobile touch targets are at least `min-h-12` (48px).
- Small screens use a fixed bottom navigation bar.
- Keep contrast high. Do not introduce extra brand colors.

## Implementation constraints

- Keep Server Actions authenticated and authorized internally. Proxy cookie checks are only a first redirect.
- Prefer integer arithmetic and explicit rounding when splitting worker shares.
- Do not log secrets, session tokens, or password hashes.
- Production builds must pass TypeScript, lint, and `next build`.
