# Oza agent rules

Oza is a mobile-first car wash management system for Rwanda. Follow these rules on every change.

## Stack

- Next.js App Router, TypeScript, Tailwind CSS, and Shadcn-style UI.
- App code lives in `apps/web`. Shared UI primitives live in `packages/ui`.
- Database access uses **Drizzle ORM only**. Do not introduce Prisma, raw SQL clients in app code, or a second ORM.
- Authentication uses **Better Auth** with email and password.
- Mutations go through **Server Actions** validated with **Zod**.
- Money is stored and calculated as **integer RWF**. Never use floats for currency.

## Tenancy and authorization

- Every business row belongs to a car wash. Queries and mutations must be scoped by `carWashId` from the authenticated session.
- Never trust a client-supplied `carWashId`.
- Roles: `OWNER` and `MANAGER`.
- Destructive actions are **OWNER-only**: voiding a wash, deleting categories, deleting workers, and editing car wash settings.
- Managers can log washes, update queue/payment status, settle workers, log expenses, and view operational reports.
- Net owner profit is visible to **OWNER** only.

## Domain rules

- Normalize plates before search or storage: uppercase, strip spaces and punctuation. Example: `raa 123 a` → `RAA123A`.
- Snapshot charged amount, owner cut, settlement mode, category name, and plate onto each wash job so later price changes do not rewrite history.
- Settlement modes:
  - `OWNER_CUT`: the worker collects payment and later remits the owner's cut.
  - `PAY_AT_COUNTER`: the counter collects payment and the owner later pays worker shares.
- Payment statuses: `UNPAID`, `CASH`, `MOMO`, `AIRTEL_MONEY`, `CREDIT`, `REMITTED`.
- Wash statuses: `IN_PROGRESS`, `DONE`, `VOIDED`.
- Worker settlement statuses: `PENDING`, `PAID`, `DEDUCTED`.
- "Today" and daily reports use the `Africa/Kigali` timezone.

## Design system

- Strict monochrome in both themes. Light mode uses white / off-white backgrounds, near-black text, and gray borders. Dark mode uses near-black backgrounds, off-white text, and the same gray structure.
- Single accent: Rwanda sky blue `#019EDA`. Keep this accent in light and dark mode.
- Use the accent only for primary buttons, active states, selected tabs, status badges, and the **Start Wash** CTA.
- The public marketing site keeps its own layout: fixed header, dotted wave, square actions, and the light SpaceXSI-style page.
- Login, onboarding, and the dashboard share the same tokens, type, radius, and controls.
- Theme follows the device by default and can be switched with the theme control or the `d` key on login, onboarding, and the dashboard.
- Mobile touch targets are at least `min-h-12` (48px).
- Small screens use a fixed bottom navigation bar.
- Keep contrast high. Do not introduce extra brand colors.

## Implementation constraints

- Keep Server Actions authenticated and authorized internally. Proxy cookie checks are only a first redirect.
- Prefer integer arithmetic and explicit rounding when splitting worker shares.
- Do not log secrets, session tokens, or password hashes.
- Production builds must pass TypeScript, lint, and `next build`.
