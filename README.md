# Villamoros Journal

Implementation of the bilingual editorial platform and Journal Studio.

## Architecture and endpoints

- Next.js Route Handlers on the default Node.js runtime.
- Environment validation without hard-coded credentials.
- Liveness at `GET /api/health/live`, readiness at `GET /api/health`, and owner-only diagnostics at `GET /api/health/diagnostics`.
- Signed Hygraph webhook receiver at `POST /api/webhooks/hygraph`.
- Signed Clerk profile synchronization at `POST /api/webhooks/clerk`.
- Public editorial contracts at `GET /api/editorial/articles` and
  `GET /api/editorial/articles/:slug`.
- `/` redirects to the Spanish home. Public editorial routes use `/es` and `/en`.
- Responsive article reading experience at `/es/articulos/[slug]` with table of contents,
  related series, recommendations and print-ready PDF output.
- Server-only owner authorization and PostgreSQL persistence.
- Unit and PostgreSQL integration tests for editorial, reader, privacy, and Studio workflows.

The ES/EN home, archive, article detail, disciplines and series read published content from Hygraph. Clerk provides identity, and PostgreSQL stores each account's reading data. The configured Clerk owner can open Journal Studio from **Mi espacio** or directly at `/admin`.

## Local setup

```powershell
npm ci
npm run test
npm run typecheck
npm run lint
npm run build
```

Use Node.js 24 (`.nvmrc`). Start from `.env.example` and keep credentials in the environment. Run `npm run db:migrate` against the intended development database, then `npm run dev`. For PostgreSQL integration tests, set `TEST_DATABASE_URL` to a disposable database with permission to create schemas. CI supplies this database. Without it, the PostgreSQL integration tests are skipped. `/api/health` reports readiness. The owner can check individual integrations in diagnostics.

| Environment | Clerk | PostgreSQL | Hygraph and Brevo |
| --- | --- | --- | --- |
| Local | Development instance and a local owner ID | Local database or Neon development branch | Development CMS and test credentials when exercising writes |
| Preview | Separate test identity and owner ID | Isolated Neon branch, migrated before testing | Test CMS content and a Brevo test account if campaign access is needed |
| Production | Production instance configured for the public domain and its owner ID | Production Neon branch | Published content access and narrowly scoped Studio credentials |

