// recover-names.mjs: Colorado Compute email program, plan Task #2 (2026-06-28).
//
// Pure, offline transform: reads the wrangler `d1 execute --json` dumps produced
// upstream and writes two CSVs. It makes NO network calls, holds NO secrets, and
// NEVER overwrites an existing subscriber name. PII lives only in the gitignored
// output CSVs (local/), never in this committed script.
//
// Inputs (each is a wrangler `--json` result file: [{ results: [...] }]):
//   --cleaned   the frozen cleaning SELECT (email, first_name, last_name) — 17,970 rows
//   --join      SELECT email, name FROM join_submissions   (combined-name source)
//   --chat      SELECT email, name FROM chat_logs ...      (combined-name source)
// Outputs:
//   --out-verify    to_verify.csv     — the cleaned list, names AS-IS, for MillionVerifier (Task #3)
//   --out-proposed  proposed_names.csv — free name-recovery proposals, tagged by source + confidence
//
// Recovery rules (conservative; Task #5 applies only what it trusts):
//   * Sourced (join_submissions > chat_logs), combined name split first|rest:
//       - both name fields empty  -> propose both                          (confidence: high)
//       - exactly one empty       -> propose it ONLY if the present field
//                                     matches the source's token (same person) (confidence: medium)
//   * Local-part parse, only when no source matched AND both fields empty:
//       - accept only `^[a-z]{2,}[._][a-z]{2,}$` (two alpha tokens, one . or _ separator, no digits)
//       - reject role words; Title-case the two tokens                     (confidence: low)
//   * A field is only ever filled when it is currently empty. Proposed columns left blank = no change.
//
// Usage:
//   node site/scripts/recover-names.mjs \
//     --cleaned cleaned.json --join join_submissions.json --chat chat_logs.json \
//     --out-verify /abs/local/email_lists/to_verify.csv \
//     --out-proposed /abs/local/email_lists/proposed_names.csv

import { readFileSync, writeFileSync } from 'node:fs';

// --- tiny arg parser (--key value) ---------------------------------------
const args = {};
for (let i = 2; i < process.argv.length; i += 2) {
  const k = process.argv[i];
  if (!k.startsWith('--')) throw new Error(`expected a --flag, got: ${k}`);
  args[k.slice(2)] = process.argv[i + 1];
}
const need = (k) => {
  const v = args[k];
  if (!v) throw new Error(`missing required --${k}`);
  return v;
};

// --- helpers --------------------------------------------------------------
// Extract the row array from a wrangler `--json` dump ([{ results: [...] }]).
const rowsOf = (path) => {
  const parsed = JSON.parse(readFileSync(path, 'utf8'));
  return parsed?.[0]?.results ?? [];
};

