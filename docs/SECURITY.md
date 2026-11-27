# Security

## Implemented measures

- **Input validation:** global `ValidationPipe` with `whitelist: true,
  forbidNonWhitelisted: true` — unknown/extra body fields are rejected
  outright. Combined with DTOs that never expose an `ownerId`/`userId`/
  `role`-type field for the client to set, this closes the standard mass-
  assignment / IDOR-via-body vector.
- **SQL injection:** all queries go through Prisma's parameterized query
  builder. The one raw SQL usage (`learning.service.ts`, the `SELECT ...
  FOR UPDATE` row lock) uses Prisma's tagged-template `$queryRaw`, which
  parameterizes interpolated values — never string-concatenated SQL.
- **XSS:** the API is JSON-only; there is no server-rendered HTML to
  inject into. Clients are responsible for escaping vocabulary content
  (word/definition/example fields) when rendering, same as any user-
  generated content.
- **CORS:** `app.enableCors({ origin: corsOrigins, credentials: true })`
  with an explicit allowlist from `CORS_ORIGINS` — no `*` wildcard,
  since refresh-token cookies require `credentials: true`.
- **Rate limiting:** global `ThrottlerGuard` + tighter limits on
  `/auth/login` and `/auth/register` to slow brute-force and credential-
  stuffing attempts.
- **Secure headers:** `helmet()` applied globally.
- **Password hashing:** Argon2id, see [AUTHENTICATION.md](AUTHENTICATION.md).
- **Secure token storage:** refresh tokens are opaque random values, only
  their hash is persisted; access tokens are short-lived and never
  persisted server-side at all.
- **Request size limits:** body parser capped at 1 MB
  (`express.json({ limit: '1mb' })` in `main.ts`) — this API has no file
  upload endpoints, so no separate upload-size/type policy was needed for
  this MVP.
- **Resource-level authorization / IDOR protection:** see
  [AUTHENTICATION.md](AUTHENTICATION.md) — every mutating or
  privacy-sensitive read re-checks ownership/membership server-side.
- **Safe error responses:** the global exception filter never forwards
  raw exception messages for non-`HttpException` errors; it logs the full
  stack server-side and returns a generic "Internal server error" to the
  client.
- **No secrets in source or logs:** `.env` is gitignored;
  `.env.example` ships only placeholders; `PrismaService` only logs
  `warn`/`error` level driver events, never query parameter values that
  could contain credentials or PII.

## Data minimization / child privacy

This platform's users are middle-school students (ages ~11–15). Concretely:

- `RegisterDto` collects only email, password, display name, and an
  optional grade level — no phone number, address, or other PII.
- Public API responses never include `passwordHash` or refresh token
  values (DTO mappers in `auth/auth.mapper.ts`, `users/users.mapper.ts`
  construct response shapes explicitly rather than ever spreading a raw
  Prisma row).
- A student's learning progress, quiz history, and analytics are only
  ever readable by that student, their own classroom's teacher(s), or an
  admin — never by other students, and never by a teacher who does not
  own the relevant classroom.
- Classroom invite codes are the only mechanism for a student to be added
  to a class; there is no student directory/search exposing other
  students' identities across classrooms they don't share.

## Known limitations (documented, not silently ignored)

- **No file upload endpoints are implemented.** The schema has
  `imageUrl`/`audioUrl` fields on `VocabularyCard` expecting the client to
  supply pre-hosted URLs (e.g. from an S3-compatible bucket managed
  outside this API). If direct upload is added later, it needs its own
  file-type/size validation and antivirus/content scanning — not covered
  by this build.
- **No "logout everywhere" / session management UI.** Refresh-token
  revocation currently happens only on logout or on detected token reuse.
- **No CAPTCHA or progressive backoff beyond the fixed-window rate
  limiter** on login/register — acceptable for an MVP behind a reasonable
  rate limit, but a dedicated brute-force protection service would be a
  recommended hardening step before wide public launch.
- **`effect` (transitive dependency of the Prisma CLI's `@prisma/config`)
  has a known ReDoS advisory** (GHSA-7589-6fvf-x4pw) with no fix available
  that doesn't force a major Prisma downgrade. This is a **devDependency /
  build-time tool only** — it is never bundled into the running server and
  does not process untrusted input in this project — so it was accepted
  rather than downgrading the whole ORM. Re-evaluate when Prisma ships a
  patched release.
- **Email verification is not implemented.** Registration immediately
  activates the account (`status: ACTIVE`). Adding email verification
  (status `PENDING` until confirmed) would be a natural follow-up.
- **Threat model excludes DDoS/infrastructure-level attacks** — those are
  the responsibility of the hosting platform (Vercel) and are out of
  scope for application-level code.