Set `JOURNAL_SITE_URL` to the public canonical origin in Production. Keep the public Clerk key and server secret from the same instance. `DATABASE_URL` is the application connection. `DATABASE_URL_UNPOOLED` is preferred by the migration script when present. Match both to the same intended branch. [Vercel environments](https://vercel.com/docs/deployments/environments)

The [CI workflow](.github/workflows/ci.yml) runs on pushes and pull requests once the repository is hosted on GitHub. It installs from the lockfile, runs lint, generates Next.js route types before type-checking, runs unit tests, builds the application, and scans Git history with Gitleaks.

## Editorial setup

- Set `HYGRAPH_CONTENT_API_URL` for the intended environment. If using a private Content API, give `HYGRAPH_CONTENT_API_TOKEN` read access to the published editorial models.
- Create each edition with a unique `routeKey` of the form `es/slug` or `en/slug`. The language switch requires both published editions to share an `ArticleGroup` via `ArticleEdition.group` and its inverse `editions`. Without that relation, the article links to the other language's archive.
- Complete the `TextSection` fields `anchorId`, `heading`, `headingLevel`, and Rich Text `content` before publishing articles with body sections.
- Set `JOURNAL_SITE_URL` to the canonical origin to enable canonical URLs, language alternates, `/sitemap.xml`, `/es/rss.xml`, and `/en/rss.xml`.
- Draft previews are at `/admin/preview/es/<slug>` and `/admin/preview/en/<slug>`. The configured Clerk owner needs a server-only `HYGRAPH_PREVIEW_API_TOKEN` with read access to the draft content and its references.

## Journal Studio

- Set `HYGRAPH_STUDIO_API_TOKEN` locally to a server-only Hygraph **Content API** token with read access to both stages and related editorial models, plus create, update, delete, publish and unpublish permissions for `ArticleEdition`. The site keeps using the public credential for published content. Studio can use its own token for previews when the dedicated preview token is absent.
- Open **Editorial → Nuevo artículo** and choose the edition language and slug. Upload a UTF-8 `.md` or `.markdown` file up to 150 kB, or choose **Escribir sin archivo**. Imports append to an existing draft. Studio opens the editor after it can read the confirmed revision. If an import cannot be confirmed, reload the draft to inspect it before submitting again.
- Use **Insertar bloque** for text headings, figures using published Hygraph assets, quotes, code and tables. The available options depend on the CMS schema and credentials. You can edit or remove existing supported blocks and full sections in Studio. The editor autosaves and retains a recovery copy in the same tab. Rich summaries that cannot round-trip through the plain-text field stay editable in Hygraph.
- Open the private preview, then publish or withdraw the selected edition. Withdrawal keeps the draft. Permanent deletion requires typing its slug. Verify the public route, listing, sitemap and RSS when releasing a change. For rename and historical redirects, follow the Sprint 4 procedure.
- **Biblioteca** displays the published hierarchy and chapter order. Change that hierarchy in Hygraph. **Calendario** shows published editions, saved drafts by their last update, scheduled editions and reminders in Bogotá time. In Editorial, choose **Publicar ahora** or **Programar publicación**. **Newsletter** saves bilingual drafts locally in PostgreSQL, previews saved text and reads recent campaigns from Brevo. Use Brevo for tests, scheduling and sends.
- **Lectores** reads the Clerk directory. **Analítica** reports operational counts from Clerk, Hygraph and PostgreSQL. See the [Studio operations handoff](docs/operacion-studio.md) for metric definitions, unavailable states, automation backlog and criteria for enabling audience analytics.

## Reader space

Sign in with Clerk and use the profile menu to open the library, reading progress, comments or preferences. To test with published content, save an article, open the library, and continue from a saved checkpoint. Automatic reading progress is opt-in under Preferences. Manual completion is available at the end of the article.

Saved articles, progress and reading preferences sync through PostgreSQL by Clerk account after the reader authorizes processing. A legacy browser snapshot can be imported if the account has no server data and the browser permits functional storage. Functional consent also controls the device theme cache.

The public footer links to the terms, data protection policy and cookie preferences in Spanish and English. The owner can inspect consent receipts and Clerk-triggered suppressions under **Registro de privacidad**. See the [privacy procedure](docs/privacidad-y-permisos.md) before processing requests. Change the version in `src/modules/privacy/contracts.ts` when updating the authorization requirements and policy effective date.

Signed-in readers can follow a series in its current language and receive new-article and discussion reply notifications in the header bell. These are in-app notifications associated with the authorized account. Readers can mark them as read or stop following a series.

## Community and moderation

Community data uses the same PostgreSQL database as Studio. The [legacy archive and retirement criteria](docs/operacion-studio.md#legado-y-retiro) cover previous SQLite and Supabase installations.

- Open `/es/comunidad` or `/en/comunidad` to browse threads. A Clerk session is required to post, reply, comment or report. Authors can edit for 15 minutes or withdraw their own visible entries.
- Comments attach to a published Hygraph edition and appear in the author's **My comments** page.
- Open `/admin/comunidad` with the configured Clerk owner account to review reports, hide or restore entries, and dismiss reports. Each decision has a required reason and is recorded in the audit table. Reports leave an entry visible until an owner decision.
- The final quarantine policy remains pending. Reactions are outside this increment.

## Production on Vercel and Neon

1. Connect the Neon integration to the Journal's Vercel project. Use separate database branches for Production, Preview and Development. Supply the pooled Neon URL as the server-only `DATABASE_URL`.
2. Run `npm run db:migrate` explicitly against each intended branch before deploying to it. The script prefers `DATABASE_URL_UNPOOLED` when present and applies the numbered SQL migrations with a transaction, lock and checksum. Use the direct Neon URL for migration jobs. Application startup and builds leave the database schema untouched.
3. Configure the Clerk signing secret and Hygraph signing secret and point their events to `/api/webhooks/clerk` and `/api/webhooks/hygraph`. The routes persist validated events in PostgreSQL. Older Supabase migrations are historical.
4. Verify HTTP 200 and `ready: true` at `/api/health`, then sign in and test a reader write, a community post and a Studio draft against the Preview database. See the [Sprint 1 runbook](docs/sprint-1-operaciones.md) for the identity rehearsal, database recovery and synthetic monitor.
5. For scheduled publication, set the same server-only `CRON_SECRET` in Vercel and GitHub Actions, and set the GitHub Actions variable `JOURNAL_SCHEDULER_ORIGIN` to the HTTPS origin of the intended deployment. Apply all migrations through `007` first. The workflow calls `/api/jobs/editorial` every five minutes on the default branch. Actual execution may be delayed. Changes to a scheduled revision require rescheduling from Studio. [GitHub Actions schedules](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#onschedule)

Start with the [Studio operations handoff](docs/operacion-studio.md) and the [Scrum plan and sprint evidence](docs/plan-scrum-deuda-tecnica.md). The early architecture and product decisions are in [`docs/fase-0/`](docs/fase-0/README.md).
See the [public Journal audit](docs/auditoria-journal-publico.md) for the remaining reader and privacy work.
