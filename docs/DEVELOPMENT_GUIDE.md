# Development Guide

## Commands

| Command | Purpose |
|---|---|
| `npm run start:dev` | Watch-mode dev server on `PORT` (default 4000). |
| `npm run build` | Production build to `dist/`. |
| `npm run start:prod` | Run the built app (`node dist/main.js`). |
| `npm run lint` | ESLint (flat config) with `--fix`. |
| `npm run prisma:generate` | Regenerate the Prisma client after a schema change. |
| `npm run prisma:migrate:dev` | Create + apply a migration locally. |
| `npm run prisma:migrate:deploy` | Apply pending migrations (CI/production). |
| `npm run prisma:studio` | Open Prisma Studio (GUI browser for the DB). |
| `npm run seed` | Run `prisma/seed.ts` (idempotent). |

There are intentionally no `test`/`test:e2e` scripts — automated tests were
explicitly out of scope for this build (see project instructions). All
behavior was verified manually against the live database; see the PR
description / commit history for the specific request sequences exercised.

## Seed data & credentials

Running `npm run seed` populates two layers of data, both safe to re-run:

### Generic dev accounts

| Role | Email | Password |
|---|---|---|
| Teacher | `teacher.dev@stde.local` | `Teacher@12345` |
| Student | `student.dev@stde.local` | `Student@12345` |

Classroom invite code: `DEV1234`.

### Demo persona accounts (mirrors the front-end UI mockups)

All demo accounts share the password **`Demo@12345`**.

| Role | Email | Notes |
|---|---|---|
| Teacher | `hoang.mai@stde.local` | Authors "Unit 2: Healthy Living" content. |
| Teacher | `thu.trang@stde.local` | Owns classroom `ENG7A2` (Tiếng Anh 7A2). |
| Teacher | `david.miller@stde.local` | Owns classroom `SPKCLB7` (English Speaking Club). |
| Teacher | `tran.maianh@stde.local` | Owns classroom `HSG7PRO` (gifted-student class). |
| Teacher | `mai.anh@stde.local` | Authors several explore-page vocabulary sets. |
| Teacher | `minh.duc@stde.local` | Authors several explore-page vocabulary sets. |
| Student | `duy.anh@stde.local` | **Primary demo persona** — has an in-progress assignment, a completed one, due reviews, XP/streak/achievement history, and notifications. |
| Student | `linh.chi@stde.local` | Classmate, partial completion history. |
| Student | `minh.khoi@stde.local` | Classmate, partial completion history. |
| Admin | `admin@stde.local` | For `/users` and reference-data management. |

Demo classrooms (all three students are members of all three):
`ENG7A2`, `SPKCLB7`, `HSG7PRO`.

The seed also creates 12 vocabulary sets across all 4 grades and 10
topics, 5 assignments in different states (not started / in progress /
completed), 2 quizzes with real questions/options, and matching
`LearningProgress`/`ReviewLog`/`LearningSession`/`Notification` rows for
`duy.anh`. This dataset is designed to directly back the pages under
`UX-UI/stitch_english_flashcard_claymorphism_website/` once the front-end
calls the real API instead of static mockup copy — see that directory for
the page-by-page design reference.

## Adding a new module

Follow the existing pattern: `*.module.ts` (imports/providers/controllers),
`*.controller.ts` (thin — delegates to the service, applies `@Roles()`/
`@Public()`), `*.service.ts` (business logic + Prisma calls +
authorization checks), `dto/*.dto.ts` (class-validator decorated). Register
the new module in `src/app.module.ts`. See [ARCHITECTURE.md](ARCHITECTURE.md)
for where cross-module dependencies are and aren't allowed.

## Changing the Prisma schema

1. Edit `prisma/schema.prisma`.
2. `npm run prisma:migrate:dev -- --name <description>`.
3. `npm run seed` if the change affects seed data.
4. Update [docs/DATABASE.md](DATABASE.md) / [docs/ERD.md](ERD.md) if the
   change affects a documented rule or relationship.
