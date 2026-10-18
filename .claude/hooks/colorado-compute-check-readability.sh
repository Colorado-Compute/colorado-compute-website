#!/usr/bin/env bash
# Readability / copy-density advisory guard for the public website.
# Mirrors colorado-compute-check-voice.sh in shape. Non-destructive: this only warns
# (stderr + exit 2), it never blocks the edit. It runs the deterministic linter
# site/scripts/check-readability.mjs on the edited copy file and surfaces any
# FLAG/FAIL blocks. Source of truth: 01_doctrine/writing_guide.md section 8.9
# ("Web copy: the same ceiling, now enforced").

input="$(cat)"

raw="$(printf '%s' "$input" | grep -oE '"file_path"[[:space:]]*:[[:space:]]*"[^"]*"' | head -n1)"
[ -z "$raw" ] && exit 0
file_path="$(printf '%s' "$raw" | sed -E 's/.*:[[:space:]]*"([^"]*)"/\1/')"

# Only the public copy surfaces (pages + pillar data), not components/layouts.
case "$file_path" in
  */site/src/pages/*.astro) ;;
  */site/src/pages/*/*.astro) ;;
  */site/src/lib/pillars.ts) ;;
  */site/src/lib/pillar_pages.ts) ;;
  */site/src/lib/scorecard.ts) ;;
  *) exit 0 ;;
esac
[ -f "$file_path" ] || exit 0

site_dir="${CLAUDE_PROJECT_DIR:-.}/site"
[ -d "$site_dir" ] || exit 0
command -v node >/dev/null 2>&1 || exit 0

report="$(cd "$site_dir" && node scripts/check-readability.mjs --file "$file_path" 2>/dev/null)"
flagged="$(printf '%s\n' "$report" | grep -E '^[[:space:]]+(FAIL|FLAG)')"
[ -z "$flagged" ] && exit 0

{
  echo "Readability QA findings in ${file_path}:"
  printf '%s\n' "$flagged" | head -n 10
  total="$(printf '%s\n' "$flagged" | grep -c .)"
  if [ "$total" -gt 10 ]; then
    echo "  ... and $((total - 10)) more"
  fi
  echo ""
  echo "Source of truth: 01_doctrine/writing_guide.md section 8.9 (Web copy)."
  echo "Run /colorado-compute-readability-check for the full report, or the colorado-compute-simplify-copy skill to fix dense blocks."
} >&2
exit 2
