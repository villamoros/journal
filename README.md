# Villamoros Journal

Implementation of the bilingual editorial platform and Journal Studio.

## Current increment

- Next.js Route Handlers on the default Node.js runtime.
- Environment validation without hard-coded credentials.
- Liveness at `GET /api/health/live`, readiness at `GET /api/health`, and owner-only diagnostics at `GET /api/health/diagnostics`.
- Signed Hygraph webhook receiver at `POST /api/webhooks/hygraph`.
- Signed Clerk profile synchronization at `POST /api/webhooks/clerk`.
- Public editorial contracts at `GET /api/editorial/articles` and
  `GET /api/editorial/articles/:slug`.
- Responsive public home page at `/`, based on the approved high-fidelity mockup.
- Responsive article reading experience at `/es/articulos/[slug]` with table of contents,
  related series, recommendations and print-ready PDF output.
- Server-only owner authorization and PostgreSQL persistence.
- Unit tests for configuration and webhook signature verification.

The ES/EN home, archive, article detail, disciplines and series read published content from Hygraph. Clerk provides identity, and PostgreSQL stores each account's reading data. The configured Clerk owner can open Journal Studio from **Mi espacio** or directly at `/admin`.

## Local setup

```powershell
npm ci
npm run test
npm run typecheck
npm run lint
npm run build
```

Use Node.js 24 (`.nvmrc`). Set `DATABASE_URL` in `.env.local` to a local PostgreSQL database or a Neon development branch and run `npm run db:migrate`. For PostgreSQL integration tests, set `TEST_DATABASE_URL` to a dedicated disposable database with permission to create schemas. CI supplies this database. Without it, the PostgreSQL integration tests are skipped. `/api/health` reports readiness. The owner can check individual integrations in diagnostics.

The [CI workflow](.github/workflows/ci.yml) runs on pushes and pull requests once the repository is hosted on GitHub. It installs from the lockfile, runs lint, generates Next.js route types before type-checking, runs unit tests, builds the application, and scans Git history with Gitleaks.

## Editorial setup

- Set `HYGRAPH_CONTENT_API_URL` for the intended environment. If using a private Content API, give `HYGRAPH_CONTENT_API_TOKEN` read access to the published editorial models.
- Publish each edition with a unique `routeKey` of the form `es/slug` or `en/slug`. Link both editions to the same `ArticleGroup` via `ArticleEdition.group` and its inverse `editions` for the language switch.
- Complete the `TextSection` fields `anchorId`, `heading`, `headingLevel`, and Rich Text `content` before publishing articles with body sections.
- Set `JOURNAL_SITE_URL` to the canonical origin to enable canonical URLs, language alternates, `/sitemap.xml`, `/es/rss.xml`, and `/en/rss.xml`.
- Draft previews are at `/admin/preview/es/<slug>` and `/admin/preview/en/<slug>`. The configured Clerk owner needs a server-only `HYGRAPH_PREVIEW_API_TOKEN` with read access to the draft content and its references.

## Journal Studio

- Set `HYGRAPH_STUDIO_API_TOKEN` locally to a server-only Hygraph **Content API** token with read access to both stages and related editorial models, plus create, update, delete, publish and unpublish permissions for `ArticleEdition`. The site keeps using the public credential for published content. Studio can use its own token for previews when the dedicated preview token is absent.
- Editorial lists and searches editions and creates drafts. The writing surface autosaves headings, emphasis, inline code and links to Hygraph and opens a private preview using the public article renderer. Recover pending changes from the same browser tab. Each Hygraph environment needs the optional fields `anchorId` and `heading` as Single line text, `headingLevel` as Integer, and `content` as Rich Text in `TextSection`. Use **Insertar bloque** to add a published Hygraph image with alt text and a caption, an attributed quote, or a code sample with a language. Edit inserted blocks and rich summaries in Hygraph. Publishing or withdrawing a draft requires confirmation of its language and route.
- Open **Editorial → Nuevo artículo** to create a draft. Use **Editar** on a row to open its editor. **Eliminar edición** permanently deletes the selected language edition after slug confirmation. It is distinct from withdrawing an edition while retaining its draft.
- Biblioteca and Calendario read published data. Editing series order and scheduling future publications are pending. Complete the Hygraph language enum and body schema before testing the full editorial workflow in both languages.
- Lectores reads the Clerk directory. Analítica shows account and catalog totals plus visible community activity from PostgreSQL. Newsletter lists recent Brevo campaigns when the configured key has access.
- Newsletter drafts and calendar plans persist in PostgreSQL. Calendar plans work as an internal agenda and newsletter drafts stay in Studio until a sending workflow is connected.

