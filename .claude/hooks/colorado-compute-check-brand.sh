#!/usr/bin/env bash
# Brand-token guard. Warns when a brand-relevant file uses off-palette hex codes,
# forbidden visual effects, or other patterns the brand system rules out.
# Non-destructive: this only warns. CLAUDE.md and 01_doctrine/brand_tokens.yaml are the source of truth.

input="$(cat)"

raw="$(printf '%s' "$input" | grep -oE '"file_path"[[:space:]]*:[[:space:]]*"[^"]*"' | head -n1)"
[ -z "$raw" ] && exit 0
file_path="$(printf '%s' "$raw" | sed -E 's/.*:[[:space:]]*"([^"]*)"/\1/')"

# Only check brand-relevant file types
case "$file_path" in
  *.jsx|*.tsx|*.astro|*.html|*.css|*.svg|*.py|*.md) ;;
  *) exit 0 ;;
esac
[ -f "$file_path" ] || exit 0

# Match the skip-lists below against the path RELATIVE to the repo root, not the absolute
# path. Cowork worktrees live at <repo>/.claude/worktrees/<name>/, so the absolute path of
# every worktree file contains ".claude/" and would wrongly match the tooling-dir exemptions,
# silently suppressing checks for all worktree edits. Ask git for the file's path relative to
# its own worktree root: --show-prefix is symlink-agnostic (a literal prefix-strip breaks when
# the passed path and `git rev-parse` disagree, e.g. /var vs /private/var on macOS), and yields
# a leading-slash path like "/site/..." with no ".claude/", while genuine tooling files keep
# their "/.claude/..." prefix and stay exempt. Falls back to the absolute path when off-git.
# The `env -u` clears the git vars a parent git hook exports (GIT_DIR, GIT_PREFIX): with
# those set, --show-prefix ignores -C and returns the commit's prefix, collapsing rel to the
# bare basename and defeating the directory-based skips. Clearing them rediscovers the repo
# from "$dir", so the .githooks/pre-commit mirror skips .claude/ and local/ like the editor path.
dir="$(dirname "$file_path")"
if prefix="$(env -u GIT_DIR -u GIT_WORK_TREE -u GIT_PREFIX git -C "$dir" rev-parse --show-prefix 2>/dev/null)"; then
  rel="/${prefix}$(basename "$file_path")"
else
  rel="$file_path"
fi

# Skip files that are explicitly historical or research-context
case "$rel" in
  */colorado_ai_one_pager_decisions.md) exit 0 ;;
  */colorado_compute_brand_system_proposal.md) exit 0 ;;  # contains research-context hex codes by design
  */sources_and_research.md) exit 0 ;;
  */colorado_ai_pdf_design_principles.md) exit 0 ;;
  */content_checklist.md) exit 0 ;;  # documents banned terms verbatim as checklist items
  */cheat_card.md) exit 0 ;;          # one-page reference catalogs banned terms
  */policy_gotchas.md) exit 0 ;;      # the canonical banned-term register
  */colorado-compute-design-check.md) exit 0 ;;  # documents forbidden effects verbatim
  */pull_request_template.md) exit 0 ;;  # documents banned terms verbatim
  */CONTRIBUTING.md) exit 0 ;;            # documents banned terms verbatim
  */README.md) exit 0 ;;                 # documents banned terms verbatim (the never-do list); matches the voice hook and block-the-worst skip-lists
  */tooling_guide.md) exit 0 ;;          # documents the banned brand terms verbatim
  */AGENTS.md) exit 0 ;;                  # cloud-agent manual; states the rules and quotes banned terms verbatim
  */copilot-instructions.md) exit 0 ;;   # pointer to AGENTS.md; may quote banned terms verbatim
  *.claude/hooks/*) exit 0 ;;
  */.git/*) exit 0 ;;
esac

# ----- Preserved "[DONE]" task blocks are frozen history, not live copy -----
# Mirrors the block of the same name in colorado-compute-check-voice.sh; see it for the
# full rationale and the 2026-09-21 measurements. In short: a "## Task #N: ... [DONE]"
# block is the close record of finished work and quotes the banned terms the task
# existed to remove, so flagging it is noise; live blocks stay checked because a
# kickoff prompt is what a future session runs. Keyed off the heading structure, not
# a filename list, so there is no new list to rot.
#
# Frozen lines are BLANKED, never removed, so every grep below still reports true
# line numbers. Fails open to the real file if mktemp or awk is unavailable.
scan_path="$file_path"
if grep -q '^## Task #.*\[DONE' "$file_path" 2>/dev/null; then
  if tmp_scan="$(mktemp "${TMPDIR:-/tmp}/colorado-compute-brand-scan.XXXXXX" 2>/dev/null)"; then
    if awk '/^## Task #/ { frozen = ($0 ~ /\[DONE/) } { print frozen ? "" : $0 }' \
         "$file_path" > "$tmp_scan" 2>/dev/null; then
      scan_path="$tmp_scan"
      trap 'rm -f "$tmp_scan"' EXIT
    else
      rm -f "$tmp_scan"
    fi
  fi
fi

warnings=()

# Allowed brand palette hex codes (case-insensitive comparison)
# 2026-06-15 identity update added: turquoise, pine_green, evergreen, alpine_teal, teal_ink, flag_gold, turquoise_light. See brand_identity_locked.md.
allowed_hex="#F7F3EB #15191F #5A6068 #E8E4DC #C68A2E #8B5E14 #1F4E48 #475063 #8C4A2A #2C2F36 #D5D0C5 #B4B2A9 #7BB3A8 #A8B3C2 #D89568 #FFFFFF #000000 #22B2C2 #20543C #143D2B #1C8A7C #0F5E55 #FFC72C #7FD8CC #001970 #FFD100 #C3002F #35647E #000A33 #F2F4F8"

# Find every 6-digit hex code in the file and flag those not in the allowed list.
# Note: only check .jsx/.tsx/.svg/.css/.py since hex codes in markdown are often documentation.
case "$file_path" in
  *.jsx|*.tsx|*.svg|*.css|*.py)
    while IFS= read -r line; do
      hex="$(printf '%s' "$line" | grep -ohE '#[0-9A-Fa-f]{6}' | head -n1)"
      [ -z "$hex" ] && continue
      hex_upper="$(printf '%s' "$hex" | tr '[:lower:]' '[:upper:]')"
      case " ${allowed_hex} " in
        *" ${hex_upper} "*) ;;
        *) warnings+=("Off-palette hex code: ${hex} (line: ${line})") ;;
      esac
    done < <(grep -nE '#[0-9A-Fa-f]{6}' "$scan_path")
    ;;
esac

# Forbidden visual effects (across all checked file types).
# Match both kebab (CSS) and camelCase (JSX inline-style) variants.
if hits="$(grep -niE 'box-shadow|boxShadow|drop-shadow|dropShadow|filter:[[:space:]]*drop-shadow|linear-gradient|radial-gradient|conic-gradient|text-shadow|textShadow' "$scan_path")"; then
  while IFS= read -r line; do
    warnings+=("Forbidden visual effect: ${line}")
  done <<< "$hits"
fi

# Non-Lucide icon imports (per icon_guide.md: Lucide is the baseline family).
# The custom Colorado Compute marks (CustomMarks.jsx, when shipped) are the only second family allowed.
case "$file_path" in
  *.jsx|*.tsx)
    if hits="$(grep -nE 'from[[:space:]]+["'"'"'](@tabler/icons-react|@heroicons|phosphor-react|@phosphor-icons|react-icons|@fortawesome)' "$scan_path")"; then
      while IFS= read -r line; do
        warnings+=("Non-Lucide icon import (use lucide-react; see icon_guide.md): ${line}")
      done <<< "$hits"
    fi
    ;;
esac

# Icon sizes outside the sanctioned scale (14, 16, 18, 22, 24, 32, 48, 64).
# Matches the JSX pattern `size={N}` with literal numeric N. Variable expressions
# like size={s.pt} or size={48} resolved at runtime are skipped (only literals checked).
case "$file_path" in
  *.jsx|*.tsx)
    while IFS= read -r line; do
      sz="$(printf '%s' "$line" | grep -ohE 'size=\{[0-9]+\}' | head -n1 | grep -ohE '[0-9]+')"
      [ -z "$sz" ] && continue
      case " 14 16 18 22 24 32 48 64 " in
        *" $sz "*) ;;
        *) warnings+=("Off-scale icon size: size={${sz}} (sanctioned scale: 14/16/18/22/24/32/48/64): ${line}") ;;
      esac
    done < <(grep -nE 'size=\{[0-9]+\}' "$scan_path" 2>/dev/null)
    ;;
esac

# Forbidden brand terms
# Note: "March 26" stale-date check is intentionally NOT here; figure discipline
# lives in colorado-compute-check-voice.sh (which uses contextual matching).
if hits="$(grep -niE 'Big Tech|\\\$8\\.9B by 2034' "$scan_path")"; then
  while IFS= read -r line; do
    warnings+=("Forbidden brand term or stale figure: ${line}")
  done <<< "$hits"
fi

# Forbidden internal motto in public-looking files
case "$rel" in
  */local/*|*.claude/*) ;;  # local/internal files exempt
  *)
    if hits="$(grep -ni 'Love first, love creates, love protects' "$scan_path")"; then
      while IFS= read -r line; do
        warnings+=("Internal-only motto in non-local file: ${line}")
      done <<< "$hits"
    fi
    ;;
esac

if [ ${#warnings[@]} -gt 0 ]; then
  {
    echo "Brand QA findings in ${file_path}:"
    for w in "${warnings[@]:0:8}"; do
      echo "  - $w"
    done
    if [ ${#warnings[@]} -gt 8 ]; then
      echo "  ... and $((${#warnings[@]} - 8)) more"
    fi
    echo ""
    echo "Brand source of truth: 01_doctrine/brand_tokens.yaml, 01_doctrine/brand_application_kit.md, 01_doctrine/cheat_card.md."
  } >&2
  exit 2
fi
exit 0
