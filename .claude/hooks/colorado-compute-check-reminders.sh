#!/usr/bin/env bash
# Pre-ship reminders. Advisory only (stderr + exit 2); it never blocks.
#
# Points the model at the heavier MANUAL audits when the edited file is the kind
# that warrants one, without trying to run them automatically:
#   - design: only on genuine design artifacts (infographics, candidate-pack JSX,
#     standalone SVGs, non-site JSX), not every page.
#   - figures: only when numeric claims are present in candidate / public / movement copy.
# Smart-trigger, not nag: a clean edit with neither condition is silent (exit 0).
#
# Source of truth: the colorado-compute-design-check and colorado-compute-figures-check
# commands; the colorado-compute-fact-check-sweep skill is the full pre-ship pass.

input="$(cat)"

raw="$(printf '%s' "$input" | grep -oE '"file_path"[[:space:]]*:[[:space:]]*"[^"]*"' | head -n1)"
[ -z "$raw" ] && exit 0
file_path="$(printf '%s' "$raw" | sed -E 's/.*:[[:space:]]*"([^"]*)"/\1/')"

case "$file_path" in
  *.md|*.mdx|*.astro|*.ts|*.tsx|*.jsx|*.svg|*.txt) ;;
  *) exit 0 ;;
esac
[ -f "$file_path" ] || exit 0

# Worktree-safe skip (repo-relative; see colorado-compute-check-voice.sh).
dir="$(dirname "$file_path")"
if prefix="$(git -C "$dir" rev-parse --show-prefix 2>/dev/null)"; then
  rel="/${prefix}$(basename "$file_path")"
else
  rel="$file_path"
fi
case "$rel" in
  */local/*) exit 0 ;;
  *.claude/*) exit 0 ;;
  */.git/*) exit 0 ;;
  */node_modules/*) exit 0 ;;
esac

reminders=()

# Design reminder: genuine design artifacts only (not site pages / data modules).
case "$file_path" in
  */04_deliverables/infographics/*) reminders+=("Design artifact: run /colorado-compute-design-check before ship.") ;;
  */04_deliverables/candidate_pack/*.jsx) reminders+=("Candidate-pack visual: run /colorado-compute-design-check before ship.") ;;
  *.svg) reminders+=("SVG asset: run /colorado-compute-design-check before ship.") ;;
  *.jsx|*.tsx)
    case "$file_path" in
      */site/*) ;;  # site components are covered by brand/readability, not design-check
      *) reminders+=("JSX artifact: run /colorado-compute-design-check before ship.") ;;
    esac
    ;;
esac

# Figures reminder: numeric claims in candidate / public / movement copy.
fig_scope=0
case "$file_path" in
  */04_deliverables/candidate_pack/*) fig_scope=1 ;;
  *_candidate.md|*-candidate.md) fig_scope=1 ;;
  */site/src/pages/*.astro) fig_scope=1 ;;
  */site/src/lib/pillars.ts|*/site/src/lib/pillar_pages.ts|*/site/src/lib/scorecard.ts) fig_scope=1 ;;
  */02_framework/*.md) fig_scope=1 ;;
  */05_workstreams/*) fig_scope=1 ;;
esac
# A numeric CLAIM, not a bare year: currency, percent, comma-grouped thousands
# (10,000 -- which a 4-digit year lacks), or an explicit scale word.
if [ "$fig_scope" = 1 ] && grep -qE '\$[0-9]|[0-9]+%|[0-9],[0-9]{3}|[0-9][0-9.,]* ?(billion|million|percent)' "$file_path"; then
  reminders+=("Numeric claims present: run /colorado-compute-figures-check before ship.")
fi

[ ${#reminders[@]} -eq 0 ] && exit 0

{
  echo "Pre-ship reminders for ${rel#/}:"
  for r in "${reminders[@]}"; do echo "  - $r"; done
  echo ""
  echo "Full pre-ship pass: /colorado-compute-fact-check-sweep."
} >&2
exit 2
