# ADR 0016: Run PostgreSQL as a Patroni Cluster

- **Status:** Proposed
- **Date:** 2026-12-11
- **Deciders:** Directory team
- **Product team:** B.C. government directory
- **Related:** [`common/openshift.database.yml`](../../common/openshift.database.yml), bcgov/sso-keycloak (`docker/patroni`), bcgov/sso-helm-charts (`charts/patroni`)

## Context

The quickstart deploys PostgreSQL as a single pod. If that pod's node is drained or fails, the directory is down until the pod is rescheduled and its volume reattached. BC Gov SSO already runs PostgreSQL on Gold as a Patroni cluster, using a Spilo image the SSO team republishes (`ghcr.io/bcgov/sso-spilo-17`) and a Helm chart. This repository deploys with OpenShift templates, not Helm, through a deploy account with the `edit` role.

## Decision

PostgreSQL 17 runs as a Patroni cluster built from an OpenShift template modelled on the SSO team's patroni chart:

- A StatefulSet on `ghcr.io/bcgov/sso-spilo-17`, using the Kubernetes API (ConfigMaps) as the consensus store. 3 members in TEST and PROD; 1 for PR previews.
- The leader Service keeps the old name, `<name>-<zone>-database`, so the backend, migrations and backups are unchanged. Replicas serve reads through `<name>-<zone>-database-readonly`.
- Patroni's superuser, admin and replication passwords are generated once by `common/openshift.init.yml`, which is applied create-only.
- On first start, a `post_init` script creates the app's database and owner role (not a superuser) from the app Secret. It creates the database from `template0`, because Spilo installs its monitoring schemas and extensions, owned by `postgres`, in `template1`; the app database then holds only objects the app owns, so `pg_dump` and `pg_restore --clean` run cleanly as the app user. A Job, as the chart uses, would break `oc apply` whenever its immutable spec changed.
- Patroni needs a Role to manage its ConfigMaps and label its pods. The `edit` role cannot create Roles, so `scripts/setup-openshift.sh` creates a shared `patroni` service account, Role and RoleBinding once per namespace.
- A PodDisruptionBudget allows one member at a time to be evicted, so drains proceed without taking the database down.
- Deploys are create-only for the database (`oc create`): it is created when missing and left alone when it exists, so routine deploys never restart or reconfigure it. Template changes reach a running cluster only when applied deliberately.

## Options considered

### Option 1: Patroni from an OpenShift template (chosen)

- Pros: Survives the loss of a member. Same image and topology as SSO, so there's in-house experience with it. Fits the existing template-based deploy.
- Cons: The template must be kept in step with the chart by hand. A namespace admin must run the setup script once.

### Option 2: The SSO team's Helm chart as-is

- Pros: Maintained by the SSO team.
- Cons: Adds Helm alongside the templates. Its RBAC objects need more than the deploy account's `edit` role. Its app-database Job is a Helm hook.

### Option 3: Keep the single PostgreSQL pod

- Pros: Simplest; least resource use.
- Cons: No failover; drains and node failures cause downtime.

## Consequences

- **Positive:** Failover in TEST and PROD; the app's connection settings did not change.
- **Negative:** Template changes don't roll out on their own; someone must apply them to existing clusters. Three times the database pods and volumes in TEST and PROD. PR cleanup needs an extra step for the PodDisruptionBudget. There is no WAL archiving; PROD backups stay as `pg_dump` CronJobs.
- **Follow-up work:** Run `scripts/setup-openshift.sh --apply` in each namespace. Watch the SSO team's image for updates (major PostgreSQL upgrades are deliberate migrations). Consider WAL-G backups.