// RFC 4180: quote a field iff it contains a comma, quote, CR or LF; double inner quotes.
const csv = (v) => {
  const s = v == null ? '' : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csvRow = (cells) => cells.map(csv).join(',');

const norm = (s) => (s == null ? '' : String(s).trim());
const lc = (s) => norm(s).toLowerCase();
const emailKey = (e) => lc(e);

// Title-case a pure-alpha local-part token (mary -> Mary). Tokens are [a-z]{2,}.
const title = (t) => t.charAt(0).toUpperCase() + t.slice(1).toLowerCase();

const ROLE_WORDS = new Set([
  'info', 'hello', 'team', 'contact', 'admin', 'support', 'sales', 'office',
  'marketing', 'noreply', 'no-reply', 'postmaster', 'webmaster', 'billing',
  'help', 'abuse', 'newsletter', 'do-not-reply', 'donotreply', 'mail', 'email',
  'hi', 'hey', 'me', 'us', 'press', 'events', 'jobs', 'careers',
]);

// Split a combined display name into { first, rest } preserving the source's casing.
const splitName = (name) => {
  const toks = norm(name).split(/\s+/).filter(Boolean);
  if (toks.length === 0) return null;
  return { first: toks[0], last: toks.slice(1).join(' ') };
};

// --- load sources ---------------------------------------------------------
const cleaned = rowsOf(need('cleaned'));
if (cleaned.length === 0) throw new Error('cleaned input has 0 rows — aborting');

// Build email -> best combined name per source (longest name wins on dupes).
const buildNameMap = (rows) => {
  const m = new Map();
  for (const r of rows) {
    const k = emailKey(r.email);
    const name = norm(r.name);
    if (!k || !name) continue;
    const cur = m.get(k);
    if (!cur || name.length > cur.length) m.set(k, name);
  }
  return m;
};
const joinMap = buildNameMap(rowsOf(need('join')));
const chatMap = buildNameMap(rowsOf(need('chat')));

const lookupSource = (k) => {
  if (joinMap.has(k)) return { name: joinMap.get(k), source: 'join_submissions' };
  if (chatMap.has(k)) return { name: chatMap.get(k), source: 'chat_logs' };
  return null;
};

// --- write to_verify.csv (names exactly as stored in D1) ------------------
const verifyLines = ['email,first_name,last_name'];
for (const r of cleaned) {
  verifyLines.push(csvRow([r.email, r.first_name ?? '', r.last_name ?? '']));
}
writeFileSync(need('out-verify'), verifyLines.join('\n') + '\n');

// --- compute name-recovery proposals --------------------------------------
const proposals = [];
const tally = { high: 0, medium: 0, low: 0, join_submissions: 0, chat_logs: 0, localpart: 0 };
const completeness = { both: 0, firstOnly: 0, lastOnly: 0, neither: 0 };

for (const r of cleaned) {
  const cf = norm(r.first_name);
  const cl = norm(r.last_name);
  const needFirst = cf === '';
  const needLast = cl === '';

  if (!needFirst && !needLast) completeness.both++;
  else if (!needFirst && needLast) completeness.firstOnly++;
  else if (needFirst && !needLast) completeness.lastOnly++;
  else completeness.neither++;

  if (!needFirst && !needLast) continue; // nothing to fill, never overwrite

  let pFirst = '';
  let pLast = '';
  let source = '';
  let confidence = '';
  let sourceValue = '';

  const src = lookupSource(emailKey(r.email));
  if (src) {
    const parts = splitName(src.name);
    if (parts) {
      if (needFirst && needLast) {
        pFirst = parts.first;
        if (parts.last) pLast = parts.last; // single-token names fill first only
        source = src.source; confidence = 'high'; sourceValue = src.name;
      } else if (needFirst && parts.last && lc(parts.last) === lc(cl) && parts.first) {
        pFirst = parts.first; // present last matches source -> same person
        source = src.source; confidence = 'medium'; sourceValue = src.name;
      } else if (needLast && parts.first && lc(parts.first) === lc(cf) && parts.last) {
        pLast = parts.last; // present first matches source -> same person
        source = src.source; confidence = 'medium'; sourceValue = src.name;
      }
    }
  }

  // Local-part fallback: only when no sourced proposal and both fields empty.
  if (!source && needFirst && needLast) {
    const local = lc(String(r.email).split('@')[0]);
    if (/^[a-z]{2,}[._][a-z]{2,}$/.test(local)) {
      const [t1, t2] = local.split(/[._]/);
      if (!ROLE_WORDS.has(t1) && !ROLE_WORDS.has(t2)) {
        pFirst = title(t1); pLast = title(t2);
        source = 'localpart'; confidence = 'low'; sourceValue = local;
      }
    }
  }

  if (pFirst === '' && pLast === '') continue; // no usable proposal

  proposals.push({
    email: r.email, current_first: cf, current_last: cl,
    proposed_first: pFirst, proposed_last: pLast, source, confidence, source_value: sourceValue,
  });
  tally[confidence]++;
  tally[source]++;
}

// --- write proposed_names.csv --------------------------------------------
const propLines = ['email,current_first,current_last,proposed_first,proposed_last,source,confidence,source_value'];
for (const p of proposals) {
  propLines.push(csvRow([
    p.email, p.current_first, p.current_last,
    p.proposed_first, p.proposed_last, p.source, p.confidence, p.source_value,
  ]));
}
writeFileSync(need('out-proposed'), propLines.join('\n') + '\n');

// --- summary to stdout ----------------------------------------------------
const total = cleaned.length;
console.log(`to_verify.csv      : ${total} data rows`);
console.log(`name completeness  : both=${completeness.both} firstOnly=${completeness.firstOnly} lastOnly=${completeness.lastOnly} neither=${completeness.neither}`);
console.log(`proposed_names.csv : ${proposals.length} proposals`);
console.log(`  by confidence    : high=${tally.high} medium=${tally.medium} low=${tally.low}`);
console.log(`  by source        : join_submissions=${tally.join_submissions} chat_logs=${tally.chat_logs} localpart=${tally.localpart}`);
const pctBefore = ((completeness.both / total) * 100).toFixed(1);
const fullAfter = completeness.both + proposals.filter((p) => {
  const f = p.current_first || p.proposed_first;
  const l = p.current_last || p.proposed_last;
  return f && l;
}).length;
console.log(`first+last complete: ${completeness.both}/${total} (${pctBefore}%) -> up to ${fullAfter}/${total} (${((fullAfter / total) * 100).toFixed(1)}%) if all proposals applied`);
