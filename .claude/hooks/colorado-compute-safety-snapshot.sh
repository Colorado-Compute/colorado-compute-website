#!/usr/bin/env bash
# colorado-compute-safety-snapshot.sh
#
# Non-destructive SessionEnd safety net: if the working tree is dirty when a
# Claude Code session ends, capture the FULL uncommitted state (including
# untracked files) into a local branch cowork/safety-TIMESTAMP so nothing is
# lost between sessions. Recover with: git log cowork/safety-* then checkout/
# cherry-pick the tree.
#
# Why not `git stash create`: it silently drops untracked files. Instead we
# build the snapshot commit against a TEMPORARY index, so the live working
# tree, the real index, and HEAD are never touched: read-tree HEAD -> add -A
# -> write-tree -> commit-tree -> branch. add -A respects .gitignore, so
# site/node_modules is excluded automatically.
#
# Safety: no network (never pushes), never pulls/merges/resets, always exits 0
# so it can never block a session from ending. Self-prunes to the 3 newest
# cowork/safety-* branches. Wired as a SessionEnd hook in .claude/settings.json
# (hook changes hot-reload, so it is active once settings.json is saved).

set -u
log() { printf 'safety-snapshot: %s\n' "$1"; }

command -v git >/dev/null 2>&1 || exit 0
repo="${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel 2>/dev/null)}"
[ -n "$repo" ] || exit 0
git -C "$repo" rev-parse --git-dir >/dev/null 2>&1 || exit 0

# Act only on a dirty tree.
[ -n "$(git -C "$repo" status --porcelain 2>/dev/null)" ] || exit 0
head_sha="$(git -C "$repo" rev-parse HEAD 2>/dev/null)" || exit 0

ts="$(date +%Y%m%d-%H%M%S)"
branch="cowork/safety-$ts"
git -C "$repo" show-ref --verify --quiet "refs/heads/$branch" && branch="$branch-$$"

tmp_index="$(mktemp 2>/dev/null)" || exit 0
trap 'rm -f "$tmp_index"' EXIT

GIT_INDEX_FILE="$tmp_index" git -C "$repo" read-tree HEAD 2>/dev/null || { log "read-tree failed; skipping."; exit 0; }
GIT_INDEX_FILE="$tmp_index" git -C "$repo" add -A 2>/dev/null
tree="$(GIT_INDEX_FILE="$tmp_index" git -C "$repo" write-tree 2>/dev/null)" || { log "write-tree failed; skipping."; exit 0; }
commit="$(git -C "$repo" commit-tree "$tree" -p "$head_sha" -m "cowork safety snapshot $ts" 2>/dev/null)" || { log "commit-tree failed; skipping."; exit 0; }
git -C "$repo" branch "$branch" "$commit" 2>/dev/null && log "captured uncommitted state -> $branch"

# Self-prune: keep the 3 newest cowork/safety-* branches (name sorts chronologically).
git -C "$repo" for-each-ref --format='%(refname:short)' --sort=-refname 'refs/heads/cowork/safety-*' 2>/dev/null \
  | tail -n +4 \
  | while IFS= read -r old; do git -C "$repo" branch -D "$old" >/dev/null 2>&1 && log "pruned $old"; done

exit 0
