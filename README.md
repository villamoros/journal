# Villamoros Journal

Implementation of the bilingual editorial platform and Journal Studio.

## Current increment

- Next.js Route Handlers on the default Node.js runtime.
- Environment validation without hard-coded credentials.
- Liveness/readiness endpoint at `GET /api/health`.
- Signed Hygraph webhook receiver at `POST /api/webhooks/hygraph`.
- Signed Clerk profile synchronization at `POST /api/webhooks/clerk`.
- Public editorial contracts at `GET /api/editorial/articles` and
  `GET /api/editorial/articles/:slug`.
- Responsive public home page at `/`, based on the approved high-fidelity mockup.
- Responsive article reading experience at `/es/articulos/[slug]` with table of contents,
  related series, recommendations and print-ready PDF output.
- Server-only owner authorization and Clerk-authenticated Supabase client.
- Initial Supabase/Postgres migration with Clerk-aware RLS.
- Unit tests for configuration and webhook signature verification.

The public ES/EN routes and four Spanish account screens have frontend implementations.
The editorial CMS contract and account persistence are still incomplete. Journal Studio is documented in mockups.

## Local setup

```powershell
npm ci
npm run test
npm run typecheck
npm run lint
npm run build
```

Use Node.js 24 (`.nvmrc`). For local provider configuration, copy `.env.example` to `.env.local` when you need to set credentials. `/api/health` reports `degraded` until the external integrations are configured. Do not add secret values to committed files.

The [CI workflow](.github/workflows/ci.yml) runs on pushes and pull requests once the repository is hosted on GitHub. It installs from the lockfile, runs lint, generates Next.js route types before type-checking, runs unit tests, builds the application, and scans Git history with Gitleaks.

## External setup still required

1. Create/configure Clerk, Supabase, Hygraph and Brevo projects.
2. Enable Clerk as a native third-party auth provider in Supabase.
3. Apply the SQL migrations in `supabase/migrations/`.
4. Configure a Hygraph webhook secret and point it to `/api/webhooks/hygraph`.
5. Configure Clerk user lifecycle events at `/api/webhooks/clerk`.
6. Add environment values locally and in the deployment platform.

`NEXT_PUBLIC_SUPABASE_URL` must be the project origin only (for example,
`https://project-ref.supabase.co`), without `/rest/v1`.

Start with the [operational handoff](docs/fase-0/README.md#handoff-operativo) for current status, open decisions, and the next editorial increment. Architecture and product decisions live in [`docs/fase-0/`](docs/fase-0/README.md).
