# Environment Variables

Copy `.env.example` to `.env` and fill in real values. **Never commit
`.env`.** All variables are validated at startup by
`src/config/env.validation.ts` — the app refuses to boot if any required
variable is missing or malformed, rather than failing confusingly later.

| Variable | Required | Default | Description |
|---|---|---|---|
| `NODE_ENV` | no | `development` | `development` \| `production` \| `test`. |
| `PORT` | no | `4000` | HTTP port. |
| `API_PREFIX` | no | `api/v1` | Global route prefix. |
| `DATABASE_URL` | **yes** | — | Pooled Postgres connection string, used by the app at runtime. For Neon, this is the `-pooler` hostname. |
| `DIRECT_DATABASE_URL` | **yes** | — | Non-pooled Postgres connection string, used only by Prisma Migrate. For Neon, same hostname with `-pooler` removed. |
| `JWT_ACCESS_SECRET` | **yes** | — | Signing secret for access tokens. Generate with `openssl rand -hex 32`. Rotating it invalidates all outstanding access tokens. |
| `JWT_ACCESS_EXPIRES_IN` | no | `15m` | Access token lifetime (any `ms`-compatible string). |
| `JWT_REFRESH_SECRET` | **yes** | — | Reserved for future use; must still be set and distinct from the access secret even though refresh tokens are currently opaque random strings, not JWTs (see [AUTHENTICATION.md](AUTHENTICATION.md)). |
| `JWT_REFRESH_EXPIRES_IN` | no | `7d` | Refresh token lifetime. |
| `CORS_ORIGINS` | no | `http://localhost:3000` | Comma-separated allowlist of browser origins. |
| `THROTTLE_TTL` | no | `60` | Rate-limit window, in seconds. |
| `THROTTLE_LIMIT` | no | `100` | Max requests per window per client. |

## Generating secrets

```bash
openssl rand -hex 32
```

## Production / Vercel

Set the same variables in the Vercel project's Environment Variables UI
(or `vercel env add`). Use **different** `JWT_ACCESS_SECRET` /
`JWT_REFRESH_SECRET` values than local development, and point
`DATABASE_URL` / `DIRECT_DATABASE_URL` at your production Neon branch —
never reuse a development database as production. See
[DEPLOYMENT.md](DEPLOYMENT.md).
