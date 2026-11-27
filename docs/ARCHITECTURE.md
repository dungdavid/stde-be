# Architecture

## Style: modular monolith

A single NestJS application, no microservices, no message broker. Each
domain area is a self-contained Nest module (`controllers` + `services` +
`dto`) registered in `AppModule`. Modules depend on each other only through
exported services (no direct controller-to-controller or service-reaching-
into-another-module's-repository access).

## Module layout

```
src/
├── main.ts                 bootstrap: helmet, CORS, validation, Swagger
├── app.module.ts            root module wiring
├── config/                  env validation + typed configuration factory
├── database/                PrismaModule / PrismaService (global)
├── common/                  guards, decorators, filters, interceptors, DTOs, utils
├── auth/                    register/login/refresh/logout/me, JWT strategy
├── users/                   /users/me, admin user management
├── grades/, topics/         reference data CRUD
├── vocabulary-sets/         sets: ownership, visibility, publish rules
├── vocabulary-cards/        reusable cards, many-to-many with sets
├── learning/                sessions, progress, review-logs, spaced repetition
├── classrooms/              classrooms + membership + invite codes
├── assignments/             assignment lifecycle + submissions
├── quizzes/                 quizzes, questions/options, attempts, answers
├── gamification/            XP ledger, levels, streaks, achievements
├── analytics/                student/classroom aggregate analytics
├── notifications/            in-app notification records
└── health/                   liveness/readiness checks
```

## Reconciling the spec's module list with this layout

The original spec listed `learning/`, `learning-progress/`,
`review-logs/`, and `learning-sessions/` as four separate module folders —
likewise `classrooms/` + `classroom-members/`, `assignments/` +
`assignment-submissions/`, and `quizzes/` + `quiz-attempts/` +
`quiz-answers/`.

These were deliberately **merged into one module per domain area**
(`learning`, `classrooms`, `assignments`, `quizzes`), each still split into
focused service classes (e.g. `QuizzesService` vs `QuizAttemptsService`)
rather than one giant service. Reasoning:

- Every one of those pairs is used together in a single request handler in
  practice (e.g. completing an assignment reads the quiz attempt; starting
  a review session touches progress, review logs, and the session row in
  the same transaction). Splitting them into separate Nest modules would
  have forced either circular module imports or leaking Prisma access
  across module boundaries — both worse than one cohesive module.
- The NestJS skill guidance and spec section 5 explicitly allow adjusting
  module boundaries "when justified by the domain" and warn against
  "unnecessary abstractions and overengineering."
- Controllers stayed one-per-resource where the REST surface in section 8
  implied a separate top-level path (e.g. `QuizAttemptsController` at
  `/quiz-attempts` is distinct from `QuizzesController` at `/quizzes`, even
  though both live in `quizzes/quizzes.module.ts`).

`profiles/` was folded into `users/` for the same reason: there is no
profile endpoint that isn't also a user endpoint (`GET/PATCH /users/me`,
`GET /users/me/profile`).

## Cross-module dependencies

- `assignments` depends on `gamification` (XP) and `notifications`
  (assignment-created alerts).
- `quizzes` depends on `gamification` (XP).
- Nothing depends on `assignments` or `quizzes` to avoid cycles — the
  reverse lookups (e.g. "does this submission have a submitted quiz
  attempt?") are done with direct Prisma queries inside
  `AssignmentsService`, not by importing `QuizzesModule`.
- `PrismaModule` is `@Global()` so every module injects `PrismaService`
  without re-importing it.

## Request pipeline

1. **Global guards** (`AppModule` providers, in this order):
   `ThrottlerGuard` → `JwtAuthGuard` → `RolesGuard`. Every route requires a
   valid access token unless annotated `@Public()`; every route further
   requires role membership only if annotated `@Roles(...)`.
2. **Global `ValidationPipe`**: `whitelist: true`, `forbidNonWhitelisted:
   true`, `transform: true` — unknown body fields are rejected (defends
   against mass assignment), and DTOs are the only shape a controller ever
   sees.
3. **Global `ResponseInterceptor`**: wraps every successful response as
   `{ success: true, data: ... }`.
4. **Global `HttpExceptionFilter`**: normalizes every error (including
   unexpected 500s) to `{ success: false, statusCode, path, timestamp,
   message }` and never leaks stack traces to the client.

## Resource-level authorization

Role checks (`@Roles()`) are necessary but not sufficient. Every service
method that reads or mutates a specific row re-checks ownership/membership
against the *authenticated user*, never trusting any ID supplied by the
client beyond "which row to look up." Examples:
`VocabularySetsService.assertCanModify`, `ClassroomsService.assertIsOwner`,
`AssignmentsService.assertCanView`. See
[docs/SECURITY.md](SECURITY.md) for the full list of checks.
