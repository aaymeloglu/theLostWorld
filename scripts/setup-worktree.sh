#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

# Install exactly the dependencies recorded in the lockfile.
npm ci

# T3 runs this in each new worktree. Git identifies the primary checkout
# without relying on Conductor-specific environment variables.
primary_root="$(git worktree list --porcelain | sed -n '1s/^worktree //p')"
if [[ "$primary_root" != "$(pwd -P)" ]]; then
  for local_config in .vercel .env.local; do
    # Missing optional config is fine; an actual copy failure must be visible.
    # Keep any worktree-specific config when Setup is run again.
    if [[ -e "$primary_root/$local_config" && ! -e "$local_config" ]]; then
      cp -R "$primary_root/$local_config" "$local_config"
    fi
  done
fi
