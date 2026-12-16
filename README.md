[![Apache 2.0 License](https://img.shields.io/github/license/bcgov/directory.svg)](/LICENSE)
[![Lifecycle](https://img.shields.io/badge/Lifecycle-Experimental-339999)](https://github.com/bcgov/repomountie/blob/master/doc/lifecycle-badges.md)
[![Merge](https://github.com/bcgov/directory/actions/workflows/merge.yml/badge.svg)](https://github.com/bcgov/directory/actions/workflows/merge.yml)
[![Analysis](https://github.com/bcgov/directory/actions/workflows/analysis.yml/badge.svg)](https://github.com/bcgov/directory/actions/workflows/analysis.yml)

# B.C. government directory

A public directory of B.C. government contacts: program contact lines, ministries, ministers and deputy ministers. Anyone can search it without signing in. People can also sign in with the **BC Services Card app** (the public) or **IDIR** (government employees), so that features such as employee lookup can be limited to signed-in users.

The repository started from [bcgov/quickstart-openshift](https://github.com/bcgov/quickstart-openshift). Its pipeline, OpenShift templates and setup scripts are kept. The sample application has been replaced.

## Status

| Area | State |
|---|---|
| Splash page ("Find a contact") | Searches ministries, offices and program contacts through the public `GET /api/v1/search`, 10 per page, with the search and page number in the URL. With no search it shows the Service BC callout; topic cards come later (GPD-27). Ministry cards show the current minister (or premier) and first deputy minister by name, marked when acting, and link to the ministry page. Anonymous searches are limited per session and per internet address ([ADR 0022](docs/adr/0022-public-sessions-and-client-limits.md)); signed-in searches are not limited. |
| Browse ministries | Lists every public, active ministry and office by group, each with its minister (or the Premier) and deputy, through the public `GET /api/v1/ministries`. Each card links to its ministry page at `/browse-ministries/<publicId>`, which shows the breadcrumb, the name, the ministry's leadership with each office's contact (only the acting holder while there is one), and a side panel with general and media enquiries and the ministry's programs. A ministry with no general enquiries office shows the Service BC lines. |
| Check if a contact is real, Employee lookup | Placeholder pages ("Coming soon"). |
| Sign-in (BC Services Card, IDIR) and session timeout | Done. |
| Directory data model and API | Provisional tables exist for organizations and units, program contacts and ministry leadership (see [docs/data-model.md](docs/data-model.md)), seeded in local Docker, PR previews and TEST. The API serves ministries and offices (by name, group or keyword) and program contacts through `GET /api/v1/search`, with ministry leaders on ministry results by name; `GET /api/v1/ministries` and `GET /api/v1/ministries/:publicId` serve Browse ministries and the ministry page, with its leadership, offices and programs. There are no people endpoints or other endpoints yet. |

## Architecture

```
browser ── Caddy (frontend pod: SPA + /api reverse proxy + Coraza WAF) ── NestJS API (backend pod) ── PostgreSQL (Patroni)
   │                                                                          │
   └──── BC Gov SSO (Keycloak, standard realm) ◄── JWKS (token signature) ─────┘
```

| Folder | What it is |
|---|---|
| `frontend/` | React 19, Vite, TanStack Router, **Tailwind CSS v4**. Served by Caddy with the Coraza WAF. |
| `backend/` | NestJS 12 on **Node.js 26 LTS**, TypeScript, Prisma 7. Stateless: no server sessions; every request carries its own token. |
| `shared/` | `@directory/shared`: the **Zod schemas** for every API payload, used by both the backend and the frontend. See [Shared schemas](#shared-schemas). |
| `migrations/` | Flyway SQL for the `directory` schema (`sql/`) and the generated seed (`seed/`). |
| `common/` | OpenShift templates for the Patroni database, network policies and backups; integration and load tests. |
| `.github/workflows/` | Build, deploy and test on pull requests, merges and releases. |

Architecture decisions are recorded in [`docs/adr/`](docs/adr/README.md).

## Run it locally

You need Node.js 26 and Docker.

### Everything in containers

The client id isn't in the repository. Put it in a root `.env` (gitignored), which docker compose reads:

```bash
echo "KEYCLOAK_CLIENT_ID=<client id from the CSS app>" > .env
docker compose up
```

- Frontend: http://localhost:3000
- Backend: http://localhost:3001/api (Swagger at `/api/docs`)
- PostgreSQL on port 5432, migrated by Flyway on start-up. The local database also comes with the seed data (see [Seed data](#seed-data)).

Add `--profile caddy` to also serve the production frontend image at http://localhost:3005, or `--profile schemaspy` to document the schema into `./output`.

### Without Docker for the apps

Each app reads its local settings from a gitignored `.env.local`. Copy the committed template and set the client id (from the CSS app); the other values work as they are:

```bash
cp backend/.env.example backend/.env.local
cp frontend/.env.example frontend/.env.local
```

Then:

```bash
docker compose up database migrations                 # PostgreSQL on 5432
cd backend && npm install && npm run start:dev        # http://localhost:3001/api
cd frontend && npm install && npm run dev             # http://localhost:3000, proxies /api to 3001
```

Variables already set in the shell or by docker compose win over `.env.local`. The files never reach an image (`Dockerfile.dockerignore`) or the unit tests (the frontend's Vitest reads env files only from `src/test/`).

`npm install` in `backend/` or `frontend/` also installs and builds `shared/` (a `postinstall` step), so the schemas are ready to import. After you change a schema, run `npm run shared:build` in either app, or `npm run build` in `shared/`.

### Signing in locally

Local sign-in goes to the **dev** BC Gov SSO realm. The CSS integration must have `http://localhost:3000/*` among its dev redirect URIs. Without it, Keycloak refuses the redirect; the rest of the site still works.

## Checks

| Where | Command |
|---|---|
| `shared/` | `npm run lint` (ESLint and type check), `npm test` |
| `backend/` | `npm run lint`, `npm run format:check`, `npm test`, `npm run test:cov`, `npm run build` |
| `frontend/` | `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm run test:unit`, `npm run build` |
| `frontend/` e2e | `npx playwright install --with-deps chromium`, then `E2E_BASE_URL=http://localhost:3000/ E2E_SEEDED=true npx playwright test --project=chromium` (`E2E_SEEDED=true` runs the tests that need the seed, which `docker compose up` loads) |
| `common/tests/integration` | `API_NAME=nest BASE_URL=http://localhost:3001 node src/main.ts` |

## Shared schemas

Every API request and response is described once, as a Zod schema in `shared/src/schemas/`. Both sides import it from `@directory/shared`, so the contract cannot drift silently:

- **Backend.** `@ZodResponse(schema)` on a handler parses the response before it is sent. Unknown fields are stripped, so nothing leaks by accident. A handler that breaks the contract returns a 500 and logs the mismatch. `new ZodValidationPipe(schema)` validates request bodies, queries and params, and returns a 400 listing each problem.
- **Frontend.** `apiGet(path, schema)` in `src/services/apiFetch.ts` parses every response. A response that does not match throws `ApiContractError` instead of rendering half a page.
- **Types.** Use `z.infer<typeof schema>`. The exported types (`SessionUser`, `ProgramContact`, ...) are inferred from the schemas, never written by hand.

`@directory/shared` re-exports `z`, so the apps build schemas with the same Zod instance. Import `z` from `@directory/shared`, not from `zod`.

The search schemas (`searchQuerySchema`, `searchResultsSchema`) define `GET /api/v1/search`. Each result has a `type`, `program` or `ministry`, and `type` is also an optional query filter; with none, the list holds ministries first, then programs. A ministry result carries its `leader` and `deputy` as a name and an acting flag, with no person id. The frontend reads results only through `src/services/search.ts`. The ministry schemas (`ministryListSchema`, `ministryPageSchema`) define `GET /api/v1/ministries` and `GET /api/v1/ministries/:publicId`, read through `src/services/ministries.ts`. A page carries each position's title, current holder and office contact, its general and media enquiries and its programs, with no person, position or office id. An unknown, non-public, ended, future-dated or wrong-type id returns the same 404, and a malformed id returns 400.

To add an endpoint:

1. Add or extend a schema in `shared/src/schemas/` and export it from `shared/src/index.ts`.
2. In the backend, return it from a handler decorated with `@ZodResponse(schema)`.
3. In the frontend, fetch it with `apiGet('/v1/...', schema)`.

## Database schema

The Flyway SQL in `migrations/sql/` is the source of truth. A schema change is a new `V<next>__*.sql` file, never an edit to one that has run, plus the matching model in `backend/prisma/schema.prisma`. Nothing runs `prisma migrate` or `db push`; Prisma only generates the client.

Nothing in CI compares the models with the SQL, so check it yourself. Migrate a scratch database with Flyway, then run this in `backend/`:

```bash
DATABASE_URL='postgresql://postgres:default@localhost:5432/postgres?schema=directory' \
  npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma
```

The only difference it should report is the removed `flyway_schema_history` table, which is deliberately not modelled. It does not see check constraints; the migration is the only source for those. The database only defaults `created_at` and `updated_at`: Prisma sets `updated_at` on update, so raw SQL updates must set it themselves.

How public records are identified in the API is set by [ADR 0018](docs/adr/0018-public-identifiers.md); how they are ended instead of deleted, by [ADR 0019](docs/adr/0019-effective-dating-no-deletes.md).

How organizations, units and programs fit together is drawn in [docs/data-model.md](docs/data-model.md); for the table layout, run the SchemaSpy profile.

### Seed data

How the seed loads and is reloaded; what it holds is in [docs/data-model.md](docs/data-model.md#seed-data), and the decision is [ADR 0020](docs/adr/0020-seed-data-in-previews-and-test.md).

- **Local Docker.** `docker compose up` (or `docker compose up database migrations`) loads it through the `migrations` service, once, into an empty database. To reload it, run `docker compose down -v` first. To skip it on a fresh database, run `FLYWAY_LOCATIONS=filesystem:/flyway/sql docker compose up`; that does not remove rows already loaded.
- **OpenShift.** `pr-open.yml` and `merge.yml` pass `seed: true` to `reusable-deploy.yml`, which adds the seed location to the `migrations` initContainer. `release.yml` never does, and the workflow refuses to deploy PROD with the seed on. A redeploy changes nothing, so a change to the seed rows reaches an environment only when its database is reset.
- **Refreshing TEST.** A person with namespace access resets TEST's database. These steps have not been run on OpenShift, and they delete all TEST data.
  1. Confirm with `oc project` that you are in the TEST namespace.
  2. Scale the `directory-test-backend` deployment to 0 replicas.
  3. On the Patroni leader pod, as the application user from the `directory-test-database` secret, run `DROP SCHEMA directory CASCADE`.
  4. Scale the backend back up. Flyway rebuilds the schema and loads the seed.
- **If the database already has other data.** The seed does not load and logs a warning in the `migrations` log (`Other organization, topic or person rows found; not seeding`). A failed load leaves no rows, and the rollout fails. Turning the seed off later does not remove rows that were loaded.

## Sign-in and sessions

Both identity providers use the BC Gov SSO **standard realm**, through the directory's CSS integration. Its client id is not in the repository: deploys take it from the `KEYCLOAK_CLIENT_ID` GitHub variable, and local runs from `.env.local` (or the root `.env` for docker compose). It is a public client, using Authorization Code with PKCE (`oidc-client-ts`). The approach is ported from nr-fsp (nr-fspts).

| Button | `kc_idp_hint` | Normalised provider |
|---|---|---|
| Log in with BC Services Card app | the client id | `BCSC` |
| Government employee (IDIR) | `bcgovidir` | `IDIR` |

The aliases are also how a token's provider is recognised: a token from any other alias is refused. To change them, set `VITE_KEYCLOAK_IDIR_IDP_HINT` / `VITE_KEYCLOAK_BCSC_IDP_HINT` on the frontend and `KEYCLOAK_IDIR_IDP_ALIAS` / `KEYCLOAK_BCSC_IDP_ALIAS` on the backend, to the same values. Token claims are mapped to a `SessionUser` by `toSessionUser` in `shared/src/claims.ts`, the same code on both sides.

**Backend.** `AuthGuard` verifies the bearer token locally against the realm's JWKS, which `jose` caches and refetches on key rotation. It checks the signature, `iss`, `exp`, `azp` (must be the directory's client id) and the identity provider. There is no introspection call and no session store. The site is public by default, so guard individual controllers with `@UseGuards(AuthGuard)` and read the caller with `@CurrentUser()`. `GET /api/v1/me` is the example.

**Frontend.** Tokens live in `sessionStorage`: they survive a reload but not a closed tab. `apiFetch` attaches the access token, renewing it first when it has under a minute left.

**Session timeout** (`src/auth/SessionTimeout.tsx`, the same policy as nr-fsp):

- The realm issues 5-minute access tokens and 30-minute refresh tokens. The idle timeout is **25 minutes**, so "Stay logged in" always has a working refresh token behind it.
- At **20 minutes idle** a warning dialog opens with a live countdown. It cannot be dismissed with Escape or a click outside. The user chooses **Stay logged in**, which renews the session, or **Log out**. The countdown turns red in the last 30 seconds.
- Activity before the warning resets the clock. Activity also keeps the access token fresh (at most once a minute), so someone reading without making API calls is not cut off.
- At 25 minutes the user is signed out through Keycloak. The home page then explains why.
- The guard is inert under automated browsers (`navigator.webdriver`), so e2e runs don't rotate shared refresh tokens.

Logout is chained, as in nr-fsp: Siteminder's logoff first, then Keycloak's end-session with `id_token_hint`, then the home page. IDIR keeps its own Siteminder session, and without the chain the next login would skip the password prompt (sso-docs, "SiteMinder (IDIR / IDIR - MFA) — Chained Logout"). For BC Services Card the Siteminder step is a no-op.

## Deployment (OpenShift Gold)

Deployments run from GitHub Actions, never from a workstation.

| Event | Where | Frontend host |
|---|---|---|
| Pull request | `<plate>-dev` | `directory-<PR mod 50>.apps.gold.devops.gov.bc.ca` |
| Merge to `main` | TEST | `directory-test.apps.gold.devops.gov.bc.ca` |
| Published GitHub release | PROD | `directory-prod.apps.gold.devops.gov.bc.ca` |

**PROD deploys only from a release** (the nr-fsp model). Merges deploy and test in TEST. To ship to PROD, publish a GitHub release from a commit on `main` (for example `v0.1.0`). `release.yml` finds the images that commit's Merge run built, tags them with the release name, deploys that tag to PROD, syncs the Sysdig alerts and moves the `:prod` tag. Nothing is rebuilt, so PROD runs exactly what TEST ran. See [ADR 0017](docs/adr/0017-release-based-prod-deploys.md).

**Database: Patroni.** PostgreSQL 17 runs as a Patroni cluster, the way BC Gov SSO runs it: the `ghcr.io/bcgov/sso-spilo-17` image (see `docker/patroni` in bcgov/sso-keycloak), with the Kubernetes API as its consensus store (`common/openshift.database.yml`, modelled on the patroni chart in bcgov/sso-helm-charts). TEST and PROD have 3 members; PR previews have 1. The app connects to the leader through `<name>-<zone>-database`, as before; replicas serve reads through `<name>-<zone>-database-readonly`. On first start, a post-init script creates the app's database and owner role from the app Secret. Deploys are create-only for the database: a missing cluster is created, an existing one is left alone, so a deploy never restarts it. Template changes (image, replicas, volume size) reach a running database only when someone applies them deliberately. Local development uses a plain PostgreSQL 17 container. See [ADR 0016](docs/adr/0016-patroni-database.md).

**Why PR hosts are numbered mod 50.** Keycloak does not accept wildcard hostnames in redirect URIs. The dev CSS integration therefore needs these 50 fixed redirect URIs, registered once (the nr-hbs scheme):

```
https://directory-0.apps.gold.devops.gov.bc.ca/*  …  https://directory-49.apps.gold.devops.gov.bc.ca/*
http://localhost:3000/*
```

TEST needs `https://directory-test.apps.gold.devops.gov.bc.ca/*`, and PROD its exact host (and the vanity host, once there is one; wildcards are not allowed in PROD). OpenShift objects keep the full PR number. Two PRs open at once in the same slot (for example 7 and 57) collide, and the second PR's Route is not admitted until the first closes.

**Images.** The backend and frontend images are built from the **repository root** (`docker build -f backend/Dockerfile .`) so they can include `shared/`. Each has its own `Dockerfile.dockerignore`. The frontend image reads its settings at start-up: `docker-entrypoint.sh` writes `/config.js` from `VITE_*` environment variables, so one image, built from `main` at merge, is promoted unchanged from TEST to PROD.

### Setup

Follow the quickstart's [setup checklist](https://github.com/bcgov/quickstart-openshift#setup). The scripts in `scripts/` do the GitHub and OpenShift parts: they preview by default and change things only with `--apply`. Run them yourself, with your own logins. Start with:

```bash
oc login --server=https://api.gold.devops.gov.bc.ca:6443 ...   # Gold, so OC_SERVER is set to Gold
scripts/setup.sh --plate <plate>                              # preview, then add --apply
```

`setup-openshift.sh` also creates, in each namespace, the `patroni` service account, Role and RoleBinding the database runs as. The deploy account's `edit` role cannot create Roles, so this needs a namespace admin, once.

The setup scripts set the deploy settings: the `OC_SERVER` variable on the repository, and the `OC_NAMESPACE`, `OC_TOKEN` and `DB_PASSWORD` secrets on the repository (pull requests, `<plate>-dev`) and on the `test` and `prod` environments. `OC_NAMESPACE` is a secret, so it is masked in workflow logs and can't be read back: always pass `--plate`.

Then set these for sign-in:

| Environment | Variable | Value |
|---|---|---|
| none (repository) | `KEYCLOAK_CLIENT_ID` | **required**: the CSS integration's client id. The only source for deployed environments; deploys stop without it. |
| none (PRs) | `KEYCLOAK_ISSUER_URI` | optional; defaults to `https://dev.loginproxy.gov.bc.ca/auth/realms/standard` |
| test | `KEYCLOAK_ISSUER_URI` | `https://test.loginproxy.gov.bc.ca/auth/realms/standard` |
| prod | `KEYCLOAK_ISSUER_URI` | `https://loginproxy.gov.bc.ca/auth/realms/standard` |

The same two values go to the backend (token verification) and the frontend (sign-in). If they differ, every signed-in API call is refused.

Optionally, override the lookup limits and monitoring thresholds, per environment or for the repository. Unset means the default. They must be positive whole numbers, or the backend won't start. See [Audit and security posture](docs/audit-and-security.md#configuration-defaults-with-overrides) and [ADR 0021](docs/adr/0021-audit-and-session-lookup-limits.md).

| Variable | Default |
|---|---|
| `ACCESS_SESSION_LOOKUP_LIMIT` | 20 profile lookups per sign-in session |
| `ACCESS_ALERT_LOOKUPS_PER_HOUR` / `ACCESS_ALERT_LOOKUPS_PER_DAY` | 20 / 50 |
| `ACCESS_REVOKE_LOOKUPS_PER_DAY` / `ACCESS_REVOKE_LOOKUPS_PER_WEEK` | 150 / 500 (recorded only, until revocation is built) |
| `ACCESS_PUBLIC_SESSION_LOOKUP_LIMIT` | 20 searches per public (not signed-in) session, the same as a signed-in session ([ADR 0022](docs/adr/0022-public-sessions-and-client-limits.md)) |
| `ACCESS_PUBLIC_CLIENT_SESSIONS_PER_HOUR` / `ACCESS_PUBLIC_CLIENT_REQUESTS_PER_HOUR` | 30 / 1000 per client address. Raise them for load tests from one address. |

The public session cookie's signing key needs no setup: the init deploy generates it once per environment (Secret `<name>-<zone>-public-session`).

### Workflows

| Workflow | Does |
|---|---|
| `pr-open.yml` | Builds images, deploys a preview to `<plate>-dev` with the seed data, runs integration and e2e tests, and comments the preview links. Drafts and docs-only PRs into `main` (only `*.md`, `docs/` or `LICENSE` changed) skip the preview and tests; on a draft the three required results report as `<name> (draft)`, so they stay pending until the ready run finishes. |
| `analysis.yml` | Lint, format, unit tests with coverage and Semgrep for `shared/`, `backend/` and `frontend/`; Trivy. |
| `pr-close.yml` | Removes the preview (including its database's PodDisruptionBudget). |
| `merge.yml` | Rebuilds the three images from `main`, deploys TEST with the seed data and runs the tests there. |
| `release.yml` | On a published release: tags the release's images, deploys them to PROD, syncs Sysdig alerts, moves `:prod`. |
| `scheduled.yml` | Purges stale previews, SchemaSpy, ZAP and load tests against TEST. |
| `cert-keeper.yml` | Keeps the PROD vanity host's certificate valid once `vars.ROUTE_HOST` is set. |

SonarCloud (project `bcgov_directory`, default Sonar way rules and quality gate) analyses every non-draft pull request and `main` from the `SonarCloud` job in `analysis.yml`, with the unit-test coverage from the backend, frontend and shared tests. It needs the `SONAR_TOKEN` secret, and automatic analysis turned off in the SonarCloud project; `sonar-project.properties` sets what it scans.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md). Repository facts for automated coding assistants are in [AGENTS.md](AGENTS.md).
