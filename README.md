# English Flashcard Platform — Backend

REST API backend for an English vocabulary learning platform for Vietnamese
middle school students (Grades 6–9). Built with NestJS, Prisma, and
PostgreSQL as a modular monolith.

## Tech stack

- **Framework:** NestJS 12 (TypeScript, strict mode)
- **ORM:** Prisma 6 + PostgreSQL (Neon)
- **Auth:** JWT access tokens + rotating opaque refresh tokens (httpOnly cookie)
- **Validation:** class-validator / class-transformer
- **Docs:** Swagger/OpenAPI at `/api/docs`
- **Security:** Helmet, CORS allowlist, rate limiting (`@nestjs/throttler`)

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the module layout and
the reasoning behind a few deviations from the original module list.

## Requirements

- Node.js 20+
- A PostgreSQL database (this project targets Neon serverless Postgres)

## Installation

```bash
npm install
cp .env.example .env
# fill in .env — see docs/ENVIRONMENT_VARIABLES.md
```

## Database setup

```bash
npm run prisma:generate
npm run prisma:migrate:dev   # creates/applies migrations locally
npm run seed                 # loads development + demo data
```

`npm run seed` is idempotent — safe to re-run. It seeds:
- Reference data: grades 6–9, topics.
- Generic dev accounts: `teacher.dev@stde.local` / `student.dev@stde.local`
  (password in `prisma/seed.ts`), for quick functional testing.
- A richer "demo persona" dataset (multiple teachers/students, 12 vocabulary
  sets, 3 classrooms, assignments in various states, quizzes, learning
  progress, notifications) matching the front-end UI mockups, under
  `duy.anh@stde.local` and friends. See [docs/DEVELOPMENT_GUIDE.md](docs/DEVELOPMENT_GUIDE.md)
  for the full credential list.

## Development

```bash
npm run start:dev      # watch mode, http://localhost:4000
npm run lint
npm run build
```

API is served under `/api/v1`. Swagger UI is at `/api/docs`.

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — module layout & design decisions
- [docs/DATABASE.md](docs/DATABASE.md) — schema, relationships, delete-behavior rules
- [docs/ERD.md](docs/ERD.md) — entity-relationship diagram
- [docs/API.md](docs/API.md) — endpoint reference
- [docs/API_EXAMPLES.md](docs/API_EXAMPLES.md) — request/response JSON examples for every endpoint (for front-end integration)
- [docs/AUTHENTICATION.md](docs/AUTHENTICATION.md) — auth & authorization model
- [docs/SECURITY.md](docs/SECURITY.md) — security measures & known limitations
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — Vercel deployment guide
- [docs/ENVIRONMENT_VARIABLES.md](docs/ENVIRONMENT_VARIABLES.md) — env var reference
- [docs/DEVELOPMENT_GUIDE.md](docs/DEVELOPMENT_GUIDE.md) — day-to-day dev workflow & seed credentials

## Testing

Per project scope, automated tests were explicitly not required for this
build. Verification was done through manual end-to-end exercises of every
workflow against the live database (see commit history / PR description for
the specific flows exercised: registration/login/refresh/logout, vocabulary
CRUD + publish rules, classroom join, assignment creation → start → quiz →
complete with XP idempotency, and role/ownership authorization checks).

## License

UNLICENSED — internal project.
