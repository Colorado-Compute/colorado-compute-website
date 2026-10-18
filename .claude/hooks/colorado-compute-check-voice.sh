#!/usr/bin/env bash
# Voice-doctrine guard. Mirrors colorado-compute-check-brand.sh in shape and runs the full
# voice/figure/term catalog from 01_doctrine/writing_guide.md section 6 and section 7.
# Non-destructive: this only warns. 01_doctrine/writing_guide.md is the source of truth.
#
# Scope: this hook does the mechanical checks (regex on terms, stale figures,
# banned openers, personal motto leakage). The structural checks (four-layer
# harm structure, vision-forward framing, the current/future/align arc)
# are handled by /colorado-compute-voice-check and @colorado-compute-voice-reviewer, not by this hook.

input="$(cat)"

raw="$(printf '%s' "$input" | grep -oE '"file_path"[[:space:]]*:[[:space:]]*"[^"]*"' | head -n1)"
[ -z "$raw" ] && exit 0
file_path="$(printf '%s' "$raw" | sed -E 's/.*:[[:space:]]*"([^"]*)"/\1/')"

# Only check text-bearing file types
case "$file_path" in
  *.md|*.mdx|*.ts|*.jsx|*.tsx|*.astro|*.html|*.txt) ;;
  *) exit 0 ;;
esac
[ -f "$file_path" ] || exit 0

# Match the skip-list below against the path RELATIVE to the repo root, not the absolute
# path. Cowork worktrees live at <repo>/.claude/worktrees/<name>/, so the absolute path of
# every worktree file contains ".claude/" and would wrongly match the tooling-dir exemption,
# silently disabling this hook for all worktree edits. Ask git for the file's path relative to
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

# Files where the rules and terms are intentionally listed verbatim. Skip.
# Every entry below must name a git-tracked file; an arm matching nothing protects
# nothing. Guarded by 06_tooling_tests/contracts/colorado_compute_hook_exempt_lists.test.mjs.
case "$rel" in
  */writing_guide.md) exit 0 ;;
  */CLAUDE.md) exit 0 ;;
  */project_architecture_plan.md) exit 0 ;;
  */policy_gotchas.md) exit 0 ;;
  */CONTRIBUTING.md) exit 0 ;;            # documents banned terms verbatim
  */README.md) exit 0 ;;
  */cheat_card.md) exit 0 ;;
  */freshness.md) exit 0 ;;              # review log; quotes retired mottos and banned terms as historical record
  */final_setup_plan.md) exit 0 ;;
  */memory_archive.md) exit 0 ;;
  */SKILL.md) exit 0 ;;
  */sources_and_research.md) exit 0 ;;
  */governance_framework.md) exit 0 ;;
  */governance_framework_candidates.md) exit 0 ;;
  */00_project_system/context.md) exit 0 ;;  # the movement overview; an exact path, since a bare */context.md would exempt every context.md
  */glossary.md) exit 0 ;;
  */ai_compute_by_function.md) exit 0 ;;
  */colorado_compute_longform.md) exit 0 ;;
  */colorado_compute_brand_system_proposal.md) exit 0 ;;
  */brand_application_kit.md) exit 0 ;;
  */icon_guide.md) exit 0 ;;
  */colorado_ai_one_pager_decisions.md) exit 0 ;;
  */colorado_ai_pdf_design_principles.md) exit 0 ;;
  */pull_request_template.md) exit 0 ;;  # documents banned terms verbatim
  */tooling_guide.md) exit 0 ;;          # documents the hook's own rules verbatim (the triple-split, carbon-free, NREL)
  */AGENTS.md) exit 0 ;;                  # cloud-agent manual; states the rules and quotes banned terms verbatim
  */copilot-instructions.md) exit 0 ;;   # pointer to AGENTS.md; may quote banned terms verbatim
  */local/*) exit 0 ;;
  *.claude/*) exit 0 ;;
  */.git/*) exit 0 ;;
  */node_modules/*) exit 0 ;;
esac

# ----- Preserved "[DONE]" task blocks are frozen history, not live copy -----
# A "## Task #N: ... [DONE ...]" block is the close record of finished work. It
# quotes the banned terms the task existed to remove ("retire carbon-free", the
# gigawatt retirement, sweeps #9's own title), so flagging it reports nothing
# actionable and teaches the reader to ignore this hook on the plan files. Live
# blocks stay checked: a kickoff prompt is what a future session actually runs, and
# that is where real drift lands. Measured 2026-09-21 across the eight plan files:
# 80 findings before this skip, 31 after, so roughly three in five were preserved
# history. Most of the survivors are a live line naming a banned term in order to
# forbid or retire it (sweeps is a register of term-retirement tasks, so it names
# retired terms constantly), but not all: this skip is what made the one confirmed
# real defect findable, a retired "clean-energy" wording in the live Lead #1 prompt
# that disagreed with the figure register. Classifying the rest belongs to sweeps #4.
#
# Keyed off the heading structure, not a filename list, so there is no new list to
# rot. Same live-vs-preserved rule the word-budget check uses in
# colorado-compute-end-task-drift-check.sh.
#
# Frozen lines are BLANKED, never removed, so every grep below still reports true
# line numbers. Fails open to the real file if mktemp or awk is unavailable.
scan_path="$file_path"
if grep -q '^## Task #.*\[DONE' "$file_path" 2>/dev/null; then
  if tmp_scan="$(mktemp "${TMPDIR:-/tmp}/colorado-compute-voice-scan.XXXXXX" 2>/dev/null)"; then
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

# Helper: append every matching line as a warning, prefixed with a tag.
collect() {
  local tag="$1" pattern="$2"
  local hits
  if hits="$(grep -niE "$pattern" "$scan_path" 2>/dev/null)"; then
    while IFS= read -r line; do
      [ -z "$line" ] && continue
      warnings+=("${tag}: ${line}")
    done <<< "$hits"
  fi
}

# ----- Em dashes (backup of check-emdash.sh for non-markdown files) -----
collect "Em dash (no em dashes, ever)" '—'

# ----- Banned brand terms -----
# "Big Tech" as a standalone phrase. The \\b prevents matching "Big Technology Conference".
collect "Banned term 'Big Tech' (use 'hyperscaler' or 'AI providers')" '\bBig Tech\b'

# ----- Compute-stack terminology (chips-first framing, refined 2026-06-21) -----
# Bare "chips" is ALLOWED as the public-facing Lead noun (the card is titled "Chips";
# "the chips AI runs on" leads the pillar). Use "photonic chips" for first/technical
# reference. What is banned is splitting "chips, photonics, and quantum" as three
# compute types, which misfiles quantum (the invent-it layer) as a third kind of chip.
if hits="$(grep -niE 'chips,?[[:space:]]+photonics,?[[:space:]]+(and[[:space:]]+)?quantum' "$scan_path" 2>/dev/null)"; then
  while IFS= read -r line; do
    [ -z "$line" ] && continue
    warnings+=("Split 'chips, photonics, and quantum' (quantum is the invent-it layer, not a third chip type; use 'photonic chips and quantum systems' or name them separately): ${line}")
  done <<< "$hits"
fi
# "quantum computer/computing" is allowed as of 2026-06-18 (see policy_gotchas.md and
# glossary.md "Compute vocabulary"); "quantum systems" is now the umbrella for the full
# stack, not a required substitute. What we still avoid in copy is the hype framing.
collect "Quantum hype ('quantum supremacy'/'quantum advantage'); avoid in copy, never promise a timeline" '\bquantum[[:space:]]+(supremacy|advantage)\b'

# ----- Gigawatt retired (2026-06-18) -----
# Frames the build by the power it consumes; use "large-scale AI data centers" and lead
# with the renewable power Colorado produces.
collect "'gigawatt'/'gigawatt-scale' retired 2026-06-18 (use 'large-scale AI data centers'; lead with renewable power produced)" '\bgigawatt(s|-scale)?\b'

# ----- "Clean energy" retired (2026-06-22): say renewable / unlimited -----
# "Clean" reads as "clean coal" and blurs two distinct builds: renewable energy (solar, wind,
# geothermal, firmed by storage) now, and unlimited fusion next. Energy context only. The second grep filters out the
# documented keepers so they do not raise noise: "clean water" / "cleaner air" (air and water
# quality), the proper nouns "Clean Energy Plan" / "Clean Energy Fund," the statutory "100% clean
# electricity/energy by 2040" target, and the "clean-energy-water" pledge wire id.
if hits="$(grep -niE 'clean[- ]?energy|clean[- ](power|supply|generation|grid|electricity|compute)|cleanest[- ](grid|power|energy|generation|electricity|compute)' "$scan_path" 2>/dev/null | grep -viE 'clean water|clean(er)? air|Clean Energy Plan|Clean Energy Fund|100% clean (electricity|energy)|clean-energy-water|statutory clean-energy target')"; then
  while IFS= read -r line; do
    [ -z "$line" ] && continue
    warnings+=("Banned term 'clean energy'/'cleanest grid'/'clean power' (energy context; use 'renewable energy now, unlimited fusion next', never 'clean'; 'clean water'/'cleaner air' and the Xcel/statute proper nouns are fine): ${line}")
  done <<< "$hits"
fi

# ----- "Carbon-free" retired (2026-06-23): say renewable / battery storage / unlimited -----
# Same problem as "clean energy": a generic decarbonization word that blurs the two builds
# (renewable now, unlimited fusion next) and lets fusion be filed as "clean" rather than as
# unlimited energy. Energy/power context. The "clean water"/"cleaner air" keepers and the Xcel/
# statute proper nouns do not contain "carbon", so they are not at risk here. See
# policy_gotchas.md section 1 and writing_guide.md section 6 (both retired this 2026-06-23).
collect "'carbon-free'/'carbon free' retired 2026-06-23 (energy/power context; use 'renewable energy', 'battery storage', or 'unlimited energy', or name the generation figure; never 'carbon-free')" 'carbon[- ]?free'

# ----- AI factory (Nvidia branding) -----
# Avoid in external/voter copy; use "AI data center" (or "AI supercomputer" for a flagship).
collect "'AI factory' is Nvidia branding; use 'AI data center' (or 'AI supercomputer' for a flagship). Only when quoting Nvidia." '\bAI[[:space:]]+factor(y|ies)\b'

# ----- Stale public name and retired motto (Colorado Compute rename, 2026-10-17) -----
# The movement is Colorado Compute, the trade name of Colorado AI Action. Advisory, never
# blockable. The name rule strips the legitimate phrases before testing a line: the legal
# entity "Colorado AI Action", the "Colorado AI Act" (SB 24-205), and history phrases
# ("formerly Colorado AI", "renamed from", "previously", "former name", "then named",
# "Colorado AI (renamed ..."); the motto rule drops lines that record it as retired. Both rules skip archive/, which is
# historical record. Rules: 00_project_system/reference/colorado_compute_rename_spec.md section 3.
case "$rel" in
  */archive/*) ;;
  *)
    # Strip the allowed phrases from each hit and re-test, rather than dropping the whole
    # line, so "(c) Colorado AI. Paid for by Colorado AI Action." still flags the first use.
    if hits="$(grep -niE '\bColorado AI\b' "$scan_path" 2>/dev/null | awk '{
        l = tolower($0)
        gsub(/colorado ai (act(ion)?|law)([^a-z]|$)/, " ", l)
        gsub(/(formerly|previously|renamed from|renamed|former name|then named)[ :,("]*colorado ai/, " ", l)
        gsub(/colorado ai[ ,]*\(?((was|is) )?(renamed|now|former name|formerly)/, " ", l)
        if (l ~ /(^|[^a-z])colorado ai([^a-z]|$)/) print
      }')"; then
      while IFS= read -r line; do
        [ -z "$line" ] && continue
        warnings+=("Stale public name 'Colorado AI' (renamed Colorado Compute 2026-10-17; legal notices keep 'Colorado AI Action'; keep 'AI' where it names the technology, the law, or a harm): ${line}")
      done <<< "$hits"
    fi
    # Same history filter for the motto: a line that records it as retired is not a use.
    if hits="$(grep -niE 'AI to serve all Coloradans' "$scan_path" 2>/dev/null | grep -viE 'retired|former|previously|replaced')"; then
      while IFS= read -r line; do
        [ -z "$line" ] && continue
        warnings+=("Retired motto 'AI to serve all Coloradans.' (2026-10-17; use 'Build the next computers here, for every Coloradan.'): ${line}")
      done <<< "$hits"
    fi
    ;;
esac

# ----- Stale figures -----
collect "Stale figure '\$8.9B by 2034' (silicon photonics, use '>\$13B by 2034')" '\$8\.9B[[:space:]]+by[[:space:]]+2034'
# Flag "March 26" on any line that also mentions framework / policy / White House / national AI.
# Same-line bidirectional check, not a fixed-window forward look.
if hits="$(grep -nE 'March[[:space:]]+26' "$scan_path" 2>/dev/null | grep -iE 'framework|policy|White House|national.{0,30}AI|federal' )"; then
  while IFS= read -r line; do
    [ -z "$line" ] && continue
    warnings+=("Wrong date 'March 26' for National AI Policy Framework (verified March 20, 2026): ${line}")
  done <<< "$hits"
fi
collect "Wrong date 'March 26, 2026' for federal framework" 'March[[:space:]]+26,[[:space:]]+2026'
collect "Wrong AG window '72 hours' (use '90 days of discovery')" '72[[:space:]]+hours.{0,60}(AG|Attorney General|notification|notify|discovery)'
# Movement-deck figure-accuracy fixes (2026-06-01). See policy_gotchas.md section 3.
collect "Ohio \$398M is recovered-after-the-fact and not AI; for an AI fraud figure use US Treasury \$4B+ (FY2024)" '\$398M[^.]{0,40}(Ohio|fraud|benefit)|(Ohio|fraud)[^.]{0,40}\$398M'
collect "2.67x tech-job multiplier is the Colorado Technology Association 2024 report, not Common Sense Institute" '2\.67[^.]{0,40}Common Sense Institute|Common Sense Institute[^.]{0,40}2\.67'
collect "\$250M is not a live Colorado data-center incentive (bill failed May 2026); cite as a per-facility magnitude" '\$250M[^.]{0,40}data.center incentive|data.center incentive[^.]{0,40}\$250M'
# Harm register went to six 2026-06-10 (old H5 algorithmic amplification removed; care/benefit denial and price-fixing added). See policy_gotchas.md sections 2 and 5.
collect "Stale count 'five named harms' (six named harms as of 2026-06-10; see policy_gotchas.md)" 'five[[:space:]]+named[[:space:]]+harms'

# ----- CSAM standard -----
collect "Wrong CSAM standard 'appears to be a minor' (struck down 2002; use 'indistinguishable from a real minor')" 'appears[[:space:]]+to[[:space:]]+be[[:space:]]+a[[:space:]]+minor'

# ----- State-AI-policy figure -----
collect "Off figure 'more than 90% of states' have AI policy (use 'about 88%', NASCIO 2025)" '(more[[:space:]]+than[[:space:]]+90%|>[[:space:]]*90%|over[[:space:]]+90%).{0,60}(state|AI policy|AI use)'

# ----- Anchor-case accuracy -----
collect "Inaccurate 'two Colorado families in federal court' (only Peralta is federal; Gordon is California state)" 'two Colorado families.{0,40}federal court'

# ----- NREL without rename context -----
# Flag any line that uses the bare "NREL" without "formerly" or "Rockies" anywhere on the same line.
if hits="$(grep -nE '\bNREL\b' "$scan_path" 2>/dev/null | grep -viE '(formerly|Rockies|NLR|renamed)' )"; then
  while IFS= read -r line; do
    [ -z "$line" ] && continue
    warnings+=("NREL renamed to NLR (Dec 2025). Use '(formerly NREL)' on first reference: ${line}")
  done <<< "$hits"
fi

# ----- EO mislabeling -----
# Flag 14281 when it appears with December 2025 / AI preemption / framework context.
collect "EO 14281 is the April 2025 disparate-impact order; the Dec 2025 AI EO is 14365" 'EO[[:space:]]+14281.{0,80}(December|Dec\.|2025-12|AI EO|preemption|framework)'
collect "EO 14281 mislabeled with AI framework context" '(AI EO|AI preemption|National Policy Framework).{0,80}EO[[:space:]]+14281'

# ----- LinkedIn opener -----
collect "Banned LinkedIn opener ('I have been thinking about...' / 'I've been thinking')" '^I[[:space:]]+have[[:space:]]+been[[:space:]]+thinking[[:space:]]+about|^I'\''ve[[:space:]]+been[[:space:]]+thinking'

# ----- Banned 'Stand with us. [X].' fragment pattern -----
# Every closer must be a complete sentence (the motto "Build the next computers here, for
# every Coloradan." is an imperative and itself a complete sentence). Flag the canonical offender
# "Stand with us." (sentence form) anywhere it appears in non-doctrine files. Doctrine files
# are excluded near the top of this script.
collect "Banned 'Stand with us.' fragment pattern (use complete MLK-cadence sentence; the motto 'Build the next computers here, for every Coloradan.' is itself a complete sentence)" 'Stand[[:space:]]+with[[:space:]]+us\.'

# ----- Personal motto leakage in public-looking files -----
collect "Personal motto in non-local file (internal compass only)" 'Love first,[[:space:]]+love creates,[[:space:]]+love protects'

# ----- Old / retired contact emails -----
# The personal paulnfoley.com addresses, plus the coalition-era addresses retired in the
# 2026-06-15 standalone repositioning. The second check matches only the EMAIL forms (the @ is
# required), so the legitimate partner WEBSITE urls coloradostartups.org / letsvibe.org are NOT
# flagged. The form Worker's backend DESTINATION / destination_address is the one intentional
# keeper (memory project-website-standalone-org: do not repoint), so those lines are excluded.
collect "Old contact email (use paul@coloradoai.us)" 'email@paulnfoley\.com'
collect "Old contact email (use paul@coloradoai.us)" 'me@paulnfoley\.com'
if hits="$(grep -niE '[A-Za-z0-9._%+-]+@(coloradostartups|letsvibe)\.org' "$scan_path" 2>/dev/null | grep -viE 'DESTINATION|destination_address')"; then
  while IFS= read -r line; do
    [ -z "$line" ] && continue
    warnings+=("Retired coalition contact email (standalone repositioning 2026-06-15; use paul@coloradoai.us; the partner website URLs coloradostartups.org / letsvibe.org are fine): ${line}")
  done <<< "$hits"
fi

# ----- Candidate-facing-only checks: semicolons in prose -----
# (Colons are permitted in candidate-facing prose as of 2026-06-08, per Paul's
# Instructions edit; only semicolons are flagged.)
# A file is treated as candidate-facing if its path matches one of these patterns
# or if the file contains the sentinel "<!-- candidate-facing -->" near the top.
is_candidate_facing=0
case "$file_path" in
  */04_deliverables/candidate_pack/*) is_candidate_facing=1 ;;
  */05_workstreams/data_center/visuals/*) is_candidate_facing=1 ;;
  *_candidate.md|*-candidate.md) is_candidate_facing=1 ;;
esac
if head -n 5 "$file_path" 2>/dev/null | grep -qiE '<!--[[:space:]]*candidate-facing[[:space:]]*-->'; then
  is_candidate_facing=1
fi

if [ "$is_candidate_facing" = "1" ]; then
  case "$file_path" in
    *.md)
      # Semicolon as list separator in prose (e.g., "X; Y; Z").
      if hits="$(grep -nE '^[^#*\-|`>].*[a-zA-Z];[[:space:]]+[a-zA-Z]' "$scan_path" 2>/dev/null)"; then
        while IFS= read -r line; do
          [ -z "$line" ] && continue
          warnings+=("Semicolon in candidate-facing prose (use period/comma): ${line}")
        done <<< "$hits"
      fi
      ;;
  esac
fi

# ----- AI-tell blacklist (writing_guide.md section 14) -----
# Surface tells that make copy read as machine-written. Advisory, like every check here.
collect "AI tell 'delve' (write plainly: look at, dig into)" '\bdelve\b'
collect "AI tell 'tapestry' (cut the spatial metaphor)" '\btapestry\b'
collect "AI tell 'plethora' (use 'many' or 'a lot of')" '\bplethora\b'
collect "AI tell 'seamless(ly)' (say what actually happens)" '\bseamless(ly)?\b'
collect "AI tell 'game-changer' (name the specific change)" '\bgame[- ]changer\b'
collect "AI tell 'a testament to' (state the fact directly)" '\ba testament to\b'
collect "AI tell, hedging phrase 'important to note' (just say the thing)" 'it'\''s important to note|it is important to note'
collect "AI tell 'in today'\''s fast-paced / ever-evolving world' (cut the opener)" 'in (today'\''s|an?) (fast-paced|ever-evolving|rapidly evolving)'
collect "AI tell 'navigating/navigate the complexities' (say what you do)" 'navigat(e|ing) the complexit'
collect "AI tell 'look no further' (chatbot filler)" 'look no further'
collect "AI tell chatbot opener 'Certainly/Absolutely/Of course'" '^[[:space:]]*(Certainly|Absolutely|Of course)[,!]'
collect "AI tell wrap-up 'In conclusion/In summary/In essence'" '(^|[[:space:]])(in conclusion|in summary|in essence)[,:]'
collect "AI tell, negative parallelism 'not just X, but Y' (write the affirmative)" 'it'\''?s not (just|only) .{1,60}, it'\''?s'

# ----- Emit findings -----
if [ ${#warnings[@]} -gt 0 ]; then
  {
    echo "Voice QA findings in ${file_path}:"
    for w in "${warnings[@]:0:10}"; do
      echo "  - $w"
    done
    if [ ${#warnings[@]} -gt 10 ]; then
      echo "  ... and $((${#warnings[@]} - 10)) more"
    fi
    echo ""
    echo "Source of truth: 01_doctrine/writing_guide.md (sections 4, 6, 7)."
    echo "Run /colorado-compute-voice-check for the structural pass."
  } >&2
  exit 2
fi
exit 0
