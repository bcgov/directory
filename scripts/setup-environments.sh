#!/usr/bin/env bash
# GitHub environments, secrets and variables for the deploy workflows:
#   repository (pull requests): variable OC_SERVER; secrets OC_NAMESPACE=<plate>-dev, OC_TOKEN, DB_PASSWORD
#   test: secrets OC_NAMESPACE=<plate>-test, OC_TOKEN, DB_PASSWORD
#   prod: secrets OC_NAMESPACE=<plate>-prod, OC_TOKEN, DB_PASSWORD
# OC_TOKEN is piped from the `github-actions-token` Secret made by setup-openshift.sh
# straight into `gh secret set`; secret values are never printed or saved.
# DB_PASSWORD is generated, different for each environment.
#
# Uses your own `gh` (repo admin) and `oc` logins.  Without --apply it checks the
# setup and exits non-zero if anything is missing; it confirms secrets exist but
# can't verify their values.  --apply makes the changes.  Without --plate it
# asks for the plate (secrets can't be read back to find it).  Safe to re-run:
# secrets that are already set are never overwritten, so a database keeps its
# password.
#
# Usage: scripts/setup-environments.sh [--plate abc123] [--repo OWNER/NAME] [--apply]
set -euo pipefail

APPLY=false
PLATE=""
REPO=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --apply) APPLY=true ;;
    --plate) PLATE="${2:-}"; shift ;;
    --repo) REPO="${2:-}"; shift ;;
    -h|--help) sed -n '2,17p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Unknown option: $1" >&2; exit 1 ;;
  esac
  shift
done
[[ -n "$REPO" ]] || REPO="$(gh repo view --json nameWithOwner --jq .nameWithOwner)"
get_var() { # <scope: repo|test|prod> <name>; empty if unset
  local scope="$1" name="$2" args=()
  [[ "$scope" = repo ]] || args=(--env "$scope")
  gh variable get "$name" -R "$REPO" "${args[@]}" 2>/dev/null || true
}
# OC_NAMESPACE is a secret and can't be read back, so the plate must be given
[[ -n "$PLATE" ]] || read -rp "Licence plate (e.g. abc123): " PLATE
[[ "$PLATE" =~ ^[a-z0-9]+$ ]] || { echo "Invalid licence plate: '${PLATE}'" >&2; exit 1; }
if [[ "$(gh api "repos/${REPO}" --jq .permissions.admin)" != true ]]; then
  echo "You need admin rights on ${REPO} to manage environments and secrets; ask a repo admin to run this." >&2
  exit 1
fi
if ! oc whoami >/dev/null 2>&1; then
  echo "Not logged in to OpenShift; run the login command from the console first." >&2
  exit 1
fi
SERVER="$(oc whoami --show-server)"
echo "Repository: ${REPO}, OpenShift: ${SERVER}"

CHANGES=0
# status <item> <ok|change> [details]; counts each change
status() {
  local item="$1" state="$2" details="${3:-}"
  if [[ "$state" = ok ]]; then echo "  ${item}: ok${details:+ ($details)}"; return; fi
  CHANGES=$((CHANGES + 1))
  if [[ "$APPLY" = true ]]; then echo "  ${item}: changed${details:+ ($details)}"
  else echo "  ${item}: would change${details:+ ($details)}"; fi
}
# Verdict; a preview exits 1 when anything needs changing, so it works as a check
summary() {
  if [[ "$APPLY" = true ]]; then echo "Done: ${CHANGES} changed."
  elif [[ "$CHANGES" -eq 0 ]]; then echo "All set: nothing to change."
  else echo "${CHANGES} to change; re-run with --apply to make these changes."; exit 1; fi
}

has_secret() { # <scope> <name>
  local scope="$1" name="$2" args=()
  [[ "$scope" = repo ]] || args=(--env "$scope")
  gh secret list -R "$REPO" "${args[@]}" --json name --jq '.[].name' 2>/dev/null | grep -qx "$name"
}
namespace() { # <scope>
  local scope="$1"
  if [[ "$scope" = repo ]]; then echo "${PLATE}-dev"; else echo "${PLATE}-${scope}"; fi
}

# A database deployed by quickstart (StatefulSet <repo>-<zone>-database, or its
# data-...-0 volume) already has a password; a new DB_PASSWORD would lock it out
has_database() { # <namespace>
  local ns="$1"
  oc get statefulsets,pvc -n "$ns" -o name 2>/dev/null \
    | grep -qE "/(data-)?${REPO#*/}-[a-z0-9]+-database(-0)?$"
}
db_blocked() { # <scope> <namespace>
  local scope="$1" ns="$2"
  ! has_secret "$scope" DB_PASSWORD && has_database "$ns"
}

