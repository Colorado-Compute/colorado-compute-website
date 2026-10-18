#!/usr/bin/env bash
# colorado-compute-worktree-setup.sh
#
# Make a fresh git worktree build-ready without a manual `npm install`.
#
# Why this exists: node_modules/ is gitignored (.gitignore, site/.gitignore),
# and `git worktree add` only materializes TRACKED files. So every new worktree
# starts with no site/node_modules and `npm run build` fails until deps are
# installed by hand. This automates that one step.
#
# Strategy: keep ONE shared install in the primary checkout and symlink each
# worktree's site/node_modules to it (instant, ~zero extra disk). A branch that
# changes dependencies (a different site/package-lock.json) gets its own correct
# local install instead, so the symlink is never wrong.
#
# Wired as a SessionStart hook in .claude/settings.json. Idempotent and fast: if
# site/node_modules is already present it returns immediately. It always exits 0
# so a hiccup here can never block a session from starting.

set -u
log() { printf 'worktree-setup: %s\n' "$1"; }

command -v git >/dev/null 2>&1 || exit 0
wt_root="$(git rev-parse --show-toplevel 2>/dev/null)" || exit 0

# Primary checkout = parent of the shared .git common dir (works from any worktree).
common_dir="$(git rev-parse --git-common-dir 2>/dev/null)" || exit 0
case "$common_dir" in
  /*) : ;;                                  # already absolute
  *)  common_dir="$wt_root/$common_dir" ;;  # relative -> make absolute
esac
primary_root="$(cd "$(dirname "$common_dir")" 2>/dev/null && pwd)" || exit 0

wt_site="$wt_root/site"
primary_site="$primary_root/site"
wt_store="$wt_site/node_modules"
primary_store="$primary_site/node_modules"

[ -d "$wt_site" ] || exit 0
# Already provisioned (real dir or symlink)? Nothing to do.
{ [ -e "$wt_store" ] || [ -L "$wt_store" ]; } && exit 0
command -v npm >/dev/null 2>&1 || { log "npm not found; run 'npm ci' in site/."; exit 0; }

quiet_ci() {  # quiet_ci <dir> : run npm ci quietly, surfacing only failures
  local dir="$1" out
  out="$(mktemp 2>/dev/null || echo /tmp/colorado-compute-wt-ci.log)"
  if ( cd "$dir" && npm ci --no-audit --no-fund --loglevel=error ) >"$out" 2>&1; then
    rm -f "$out"; return 0
  fi
  log "npm ci failed in $dir:"; tail -4 "$out" 2>/dev/null; rm -f "$out"; return 1
}

locks_match() {  # true when this worktree's lockfile equals the primary's
  [ -f "$wt_site/package-lock.json" ] && [ -f "$primary_site/package-lock.json" ] \
    && cmp -s "$wt_site/package-lock.json" "$primary_site/package-lock.json"
}

# In the primary checkout itself: just make sure the shared store exists.
if [ "$wt_root" = "$primary_root" ]; then
  log "primary checkout: installing shared node_modules (one time)."
  quiet_ci "$primary_site" && log "shared store ready."
  exit 0
fi

# Fast path: symlink to the shared store when this branch's deps match it.
if [ -d "$primary_store" ] && locks_match; then
  ln -s "$primary_store" "$wt_store" && log "linked site/node_modules -> primary checkout."
  exit 0
fi

# Bootstrap the shared store once, guarded by an atomic mkdir lock so parallel
# worktree sessions cannot install over each other.
if [ ! -d "$primary_store" ]; then
  lock="$primary_site/.node_modules.bootstrap.lock"
  if mkdir "$lock" 2>/dev/null; then
    trap 'rmdir "$lock" 2>/dev/null' EXIT
    log "bootstrapping shared node_modules in the primary checkout (one time)."
    quiet_ci "$primary_site"
    rmdir "$lock" 2>/dev/null; trap - EXIT
    if [ -d "$primary_store" ] && locks_match; then
      ln -s "$primary_store" "$wt_store" && log "linked site/node_modules -> primary checkout."
      exit 0
    fi
  fi
fi

# Deps differ from the primary (this branch changed dependencies), or another
# session currently holds the bootstrap lock: install locally so THIS branch
# builds correctly and independently.
log "installing node_modules locally for this branch."
quiet_ci "$wt_site" && log "local site/node_modules ready."
exit 0
