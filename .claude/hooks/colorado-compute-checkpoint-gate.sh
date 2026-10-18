#!/usr/bin/env bash
# Component C of the checkpoint review: the checkpoint gate. Runs on Stop (the model
# is about to finish a turn). Reads the per-session ledger written by
# colorado-compute-review-ledger.sh and, if high-stakes persuasive/public files were edited
# this session and not yet flagged, reminds the model to run the pre-ship sweep on
# them before finishing. Marks each file once so the reminder fires at most once per
# file (the loop guard is ledger-based; it does not rely on stop_hook_active, which the
# hooks docs do not document). Advisory: it reminds, it does not hard-block.

input="$(cat)"
sid_raw="$(printf '%s' "$input" | grep -oE '"session_id"[[:space:]]*:[[:space:]]*"[^"]*"' | head -n1)"
session_id="$(printf '%s' "$sid_raw" | sed -E 's/.*:[[:space:]]*"([^"]*)"/\1/' | tr -cd 'A-Za-z0-9._-')"
[ -z "$session_id" ] && session_id="default"
ledger="${TMPDIR:-/tmp}/colorado-compute-review-${session_id}.ledger"
[ -f "$ledger" ] || exit 0

TAB="$(printf '\t')"
pending="$(grep "^pending${TAB}" "$ledger" 2>/dev/null | cut -f2-)"
[ -z "$pending" ] && exit 0

# Loop guard: mark every pending file as nudged so this fires at most once per file.
# One reminder per file per session: the ledger builder records each file once (any
# status), so a re-edited file is not re-flagged, and subsequent Stops stay silent.
tmp="${ledger}.tmp.$$"
if sed "s/^pending${TAB}/nudged${TAB}/" "$ledger" > "$tmp" 2>/dev/null; then
  mv "$tmp" "$ledger"
else
  rm -f "$tmp"
fi

files_csv="$(printf '%s' "$pending" | paste -sd ',' - | sed 's/,/, /g')"
msg="Before you finish: these persuasive or public files were edited this session and have not been through the pre-ship review. Run /colorado-compute-fact-check-sweep on each before wrapping up: ${files_csv}"

# Emit as Stop additionalContext (non-error feedback the model reads). JSON-escape
# backslashes and double quotes; the message is single-line so no newline escaping.
esc="$(printf '%s' "$msg" | sed 's/\\/\\\\/g; s/"/\\"/g')"
printf '{"hookSpecificOutput":{"hookEventName":"Stop","additionalContext":"%s"}}\n' "$esc"
exit 0
