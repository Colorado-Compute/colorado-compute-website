// Configuration-invariant guard for the OWASP ZAP scan, the workflow-side companion
// to wrangler-config.security.test.ts. .github/workflows/zap-dast.yml is deliberately
// non-blocking, files a single tracking issue, suppresses informational-only alerts
// through .zap/rules.tsv, and reaches the real origin by sending a SECRET scanner
// header (a Cloudflare WAF Skip rule matches it; see the movement repo's SECURITY.md
// section 9). No runtime test can see those choices, so this reads the two files and
// pins them: a future edit cannot silently gate merges (fail_action), stop filing or
// labeling the issue, drop the rules file, tag-pin the action, or hardcode the bypass
// secret as a literal.
//
// Ported 2026-10-18 from the movement repo's
// 06_tooling_tests/contracts/colorado_ai_security_workflows.test.mjs, which left
// when zap-dast.yml moved here in the repo split. Each invariant is a pure function
// of the file text, so the self-tests at the bottom can prove every check fails on a
// known-bad sample. Regex smoke checks, no YAML parser: GitHub validates the YAML.

import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const REPO_ROOT = new URL("../../../", import.meta.url);
const WORKFLOW_URL = new URL(".github/workflows/zap-dast.yml", REPO_ROOT);
const RULES_URL = new URL(".zap/rules.tsv", REPO_ROOT);

/** Every invariant zap-dast.yml breaks; empty when the workflow is safe. */
function workflowProblems(wf: string, fileExists: (repoRelPath: string) => boolean): string[] {
  const problems: string[] = [];
  if (!/issues:\s*write/.test(wf)) problems.push("issues: write is not granted (cannot file the tracking issue)");
  if (!/allow_issue_writing:\s*true/.test(wf)) problems.push("allow_issue_writing is not true");
  if (!/fail_action:\s*false/.test(wf)) problems.push("fail_action is not false (the scan would gate merges)");

  const rules = wf.match(/rules_file_name:\s*(\S+)/);
  if (!rules) problems.push("rules_file_name is not wired");
  else if (!fileExists(rules[1])) problems.push(`rules file ${rules[1]} does not exist`);

  const header = wf.match(/ZAP_AUTH_HEADER_VALUE:\s*(.+)/);
  if (!header) problems.push("ZAP_AUTH_HEADER_VALUE is not set");
  else if (!header[1].trim().startsWith("${{ secrets.")) {
    problems.push(`ZAP_AUTH_HEADER_VALUE must come from secrets.*, found: ${header[1].trim()}`);
  }

  // A standalone "on: issues" labeler cannot fire on events the GITHUB_TOKEN creates,
  // so the workflow labels its own tracking issue.
  if (!/--add-label/.test(wf) || !/type\/security/.test(wf)) {
    problems.push("the workflow no longer labels its own tracking issue type/security");
  }

  const action = wf.match(/uses:\s*zaproxy\/action-baseline@(\S+)/);
  if (!action) problems.push("zaproxy/action-baseline is not used");
  else if (!/^[0-9a-f]{40}$/.test(action[1])) problems.push(`zaproxy/action-baseline is not SHA-pinned: ${action[1]}`);
  return problems;
}

/** Every malformed line in .zap/rules.tsv (a numeric rule id, a tab, then IGNORE, WARN or FAIL). */
function malformedRules(tsv: string): string[] {
  return tsv
    .split("\n")
    .filter((line) => line.trim() !== "")
    .filter((line) => {
      const [id, action] = line.split("\t");
      return !/^\d+$/.test(id ?? "") || !/^(IGNORE|WARN|FAIL)$/.test(action ?? "");
    });
}

const repoFileExists = (rel: string) => existsSync(new URL(rel, REPO_ROOT));

describe("zap-dast.yml and .zap/rules.tsv invariants", () => {
  it("zap-dast.yml keeps every safe-config invariant", () => {
    expect(workflowProblems(readFileSync(WORKFLOW_URL, "utf8"), repoFileExists)).toEqual([]);
  });

  it(".zap/rules.tsv has only well-formed lines, and at least one rule", () => {
    const tsv = readFileSync(RULES_URL, "utf8");
    expect(malformedRules(tsv)).toEqual([]);
    expect(tsv.split("\n").some((line) => line.trim() !== "")).toBe(true);
  });
});

describe("the checks themselves (known-clean and known-bad samples)", () => {
  const SHA = "de8ad967d3548d44ef623df22cf95c3b0baf8b25";
  const CLEAN = [
    "permissions:",
    "  issues: write",
    `      - uses: zaproxy/action-baseline@${SHA} # v0.15.0`,
    "        env:",
    "          ZAP_AUTH_HEADER_VALUE: ${{ secrets.ZAP_SCAN_HEADER_VALUE }}",
    "        with:",
    "          fail_action: false",
    "          allow_issue_writing: true",
    "          rules_file_name: .zap/rules.tsv",
    '          --add-label "automated,type/security"',
  ].join("\n");
  const exists = (rel: string) => rel === ".zap/rules.tsv";

  it("passes the clean sample", () => {
    expect(workflowProblems(CLEAN, exists)).toEqual([]);
  });

  it.each([
    ["a blocking scan", CLEAN.replace("fail_action: false", "fail_action: true"), /fail_action/],
    ["issue writing off", CLEAN.replace("allow_issue_writing: true", "allow_issue_writing: false"), /allow_issue_writing/],
    ["no issues permission", CLEAN.replace("issues: write", "issues: read"), /issues: write/],
    ["a missing rules file", CLEAN.replace(".zap/rules.tsv", ".zap/gone.tsv"), /does not exist/],
    ["a literal secret", CLEAN.replace("${{ secrets.ZAP_SCAN_HEADER_VALUE }}", "hunter2"), /must come from secrets/],
    ["no issue label", CLEAN.replace("type/security", "type/other"), /labels its own tracking issue/],
    ["a tag-pinned action", CLEAN.replace(SHA, "v0.15.0"), /not SHA-pinned/],
  ])("fails on %s", (_label, sample, problem) => {
    expect(workflowProblems(sample, exists).join("\n")).toMatch(problem);
  });

  it("flags a malformed rules line and keeps a well-formed one", () => {
    expect(malformedRules("10015\tIGNORE\t(note)\nabc\tIGNORE\n10020 IGNORE\n90004\tMAYBE\n")).toEqual([
      "abc\tIGNORE",
      "10020 IGNORE",
      "90004\tMAYBE",
    ]);
  });
});
