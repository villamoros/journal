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

The ES/EN home, archive, article detail, disciplines and series read published content from Hygraph. The bilingual reader area uses Clerk for identity and saves reading data in the current browser by account. The configured Clerk owner can open Journal Studio from **Mi espacio** or directly at `/admin`.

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

## Editorial setup

- Set `HYGRAPH_CONTENT_API_URL` for the intended environment. If using a private Content API, give `HYGRAPH_CONTENT_API_TOKEN` read access to the published editorial models.
- Publish each edition with a unique `routeKey` of the form `es/slug` or `en/slug`. Link both editions to the same `ArticleGroup` via `ArticleEdition.group` and its inverse `editions` for the language switch.
- Complete the `TextSection` fields `anchorId`, `heading`, `headingLevel`, and Rich Text `content` before publishing articles with body sections.
- Set `JOURNAL_SITE_URL` to the canonical origin to enable canonical URLs, language alternates, `/sitemap.xml`, `/es/rss.xml`, and `/en/rss.xml`.
- Draft previews are at `/admin/preview/es/<slug>` and `/admin/preview/en/<slug>`. The configured Clerk owner needs a server-only `HYGRAPH_PREVIEW_API_TOKEN` with read access to the draft content and its references.

## Journal Studio

- Set `HYGRAPH_STUDIO_API_TOKEN` locally to a server-only Hygraph **Content API** token with read access to both stages and related editorial models, plus create, update, delete, publish and unpublish permissions for `ArticleEdition`. The site keeps using the public credential for published content. Studio can use its own token for previews when the dedicated preview token is absent.
- Editorial lists and searches editions, creates drafts, and saves metadata and plain summaries with revision checks. Recover pending changes from the same browser tab. Edit rich summaries and body blocks in Hygraph. Publishing or withdrawing a draft requires confirmation of its language and route.
- Open **Editorial → Nuevo artículo** to create a draft. Use **Editar** on a row to open its editor. **Eliminar edición** permanently deletes the selected language edition after slug confirmation. It is distinct from withdrawing an edition while retaining its draft.
- Biblioteca and Calendario read published data. Editing series order and scheduling future publications are pending. Complete the Hygraph language enum and body schema before testing the full editorial workflow in both languages.
- Lectores reads the Clerk directory. Analítica shows account and catalog totals plus visible community activity from the local community database. Newsletter lists recent Brevo campaigns when the configured key has access.
- Newsletter drafts and calendar plans persist in `.journal-data/studio.sqlite` in development. For a local production build, set `JOURNAL_STUDIO_DB_PATH` to a file on a persistent disk. This adapter is disabled on Vercel. Calendar plans work as an internal agenda and newsletter drafts stay in Studio until a sending workflow is connected.

## Reader space

Sign in with Clerk and use the profile menu to open the library, reading progress, comments or preferences. To test with published content, save an article, open the library, and continue from a saved checkpoint. Automatic reading progress is opt-in under Preferences. Manual completion is available at the end of the article.

Reading data and preferences stay in the browser and are scoped to the active Clerk account in the Journal interface. This storage is accessible to someone with access to the browser profile. Cross-device synchronization, persistent profiles and notifications require an operational database decision. The existing Supabase migrations and webhooks remain separate from this local reader workflow.

## Community and moderation

With Node 24, `npm run dev` uses the local SQLite database at `.journal-data/community.sqlite`. To test the production build locally, set `JOURNAL_COMMUNITY_DB_PATH=.journal-data/community.sqlite` before running `npm start`. The database is shared by accounts using that server and persists across restarts. The SQLite adapter is for a single server with a persistent disk and is disabled on Vercel.

- Open `/es/comunidad` or `/en/comunidad` to browse threads. A Clerk session is required to post, reply, comment or report. Authors can edit for 15 minutes or withdraw their own visible entries.
- Comments attach to a published Hygraph edition and appear in the author's **My comments** page.
- Open `/admin/comunidad` with the configured Clerk owner account to review reports, hide or restore entries, and dismiss reports. Each decision has a required reason and is recorded in the audit table. Reports leave an entry visible until an owner decision.
- A shared production database and an approved quarantine policy are pending. Reactions are outside this increment.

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
# journal
