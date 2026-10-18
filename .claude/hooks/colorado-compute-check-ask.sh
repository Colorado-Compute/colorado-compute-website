#!/usr/bin/env bash
# Clear-ask smart trigger. Advisory only (stderr + exit 2); it never blocks.
#
# On a candidate-facing file, flags the ABSENCE of an explicit ask / call to action
# so the model can confirm the piece carries one clear ask (the movement's standing
# ask is to publicly endorse the framework). Tuned to under-flag: any ask-like verb
# suppresses it.
#
# Source of truth: the commitment-bar-and-mobilization memory and CLAUDE.md's
# endorsement ask. Candidate-facing detection mirrors colorado-compute-check-voice.sh.

input="$(cat)"

raw="$(printf '%s' "$input" | grep -oE '"file_path"[[:space:]]*:[[:space:]]*"[^"]*"' | head -n1)"
[ -z "$raw" ] && exit 0
file_path="$(printf '%s' "$raw" | sed -E 's/.*:[[:space:]]*"([^"]*)"/\1/')"

# Prose-bearing surfaces only.
case "$file_path" in
  *.md|*.mdx|*.astro|*.txt) ;;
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

# Candidate-facing detection (path patterns + the sentinel), as in the voice hook.
is_candidate_facing=0
case "$file_path" in
  */04_deliverables/candidate_pack/*) is_candidate_facing=1 ;;
  */05_workstreams/data_center/visuals/*) is_candidate_facing=1 ;;
  *_candidate.md|*-candidate.md) is_candidate_facing=1 ;;
esac
if head -n 5 "$file_path" 2>/dev/null | grep -qiE '<!--[[:space:]]*candidate-facing[[:space:]]*-->'; then
  is_candidate_facing=1
fi
[ "$is_candidate_facing" = 1 ] || exit 0

# The signal: no ask-like verb anywhere in the file.
ask_re='endorse|take the pledge|\bpledge\b|\bcommit\b|\bsign\b|\bjoin\b|publicly|\bcall on\b|we ask|\bask you\b'
if ! grep -qiE "$ask_re" "$file_path"; then
  {
    echo "Clear-ask signal in ${rel#/}:"
    echo "  - No explicit ask / call to action was found in this candidate-facing file."
    echo "    Confirm it carries one clear ask (the standing ask: publicly endorse the framework)."
    echo ""
    echo "This is a signal, not a verdict. Source: commitment-bar-and-mobilization memory."
  } >&2
  exit 2
fi
exit 0
