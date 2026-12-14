#!/bin/bash
# Writes skip=true to $GITHUB_OUTPUT when a newer Merge run on main exists.
# Needs GH_TOKEN (actions: read), REPO and RUN_NUMBER in the environment.
set -euo pipefail

newer=$(gh api "repos/${REPO}/actions/workflows/merge.yml/runs?branch=main&per_page=100" |
  jq -r --argjson n "${RUN_NUMBER}" '
    [.workflow_runs[] | select(.run_number > $n and .conclusion != "cancelled")]
    | sort_by(.run_number) | first | if . then "\(.run_number) \(.html_url)" else empty end')

if [ -n "${newer}" ]; then
  echo "skip=true" >> "${GITHUB_OUTPUT}"
  echo "::notice::Skipping: a newer Merge run exists (${newer}) and builds main's tip."
else
  echo "skip=false" >> "${GITHUB_OUTPUT}"
  echo "No newer Merge run."
fi
