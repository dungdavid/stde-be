# Deployment (Vercel)

## Why not just `app.listen()`?

NestJS's default bootstrap (`main.ts`) starts a long-lived HTTP server via
`app.listen(port)`. Vercel Functions are invoked per-request in a
serverless model — there is no persistent process to bind a port to, and
a function that calls `listen()` and never returns would simply hang
(or, worse, appear to "work" in `vercel dev` while failing in production).
**This project does not rely on `app.listen()` for the deployed app.**

## How this project is adapted

- `src/create-app.ts` extracts all app configuration (middleware, pipes,
  filters, Swagger, CORS) into `createApp()`, which returns a fully
  configured `INestApplication` **without** starting a listener.
- `src/main.ts` (used for local dev / any traditional host) calls
  `createApp()` and then `app.listen(port)`.
- `api/index.ts` is the Vercel serverless entrypoint. It calls
  `createApp()` once, runs `app.init()` (which executes Nest's module
  lifecycle hooks and finalizes route registration — the same thing
  `listen()` does internally before binding a port, just without the
  bind), and then forwards every invocation's `(req, res)` directly to
  the underlying Express instance via
  `app.getHttpAdapter().getInstance()`.
- The initialized app is cached in a module-level variable
  (`appPromise`), so **warm** invocations within the same function
  instance reuse it instead of re-running the whole Nest DI bootstrap
  per request. Cold starts still pay the bootstrap cost once.
- `vercel.json` rewrites every path to `/api/index`, so the single
  function handles the entire `/api/v1/*` surface (and `/api/docs`).

## Cold starts

Nest's DI container bootstrap (module resolution, provider instantiation)
takes a non-trivial amount of time on a cold start. This is unavoidable
with a full framework in a serverless function; mitigations already in
place:
- Caching the initialized app across warm invocations (above).
- `@nestjs/throttler` and other heavier providers are only instantiated
  once per cold start, not per request.

If cold-start latency becomes a problem in practice, consider Vercel's
"Fluid compute" / keep-warm options, or evaluate whether a traditional
always-on host (Railway, Fly.io, a small VM) is a better fit than
serverless for this workload — that tradeoff is a product decision, not
something to silently work around in code.

## Database connections in a serverless environment

Serverless functions can scale out to many concurrent instances, each
potentially opening its own database connection — this can exhaust a
traditional Postgres connection limit quickly. This project avoids that by
using **Neon's pooled connection string** (PgBouncer, hostname ending in
`-pooler`) as `DATABASE_URL` for all runtime queries. `DIRECT_DATABASE_URL`
(non-pooled) is used **only** by Prisma Migrate, which needs a direct
connection for advisory locks — see
[docs/ENVIRONMENT_VARIABLES.md](ENVIRONMENT_VARIABLES.md) and
[docs/DATABASE.md](DATABASE.md).

`prisma/schema.prisma`'s `generator client` block sets:

```prisma
binaryTargets = ["native", "rhel-openssl-3.0.x"]
```

so the Prisma query engine binary generated during the Vercel build is
compatible with Vercel's Node.js serverless runtime even if it differs
slightly from the build machine.

## Migrations are a manual, deliberate step — not part of the build

`package.json`'s `vercel-build` script runs only `prisma generate` — **it
deliberately does not run `prisma migrate deploy`.** Automatically
applying schema migrations on every deploy is risky (concurrent
deployments, a failed migration blocking an otherwise-fine code deploy,
no human checkpoint before a production schema change). Instead:

```bash
# Run manually, with production env vars, before deploying code that
# depends on the new schema:
DATABASE_URL=... DIRECT_DATABASE_URL=... npm run prisma:migrate:deploy
```

## Deployment steps

1. Push the repository to GitHub (see main README / project instructions
   — this step requires explicit approval before pushing).
2. Create a new Vercel project from the GitHub repo. Framework preset:
   **Other** (this is not a Next.js app).
3. In Vercel → Project → Settings → Environment Variables, set every
   variable from [docs/ENVIRONMENT_VARIABLES.md](ENVIRONMENT_VARIABLES.md)
   for the Production (and Preview, if used) environment. Use a
   **production** Neon branch/database — never point production at a
   development database.
4. Before the first deploy (and before any deploy that includes a new
   migration), run `prisma migrate deploy` manually against the
   production database as shown above.
5. Deploy. Vercel runs `npm run vercel-build` (`prisma generate`), then
   builds `api/index.ts` as a Node serverless function per `vercel.json`.
6. Verify:
   - `GET https://<your-domain>/api/v1/health` → `{"success":true,"data":{"status":"ok",...}}`
   - `GET https://<your-domain>/api/v1/health/ready` → confirms DB connectivity.
   - `GET https://<your-domain>/api/docs` → Swagger UI loads.
   - Run through at least one full workflow (register/login, create a
     vocabulary set, join a classroom) against the deployed URL.

## If Vercel turns out to be unsuitable

The adapter above (`createApp()` + `api/index.ts`) is the standard,
supported way to run NestJS on Vercel, and should work for this API's
request/response-per-invocation workload. The one scenario it does *not*
handle well is anything requiring a persistent in-process connection or
background scheduler (e.g. WebSockets, cron-like jobs) — this project has
neither. If that changes, or cold-start latency / Neon connection limits
prove unacceptable in practice, the recommended alternative is a
traditional long-running Node host (Railway, Fly.io, Render, or a small
VM) running `npm run start:prod` (`node dist/main.js`) unchanged — no code
changes needed, since `main.ts` never depended on the serverless adapter.
**Do not switch hosting providers without approval** — flag the tradeoff
and let the project owner decide.
