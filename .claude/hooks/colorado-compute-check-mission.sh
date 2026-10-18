#!/usr/bin/env bash
# Mission-alignment smart trigger. Advisory only (stderr + exit 2); it never blocks.
#
# This hook does NOT judge prose. It flags the deterministic SIGNAL that a piece
# might bury the north star, economic framing present (jobs/GDP/investment) with no
# shared-abundance language anywhere, and asks the model to confirm the piece LEADS
# with abundance, not jobs/GDP. It is tuned to under-flag: any abundance/pillar
# language at all suppresses it.
#
# Scope: candidate-facing files, public website copy, and framework/movement docs.
# Source of truth: CLAUDE.md "north star" and the colorado-ai-abundance-mission
# memory. The judgment read is the dedicated mission check, /colorado-compute-mission-check
# (or its repair agent @colorado-compute-mission-reviewer).

input="$(cat)"

raw="$(printf '%s' "$input" | grep -oE '"file_path"[[:space:]]*:[[:space:]]*"[^"]*"' | head -n1)"
[ -z "$raw" ] && exit 0
file_path="$(printf '%s' "$raw" | sed -E 's/.*:[[:space:]]*"([^"]*)"/\1/')"

# Prose-bearing surfaces only.
case "$file_path" in
  *.md|*.mdx|*.astro|*.ts|*.tsx|*.jsx|*.html|*.txt) ;;
  *) exit 0 ;;
esac
[ -f "$file_path" ] || exit 0

# Worktree-safe skip: match the tooling-dir skip-list against the repo-relative path
# (via git --show-prefix, symlink-agnostic), not the absolute path. See the same
# block in colorado-compute-check-voice.sh for the full rationale. Falls back off-git.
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

# In scope: candidate-facing, public website copy, or framework/movement docs.
# Path patterns are absolute-friendly (*/...) so they hold in a real worktree (rel)
# and in the temp-dir test harness (absolute fallback) alike.
in_scope=0
case "$file_path" in
  */04_deliverables/candidate_pack/*) in_scope=1 ;;
  */05_workstreams/data_center/visuals/*) in_scope=1 ;;
  *_candidate.md|*-candidate.md) in_scope=1 ;;
  */site/src/pages/*.astro) in_scope=1 ;;
  */site/src/lib/pillars.ts) in_scope=1 ;;
  */site/src/lib/pillar_pages.ts) in_scope=1 ;;
  */site/src/lib/scorecard.ts) in_scope=1 ;;
  */02_framework/*.md) in_scope=1 ;;
esac
if head -n 5 "$file_path" 2>/dev/null | grep -qiE '<!--[[:space:]]*candidate-facing[[:space:]]*-->'; then
  in_scope=1
fi
[ "$in_scope" = 1 ] || exit 0

# The signal: economic framing present, and NO shared-abundance / north-star /
# three-pillar language anywhere in the file. Abundance vocabulary deliberately
# includes the public-facing proxies (public copy uses "abundance" sparingly).
econ_re='\bjobs?\b|\bGDP\b|\binvestment\b|\beconomic\b|\bbillion\b|\$[0-9]'
abundance_re='abundance|make life better|life better|better off|prosper|every Coloradan|serve all Coloradans|three pillars|north star'

if grep -qiE "$econ_re" "$file_path" && ! grep -qiE "$abundance_re" "$file_path"; then
  {
    echo "Mission-alignment signal in ${rel#/}:"
    echo "  - Economic framing is present, but no shared-abundance / north-star language was found."
    echo "    Confirm this LEADS with abundance (the AI era making Coloradans better off),"
    echo "    not jobs/GDP, and that the three-pillar framing is intact."
    echo ""
    echo "This is a signal, not a verdict. Source: CLAUDE.md north star; colorado-ai-abundance-mission memory."
    echo "Judgment read: /colorado-compute-mission-check or @colorado-compute-mission-reviewer."
  } >&2
  exit 2
fi
exit 0