## Reader space

Sign in with Clerk and use the profile menu to open the library, reading progress, comments or preferences. To test with published content, save an article, open the library, and continue from a saved checkpoint. Automatic reading progress is opt-in under Preferences. Manual completion is available at the end of the article.

Saved articles, progress and reading preferences sync through PostgreSQL by Clerk account after the reader authorizes processing. On the first access from a browser with existing saved data, the app imports that snapshot if the account has no server data yet. Existing server data takes priority. The optional device theme cache requires consent, and Studio keeps an emergency copy of unsaved edits for the current tab.

The public footer links to the terms, data protection policy and cookie preferences in Spanish and English. The owner can open **Registro de privacidad** in Studio to inspect consent receipts. Change the version in `src/modules/privacy/contracts.ts` when updating the authorization requirements and policy effective date.

## Community and moderation

Community data uses the same PostgreSQL database as Studio. Stop writes from the old app and run `npm run db:import-sqlite` to count records in the former local files. If records exist, back up both files and run `npm run db:import-sqlite -- --apply` with the intended target database. Imports use a transaction and a per-source marker to prevent replay. Custom legacy paths can be provided through `JOURNAL_COMMUNITY_DB_PATH` and `JOURNAL_STUDIO_DB_PATH` for the import command.

- Open `/es/comunidad` or `/en/comunidad` to browse threads. A Clerk session is required to post, reply, comment or report. Authors can edit for 15 minutes or withdraw their own visible entries.
- Comments attach to a published Hygraph edition and appear in the author's **My comments** page.
- Open `/admin/comunidad` with the configured Clerk owner account to review reports, hide or restore entries, and dismiss reports. Each decision has a required reason and is recorded in the audit table. Reports leave an entry visible until an owner decision.
- The final quarantine policy remains pending. Reactions are outside this increment.

## Production on Vercel and Neon

1. Connect the Neon integration to the Journal's Vercel project. Use separate database branches for Production, Preview and Development. Supply the pooled Neon URL as the server-only `DATABASE_URL`.
2. Run `npm run db:migrate` explicitly against each intended branch before deploying to it. The script prefers `DATABASE_URL_UNPOOLED` when present and applies the numbered SQL migrations with a transaction, lock and checksum. Use the direct Neon URL for migration jobs. Application startup and builds leave the database schema untouched.
3. Configure the Clerk signing secret and Hygraph signing secret and point their events to `/api/webhooks/clerk` and `/api/webhooks/hygraph`. The routes persist validated events in PostgreSQL. Older Supabase migrations are historical.
4. Verify HTTP 200 and `ready: true` at `/api/health`, then sign in and test a reader write, a community post and a Studio draft against the Preview database. See the [Sprint 1 runbook](docs/sprint-1-operaciones.md) for the identity rehearsal, database recovery and synthetic monitor.

Start with the [operational handoff](docs/fase-0/README.md#handoff-operativo) for current status, open decisions, and the next editorial increment. Architecture and product decisions live in [`docs/fase-0/`](docs/fase-0/README.md).
See the [public Journal audit](docs/auditoria-journal-publico.md) for the remaining reader and privacy work.
# journal