# Tokens come from setup-openshift.sh; check before changing anything
for scope in repo test prod; do
  ns="$(namespace "$scope")"
  if ! has_secret "$scope" OC_TOKEN && ! oc get secret github-actions-token -n "$ns" >/dev/null 2>&1; then
    echo "No github-actions-token Secret in ${ns} (or no access to it); run scripts/setup-openshift.sh --apply first." >&2
    exit 1
  fi
  if [[ "$APPLY" = true ]] && db_blocked "$scope" "$ns"; then
    echo "${ns} already has a database but ${scope} has no DB_PASSWORD; a new one would lock the app out." >&2
    echo "Set the existing password (gh secret set DB_PASSWORD$([[ "$scope" = repo ]] || echo " --env ${scope}")), or delete the old volume if the namespace is throwaway.  Nothing changed." >&2
    exit 1
  fi
done

# 1. Environments
for env in test prod; do
  if gh api "repos/${REPO}/environments/${env}" >/dev/null 2>&1; then
    status "environment ${env}" ok
  else
    status "environment ${env}" change create
    [[ "$APPLY" = false ]] || gh api -X PUT "repos/${REPO}/environments/${env}" --input - <<< '{}' >/dev/null
  fi
done

# 2. Variables, secrets (only when missing)
#
# Secret values are never printed, kept in variables or written to disk: each
# one is piped from its source (oc, openssl) straight into `gh secret set` on
# stdin, which stops on any failure (pipefail).  Previews name the secret only.  Don't add `set -x` here.
# secret <scope: repo|test|prod> <name> <namespace>
secret() {
  local scope="$1" name="$2" ns="$3" args=()
  [[ "$scope" = repo ]] || args=(--env "$scope")
  if has_secret "$scope" "$name"; then
    echo "  ${name} for ${scope}: ok (already set)"
    return
  fi
  CHANGES=$((CHANGES + 1))
  if [[ "$name" = DB_PASSWORD ]] && [[ "$APPLY" = false ]] && has_database "$ns"; then
    echo "  ${name} for ${scope}: blocked (${ns} already has a database; a new password would lock the app out of it."
    echo "    Set the existing one with gh secret set DB_PASSWORD$([[ "$scope" = repo ]] || echo " --env ${scope}"), or delete the old volume if the namespace is throwaway)"
    return
  fi
  if [[ "$APPLY" = false ]]; then
    echo "  ${name} for ${scope}: would set"
    return
  fi
  # Count the token's bytes only, so an empty one fails before anything is set
  if [[ "$name" = OC_TOKEN ]] && [[ "$(oc get secret github-actions-token -n "$ns" -o jsonpath='{.data.token}' | wc -c)" -eq 0 ]]; then
    echo "  ${name} for ${scope}: the token Secret in ${ns} has no token yet; re-run shortly" >&2
    exit 1
  fi
  case "$name" in
    OC_NAMESPACE) printf '%s' "$ns" ;;
    OC_TOKEN) oc get secret github-actions-token -n "$ns" -o jsonpath='{.data.token}' | base64 -d ;;
    DB_PASSWORD) openssl rand -hex 16 ;;
  esac | gh secret set "$name" -R "$REPO" "${args[@]}" >/dev/null
  echo "  ${name} for ${scope}: set"
}
for scope in repo test prod; do
  ns="$(namespace "$scope")"
  # The workflows read OC_NAMESPACE as a secret; an old variable is ignored
  if [[ -n "$(get_var "$scope" OC_NAMESPACE)" ]]; then
    echo "  note: the OC_NAMESPACE variable for ${scope} is no longer used; delete it when you like"
  fi
  for name in OC_NAMESPACE OC_TOKEN DB_PASSWORD; do secret "$scope" "$name" "$ns"; done
done
have="$(gh variable get OC_SERVER -R "$REPO" 2>/dev/null || true)"
if [[ "$have" = "$SERVER" ]]; then
  status "OC_SERVER variable for repo" ok
else
  status "OC_SERVER variable for repo" change "${have:-unset} -> ${SERVER}"
  [[ "$APPLY" = false ]] || gh variable set OC_SERVER -R "$REPO" --body "$SERVER" >/dev/null
fi
summary
