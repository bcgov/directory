# AGENTS.md

Repository facts for automated coding assistants. Teams may edit or remove this file.

## Layout
- B.C. government directory: a public site with optional BC Services Card and IDIR sign-in (BC Gov SSO standard realm; the CSS client id comes only from the `KEYCLOAK_CLIENT_ID` GitHub variable, never hard-code it)
- `backend/` (NestJS on Node.js 26, Prisma, stateless JWT verification with `jose`), `frontend/` (Vite, React, TanStack Router, Tailwind CSS v4, `oidc-client-ts`, Caddy), `shared/` (`@directory/shared`: Zod schemas and claim mapping used by both apps), `migrations/` (Flyway SQL in `migrations/sql/`, schema `directory`; `migrations/seed/` is the generated seed, a Flyway callback location)
- Every API payload has a Zod schema in `shared/src/schemas/`. Backend handlers declare it with `@ZodResponse(schema)` and validate input with `ZodValidationPipe`; the frontend fetches with `apiGet(path, schema)`. Import `z` from `@directory/shared`, not `zod`. Don't hand-write API types; infer them from the schemas.
- Every signed-in request is audited by `AccessAuditInterceptor` (`backend/src/access/`, ADR 0021), and so are public requests to handlers marked `@AuditAction(...)`, under the API's public session cookie with per-address limits (ADR 0022). Name a handler's action with `@AuditAction(...)`; an employee-profile handler uses `PROFILE_VIEW`, which counts toward the lookup limits, and calls `recordAuditDetail` with the person viewed. Endpoints for both audiences use `OptionalAuthGuard`; the frontend calls them with `apiGet(…, { renew: false })`. Never put search text, names, URLs or client addresses in audit rows.
- Styling is Tailwind only (theme tokens in `frontend/src/index.css`); don't add Bootstrap or other CSS frameworks.
- OpenShift templates (not Helm): `common/openshift.init.yml`, `common/openshift.database.yml` (Patroni on the `ghcr.io/bcgov/sso-spilo-17` image; keep the leader Service named `<name>-<zone>-database`), `common/openshift.backup.yml`, `backend/openshift.deploy.yml`, `frontend/openshift.deploy.yml`
- Workflows: `.github/workflows/` (PR deploys via `reusable-deploy.yml`, tests via `reusable-tests.yml`); integration and load tests in `common/tests/`
- HTTP requests: Prefer native `fetch` over Axios for new HTTP requests; use Axios only when native fetch is insufficient (e.g. upload progress tracking, complex interceptors).
- Architecture decisions: read `docs/adr/README.md` and the ADRs it lists for the area before changing code structure, API contracts, data handling, auth, logging or configuration. Record a new decision as a new ADR; never edit an accepted one.
- Ask before changing a data model, migration, API contract, auth, what personal data is shown or logged, or approved UX wording; other choices are yours, noted in the PR.

## Build, test, run
- Full stack locally: `docker compose up` (optional profiles: `schemaspy`, `caddy`)
- `npm ci` in `backend/` or `frontend/` also installs and builds `shared/` (postinstall). After changing a schema, run `npm run shared:build` there.
- Shared (`cd shared`): `npm run build`, `npm run lint`, `npm test`
- Backend (`cd backend`): `npm ci`, `npm run build`, `npm run lint`, `npm test`, `npm run test:cov`
- Frontend (`cd frontend`): `npm ci`, `npm run build`, `npm run lint`, `npm run typecheck`, `npm run test:unit`; e2e: `npx playwright install --with-deps chromium`, then `npx playwright test --project="chromium"`
- Backend and frontend images build from the repository root: `docker build -f backend/Dockerfile .` (ignore files: `*/Dockerfile.dockerignore`)
- Deploys to OpenShift Gold run from GitHub Actions, not from a workstation: PRs deploy previews, merges deploy TEST, and only a published GitHub release deploys PROD (`release.yml`). Don't add PROD deploys to `merge.yml`.
- `merge.yml` rebuilds all three images from `main` on every Merge run, and `:latest` and the bare `:<PR>` tag are written only there: don't add `triggers` or `tag_fallback` to that build, give `pr-close.yml` a `packages` input, or push the bare `:<PR>` tag from `pr-open.yml`. Cut a release only from a commit whose Merge run built images. On a Merge run that isn't the newest, don't use "Re-run failed jobs" or "Re-run job"; re-run the newest Merge run or push to `main`.
- Every ready PR deploys a preview and runs the tests unless it targets `main` and changes only `*.md`, `docs/` or `LICENSE` (the `changes` job in `pr-open.yml`). Don't add a `triggers` list to `deploys`: PR Results passes when Deploys and Tests are skipped, so an unlisted file would merge untested. A draft run's results report as `<name> (draft)` for the same reason; keep that name on all three required results (PR, Analysis, Validate).
- PR preview hosts are `directory-<PR mod 50>.apps.gold.devops.gov.bc.ca`, because Keycloak redirect URIs can't use wildcard hostnames; keep the `SLOT` plumbing in `pr-open.yml`, `reusable-deploy.yml` and `reusable-tests.yml`
- The seed data (`migrations/seed/`) loads only in local Docker, PR previews and TEST; never set the seed switch (`seed` in `reusable-deploy.yml`, `FLYWAY_LOCATIONS`) in `release.yml` or for PROD (ADR 0020)
- Keep the session-timeout policy (25-minute idle timeout, warning at 20) under the realm's 30-minute refresh token; see `frontend/src/auth/SessionTimeout.tsx`

## Secrets in workflow logs
- Never put `${{ secrets.* }}` straight into a `run:` script or a deployer `parameters:` line: pass it through `env:` and reference `"$NAME"`, so the log shows the reference, not the value.
- Never print rendered templates, `oc get secret`, `-o yaml`/`-o json` of Secrets, base64 values or env dumps, and don't add `set -x` where a secret is in scope. GitHub masks only exact secret strings; generated values (the Patroni passwords) and encoded copies are not masked.
- Keep `bcgov/action-deployer-openshift` at v4.2.3 or later: it writes rendered templates to a private file and its `debug` output lists object names only.

## Shared actions
- Uses bcgov shared actions and workflows (`bcgov/action-*`, `bcgov/actions/*`, `bcgov/actions-openshift/*`, `bcgov/quickstart-openshift-helpers`). Use them as provided; don't copy or fork them.
- Never pin `@main`. Pin bcgov shared actions to a published release SHA with a `# vX.Y.Z` comment.
- Vanity Route TLS (`bcgov/actions-openshift/cert-keeper`) is strictly managed via the standalone workflow `.github/workflows/cert-keeper.yml` (daily schedule and `workflow_dispatch`, runs only when `vars.ROUTE_HOST` is set, uses the `prod` environment). Never embed `cert-keeper` into `pr-open.yml`, `merge.yml`, `release.yml`, or continuous deployment pipelines.

## Settings
- Automated agents must not change repository or organization settings. Settings changes are made by a person on the team with the setup scripts in `scripts/`; agents may run them only without `--apply`, which previews.
- After a repository is created from the template, suggest running `scripts/setup.sh`.
