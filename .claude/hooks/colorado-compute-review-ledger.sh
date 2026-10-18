#!/usr/bin/env bash
# Component B of the checkpoint review: the review-ledger builder. SILENT by design.
#
# On every Write/Edit to a high-stakes persuasive/public file, record the file in a
# per-session ledger so the checkpoint gate (colorado-compute-checkpoint-gate.sh, on Stop)
# can compel a pre-ship review before the turn ends. This never prints and always
# exits 0, so it does not interrupt mid-draft: the deep review waits for the
# checkpoint (the project's "checkpoint, not per-edit" decision). The per-edit
# deterministic guards (voice/brand/readability/meaning/mission/ask/reminders) keep
# firing as they do now; this only tracks WHAT will need the deep sweep at the end.

input="$(cat)"

raw="$(printf '%s' "$input" | grep -oE '"file_path"[[:space:]]*:[[:space:]]*"[^"]*"' | head -n1)"
[ -z "$raw" ] && exit 0
file_path="$(printf '%s' "$raw" | sed -E 's/.*:[[:space:]]*"([^"]*)"/\1/')"
[ -f "$file_path" ] || exit 0

# Repo-relative path. env -u clears the git vars a parent git hook exports
# (GIT_DIR/GIT_PREFIX), which would otherwise make --show-prefix ignore -C and return
# the commit's prefix; see colorado-compute-check-voice.sh for the full rationale.
dir="$(dirname "$file_path")"
if prefix="$(env -u GIT_DIR -u GIT_WORK_TREE -u GIT_PREFIX git -C "$dir" rev-parse --show-prefix 2>/dev/null)"; then
  rel="/${prefix}$(basename "$file_path")"
else
  rel="$file_path"
fi

# High-stakes persuasive/public surfaces the fact-check-sweep is built for. Internal
# process/tooling/research docs are intentionally NOT tracked (they do not ship).
case "$rel" in
  */04_deliverables/candidate_pack/*) ;;
  */05_workstreams/data_center/visuals/*) ;;
  */site/src/pages/*.astro) ;;
  */site/src/lib/pillars.ts|*/site/src/lib/pillar_pages.ts|*/site/src/lib/scorecard.ts) ;;
  */02_framework/colorado_compute_longform.md) ;;
  *_candidate.md|*-candidate.md) ;;
  *) exit 0 ;;
esac

# Per-session ledger in the temp dir (no repo pollution, no gitignore needed).
sid_raw="$(printf '%s' "$input" | grep -oE '"session_id"[[:space:]]*:[[:space:]]*"[^"]*"' | head -n1)"
session_id="$(printf '%s' "$sid_raw" | sed -E 's/.*:[[:space:]]*"([^"]*)"/\1/' | tr -cd 'A-Za-z0-9._-')"
[ -z "$session_id" ] && session_id="default"
ledger="${TMPDIR:-/tmp}/colorado-compute-review-${session_id}.ledger"

# Record each file once (dedup on the repo-relative path).
if [ -f "$ledger" ] && grep -qF -- "$rel" "$ledger" 2>/dev/null; then
  exit 0
fi
printf 'pending\t%s\n' "$rel" >> "$ledger"
exit 0
