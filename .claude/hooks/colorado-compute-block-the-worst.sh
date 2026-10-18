#!/usr/bin/env bash
# Component D: block-the-worst. The project's first BLOCKING hook. PreToolUse on
# Write/Edit. It inspects the PROPOSED text (the tool payload, since the file is not
# written yet) and DENIES the write on the narrow, zero-false-positive set only:
#   - an em dash (the #1 non-negotiable),
#   - an off-palette hex code in a code file,
#   - one of the registry's `blockable: true` always-wrong literals:
#       "Big Tech", the "$8.9B by 2034" stale figure, the stale paulnfoley emails.
# Everything contextual (clean energy, carbon-free, NREL, AI tells, ...) stays
# ADVISORY in the PostToolUse guards. Denies via hookSpecificOutput.permissionDecision.
#
# SAFETY:
#  - Fails OPEN. Missing python3, a parse error, or an unexpected shape exits 0 with no
#    decision, so a bug here can never wedge the session.
#  - Reads ONLY the added text (Edit's new_string, never old_string), so REMOVING a
#    banned term is not itself blocked.
#  - Respects the doc / .claude/ / local/ skip-lists, so a file that legitimately quotes
#    a banned term (the doctrine docs, this registry) is never blocked.

command -v python3 >/dev/null 2>&1 || exit 0   # fail open: no python3, no decision

tmp="$(mktemp 2>/dev/null)" || exit 0
cat > "$tmp"
out="$(BTW_JSON="$tmp" BTW_BRAND="$(dirname "$0")/colorado-compute-check-brand.sh" python3 <<'PY'
import json, os, re, subprocess, sys

def allow():  # no decision -> caller allows
    sys.exit(0)

try:
    with open(os.environ["BTW_JSON"], "r", encoding="utf-8") as fh:
        d = json.load(fh)

    tool = d.get("tool_name", "")
    ti = d.get("tool_input") or {}
    fp = ti.get("file_path") or ""
    if tool == "Write":
        text = ti.get("content") or ""
    elif tool == "Edit":
        text = ti.get("new_string") or ""   # the ADDED text only
    else:
        allow()
    if not fp or not text:
        allow()

    # Repo-relative path for the skip-list. Clear the git vars a parent git hook exports
    # (GIT_DIR/GIT_PREFIX) so --show-prefix is not collapsed; mirrors the .sh hooks.
    def rel_path(p):
        base = os.path.dirname(p) or "."
        env = {k: v for k, v in os.environ.items()
               if k not in ("GIT_DIR", "GIT_WORK_TREE", "GIT_PREFIX")}
        try:
            r = subprocess.run(["git", "-C", base, "rev-parse", "--show-prefix"],
                               capture_output=True, text=True, env=env)
            if r.returncode == 0:
                return "/" + r.stdout.strip() + os.path.basename(p)
        except Exception:
            pass
        return p
    rel = rel_path(fp)

    # Files that legitimately contain a banned term verbatim, plus tooling dirs.
    SKIP_SUB = ("/.claude/", "/local/", "/.git/", "/node_modules/", "/06_tooling_tests/")
    SKIP_BASE = {
        "writing_guide.md", "policy_gotchas.md", "cheat_card.md",
        "banned_terms_registry.yaml", "tooling_guide.md", "CLAUDE.md",
        "CONTRIBUTING.md", "pull_request_template.md", "glossary.md", "README.md",
        "content_checklist.md", "colorado-compute-design-check.md",
        # The cloud-agent manual and its pointer state the rules and quote banned
        # terms verbatim (like CONTRIBUTING.md / the PR template), so editing them
        # must not be blocked. See AGENTS.md and .github/copilot-instructions.md.
        "AGENTS.md", "copilot-instructions.md",
    }
    if any(s in rel for s in SKIP_SUB) or os.path.basename(rel) in SKIP_BASE:
        allow()

    # Scope, matching the existing guards: the text-literal rules apply only to
    # prose-bearing types (an em dash in a .mjs/.sh/.js string is code, not voice); the
    # off-palette-hex rule applies only to code types. A file that is neither is ignored.
    is_prose = re.search(r"\.(?:md|mdx|ts|tsx|jsx|astro|html|txt)$", fp)
    is_code = re.search(r"\.(?:jsx|tsx|svg|css|py)$", fp)

    v = None
    if is_prose:
        if "—" in text:
            v = 'an em dash (use commas, semicolons, periods, or parentheses)'
        elif re.search(r"\bBig Tech\b", text):
            v = 'the banned term "Big Tech" (use "hyperscaler" or "AI providers")'
        elif re.search(r"\$8\.9B\s+by\s+2034", text):
            v = 'the stale figure "$8.9B by 2034" (use ">$13B by 2034")'
        elif re.search(r"\b(?:email|me)@paulnfoley\.com\b", text):
            v = 'a stale paulnfoley.com contact email (use paul@coloradoai.us)'
    if v is None and is_code:
        # Off-palette hex in a code file. Palette is sourced from the brand hook so the
        # allowed set has a single home.
        palette = set()
        try:
            with open(os.environ["BTW_BRAND"], "r", encoding="utf-8") as bf:
                for line in bf:
                    m = re.search(r'allowed_hex="([^"]*)"', line)
                    if m:
                        palette = {h.upper() for h in m.group(1).split()}
                        break
        except Exception:
            palette = set()
        if palette:
            for hx in re.findall(r"#[0-9A-Fa-f]{6}", text):
                if hx.upper() not in palette:
                    v = 'an off-palette hex code "%s" (use a brand token)' % hx
                    break

    if not v:
        allow()

    reason = ("Blocked by colorado-compute-block-the-worst: this edit adds " + v + ". "
              "This is one of the few always-wrong items that block; everything else is "
              "advisory. Fix it and retry. Doctrine and tooling files are exempt.")
    print(json.dumps({"hookSpecificOutput": {
        "hookEventName": "PreToolUse",
        "permissionDecision": "deny",
        "permissionDecisionReason": reason,
    }}))
except Exception:
    allow()
PY
)"
rm -f "$tmp"
[ -n "$out" ] && printf '%s\n' "$out"
exit 0
