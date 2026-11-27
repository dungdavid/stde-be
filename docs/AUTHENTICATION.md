# Authentication & Authorization

## Password storage

Passwords are hashed with **Argon2id** (`argon2` package,
`argon2.argon2id`), never stored or logged in plaintext. Minimum 8
characters, must contain at least one letter and one number
(`RegisterDto`).

## Tokens

Two distinct token types, deliberately not both JWTs:

- **Access token** — a signed JWT (`JWT_ACCESS_SECRET`, default 15 min
  expiry), payload `{ sub: userId, email }`. Sent in
  `Authorization: Bearer <token>`, verified statelessly by
  `JwtAccessStrategy`, which also re-checks the user's `status` in the DB
  on every request (so a suspended account loses access immediately
  without waiting for token expiry).
- **Refresh token** — a 64-byte random hex string (not a JWT), default 7
  day expiry. Only its SHA-256 hash is ever stored
  (`RefreshToken.tokenHash`); the raw value is sent to the browser as an
  **httpOnly, SameSite=Lax** cookie scoped to `/api/v1/auth`, and
  `Secure` in production. It is never returned in a JSON body, to limit
  exposure to XSS.

## Rotation & revocation

Every call to `POST /auth/refresh`:
1. Hashes the incoming cookie value and looks up the matching
   `RefreshToken` row.
2. Rejects if missing, already `revokedAt`, or expired.
3. **Reuse detection:** if the token was already revoked (i.e. someone
   replayed an old, already-rotated token), every active refresh token for
   that user is revoked immediately as a theft-containment measure, and
   the request is rejected.
4. Issues a brand-new access + refresh token pair and marks the old
   refresh token revoked — one-time-use rotation.

`POST /auth/logout` revokes the current refresh token and clears the
cookie. There is no "logout everywhere" endpoint yet; revoking all tokens
currently only happens automatically on reuse detection.

## Guards

- `JwtAuthGuard` is registered **globally** (`APP_GUARD` in
  `AppModule`) — every route requires a valid access token by default.
  Opt out with `@Public()`.
- `RolesGuard` is also global, reading `@Roles(...)` metadata. No
  `@Roles()` on a route means "any authenticated role."
- `ThrottlerGuard` is global too, rate-limiting every route
  (`THROTTLE_LIMIT` requests per `THROTTLE_TTL` seconds, default
  100/60s). `/auth/register` and `/auth/login` additionally use a
  tighter `@Throttle({ limit: 10, ttl: 60_000 })` to slow brute-force
  login/registration attempts.

## Resource-level authorization (beyond RBAC)

Role checks alone cannot express "this teacher owns this classroom" or
"this student is a member of this classroom." Every service enforces
these explicitly — the frontend-supplied resource ID is only ever used to
*look up* a row; the *authenticated user from the JWT* is the only
trusted identity for ownership checks. Representative examples (see
[ARCHITECTURE.md](ARCHITECTURE.md) for the full module list):

| Rule | Enforced in |
|---|---|
| A teacher can only edit/delete/publish vocabulary sets they own. | `VocabularySetsService.assertCanModify` |
| A teacher can only manage classrooms they own. | `ClassroomsService.assertIsOwner` |
| A student can only view a classroom they are an active member of. | `ClassroomsService.assertCanView` |
| A student can only start/complete *their own* assignment submission, and only for a classroom they belong to. | `AssignmentsService.assertCanView` + submission lookup keyed by `(assignmentId, studentId)` |
| A teacher can only assign vocabulary sets they own (or public/published ones). | `AssignmentsService.create` |
| A student cannot see quiz answer keys before attempting; a non-owner cannot see them at all. | `QuizzesService.findOneOrThrow` (strips `isCorrect`) |
| A student can only see their own `/analytics/student/me` (no `:id` parameter exists — the endpoint cannot target another student by construction). | `AnalyticsController` |
| A teacher can only see classroom analytics for classrooms they own. | `AnalyticsService.assertOwnsClassroom` |
| Only ADMIN can manage grades/topics/user status. | `@Roles(ADMIN)` + no ownership concept applies |

ADMIN bypasses ownership checks everywhere but still goes through the same
role-and-resource-check code paths (no separate "admin API").
