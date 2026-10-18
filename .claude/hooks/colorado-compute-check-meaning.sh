#!/usr/bin/env bash
# Meaning-integrity advisory tripwire for the public website copy.
# Mirrors colorado-compute-check-readability.sh in shape. Non-destructive: this only
# warns (stderr + exit 2), it never blocks the edit.
#
# A shell hook cannot judge meaning. It detects the deterministic SYMPTOMS of a
# cut that dropped load-bearing content, by diffing the just-edited working file
# against its committed version (HEAD). This is GOING-FORWARD only: it catches
# loss while a block is being shortened in an uncommitted session. It is silent
# on already-committed loss; that is the job of `/colorado-compute-meaning-check`.
#
# Source of truth: 01_doctrine/writing_guide.md section 8.9 ("Meaning integrity:
# short is not the same as clear"). The judgment read is /colorado-compute-meaning-check;
# the repair is @colorado-compute-meaning-reviewer or the colorado-compute-simplify-copy skill.
#
# EXPECT TUNING. These are heuristics. The .ts copy modules are code plus prose,
# so figure/entity diffing will over-flag on code constants and reworded figures.
# That is accepted advisory noise; prune the curated lists and patterns below as
# the false-positive rate is observed.

input="$(cat)"

raw="$(printf '%s' "$input" | grep -oE '"file_path"[[:space:]]*:[[:space:]]*"[^"]*"' | head -n1)"
[ -z "$raw" ] && exit 0
file_path="$(printf '%s' "$raw" | sed -E 's/.*:[[:space:]]*"([^"]*)"/\1/')"

# Only the public copy surfaces (pages + pillar/scorecard data), not components.
case "$file_path" in
  */site/src/pages/*.astro) ;;
  */site/src/pages/*/*.astro) ;;
  */site/src/lib/pillars.ts) ;;
  */site/src/lib/pillar_pages.ts) ;;
  */site/src/lib/scorecard.ts) ;;
  *) exit 0 ;;
esac
[ -f "$file_path" ] || exit 0
command -v git >/dev/null 2>&1 || exit 0

proj="${CLAUDE_PROJECT_DIR:-.}"
# Repo-relative path: strip the project-dir prefix if present.
rel_path="${file_path#"$proj"/}"

# Are we in a git work tree at all?
git -C "$proj" rev-parse --is-inside-work-tree >/dev/null 2>&1 || exit 0

old="$(git -C "$proj" show "HEAD:$rel_path" 2>/dev/null)"
new="$(cat "$file_path")"

warnings=()

# Patterns reused across checks.
fig_re='\$[0-9][0-9.,]*|[0-9][0-9.,]*%|[0-9][0-9,]{3,}|[0-9][0-9.,]* (billion|million|percent)'
causal_re='because|so that|which means|the reason'
# Curated Colorado-capability proper nouns. Victim names (Peralta/Gordon) are
# deliberately excluded: their placement is governed elsewhere and a drop is not
# a meaning-loss signal.
entities="NIST NREL ATLAS CSU Xcel Comanche Pueblo Denver Crusoe NLR Boulder Polis"

if [ -n "$old" ]; then
  # 1. Figures thinned out. Count-based, not token set-difference: on a code+prose
  # file the greedy "$N" match shadows the "N billion" form, and a similar token
  # elsewhere (e.g. "$4B+") masks a unique-set diff. A net drop in the raw count of
  # figure tokens is the robust "a number was cut" signal; the command names which.
  fo_fig="$(printf '%s' "$old" | grep -oiE "$fig_re" | grep -c .)"
  fn_fig="$(printf '%s' "$new" | grep -oiE "$fig_re" | grep -c .)"
  if [ "$fn_fig" -lt "$fo_fig" ]; then
    warnings+=("figure tokens dropped since HEAD ($fo_fig then $fn_fig), confirm none was load-bearing")
  fi

  # 2. Named entities present before, gone now.
  dropped_ents=""
  for e in $entities; do
    if printf '%s' "$old" | grep -qw "$e" && ! printf '%s' "$new" | grep -qw "$e"; then
      dropped_ents="$dropped_ents $e"
    fi
  done
  [ -n "$dropped_ents" ] && warnings+=("named entity dropped since HEAD:$dropped_ents")

  # 3. Causal connectors thinned out.
  co="$(printf '%s' "$old" | grep -oiE "$causal_re" | grep -c .)"
  cn="$(printf '%s' "$new" | grep -oiE "$causal_re" | grep -c .)"
  if [ "$cn" -lt "$co" ]; then
    warnings+=("causal connectors dropped (because/so that/which means/the reason): $co then $cn")
  fi
fi

# 4. Dangling forward-references in the new text (works with or without history).
dangling="$(printf '%s' "$new" | grep -oiE 'do all three|all three parts|the three parts|all three' | sort -u)"
if [ -n "$dangling" ]; then
  warnings+=("possible dangling reference, confirm the referent is named in the same block: $(printf '%s' "$dangling" | paste -sd ',' - | sed 's/,/, /g')")
fi

[ ${#warnings[@]} -eq 0 ] && exit 0

{
  echo "Meaning-integrity QA findings in ${rel_path}:"
  printf '  %s\n' "${warnings[@]}" | head -n 10
  echo ""
  echo "These are symptoms of a cut that may have dropped load-bearing content, not a verdict."
  echo "Source of truth: 01_doctrine/writing_guide.md section 8.9 (Meaning integrity)."
  echo "Run /colorado-compute-meaning-check for the judgment read; repair with @colorado-compute-meaning-reviewer or the colorado-compute-simplify-copy skill."
} >&2
exit 2
