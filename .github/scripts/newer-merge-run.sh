#!/bin/bash
# Writes skip=true to $GITHUB_OUTPUT when a newer Merge run on main exists.
# Needs GH_TOKEN (actions: read), REPO and RUN_NUMBER in the environment.
# With FAIL_IF_NEWER=true it also exits 1, so a deploy refuses instead of skipping.
set -euo pipefail

newer=$(gh api "repos/${REPO}/actions/workflows/merge.yml/runs?branch=main&per_page=100" |
  jq -r --argjson n "${RUN_NUMBER}" '
    [.workflow_runs[] | select(.run_number > $n and .conclusion != "cancelled")]
    | sort_by(.run_number) | first | if . then "\(.run_number) \(.html_url)" else empty end')

if [ -n "${newer}" ]; then
  echo "skip=true" >> "${GITHUB_OUTPUT}"
  if [ "${FAIL_IF_NEWER:-false}" = true ]; then
    echo "::error::Refusing to deploy: a newer Merge run exists (${newer}) and deploys main's tip."
    exit 1
  fi
  echo "::notice::Skipping: a newer Merge run exists (${newer}) and builds main's tip."
else
  echo "skip=false" >> "${GITHUB_OUTPUT}"
  echo "No newer Merge run."
fi
