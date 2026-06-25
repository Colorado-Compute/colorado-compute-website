// Integration guards for the CSP violation sink (worker/index.ts handleCspReport
// + scheduled digest), run inside workerd with a real in-memory D1.
//
// Pins three properties: (1) a report is persisted as a normalized, deduplicated
// row; (2) a crafted report is stored as inert data with the table intact (OWASP
// A03, same parameterized-write guarantee as the form endpoints); (3) the weekly
// digest selects only violation types new in the window and stays silent
// otherwise. The scheduled() handler is exercised end to end as a smoke check.

import { env } from "cloudflare:workers";
import { createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { beforeEach, describe, expect, it } from "vitest";

import worker, { buildCspDigest } from "../../worker/index";

const ORIGIN = "https://coloradoai.us";

async function clearCsp(): Promise<void> {
  await env.DB.prepare("DELETE FROM csp_reports").run();
}

let nextIp = 0;
function freshIp(): string {
  return `198.51.100.${(nextIp++ % 250) + 1}`;
}

function cspBody(over: Record<string, unknown> = {}) {
  return {
    "csp-report": {
      "document-uri": "https://coloradoai.us/",
      "effective-directive": "script-src-elem",
      "blocked-uri": "https://cdn.evil.example/x.js",
      ...over,
    },
  };
}

async function postCspReport(report: unknown, ip = freshIp()): Promise<Response> {
  const ctx = createExecutionContext();
  const res = await worker.fetch(
    new Request(`${ORIGIN}/api/csp-report`, {
      method: "POST",
      body: JSON.stringify(report),
      headers: { "Content-Type": "application/csp-report", "CF-Connecting-IP": ip },
    }),
    env,
    ctx,
  );
  await waitOnExecutionContext(ctx);
  return res;
}

async function cspRows(): Promise<Record<string, unknown>[]> {
  const r = await env.DB.prepare("SELECT * FROM csp_reports ORDER BY signature").all();
  return (r.results ?? []) as Record<string, unknown>[];
}

async function insertRow(
  directive: string,
  blocked: string,
  doc: string,
  count: number,
  firstSeen: string,
  lastSeen: string,
): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO csp_reports
       (signature, directive, blocked_uri, document_uri, count, first_seen, last_seen)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(`${directive}|${blocked}|${doc}`, directive, blocked, doc, count, firstSeen, lastSeen)
    .run();
}

const DAY = 24 * 60 * 60 * 1000;

describe("CSP report persistence", () => {
  beforeEach(clearCsp);

  it("persists a normalized row and returns 204", async () => {
    const res = await postCspReport(cspBody());
    expect(res.status).toBe(204);

    const rows = await cspRows();
    expect(rows).toHaveLength(1);
    expect(rows[0].directive).toBe("script-src-elem");
    expect(rows[0].blocked_uri).toBe("https://cdn.evil.example"); // scheme+host, path dropped
    expect(rows[0].document_uri).toBe("/");
    expect(rows[0].count).toBe(1);
    expect(typeof rows[0].first_seen).toBe("string");
  });

  it("deduplicates by signature and increments the count", async () => {
    const ip = freshIp();
    await postCspReport(cspBody(), ip);
    await postCspReport(cspBody(), ip);

    const rows = await cspRows();
    expect(rows).toHaveLength(1);
    expect(rows[0].count).toBe(2);
  });

  it("stores a query string nowhere (PII minimization)", async () => {
    await postCspReport(
      cspBody({
        "document-uri": "https://coloradoai.us/join/?email=a@b.com",
        "blocked-uri": "https://cdn.evil.example/p?token=secret",
      }),
    );
    const rows = await cspRows();
    expect(rows[0].document_uri).toBe("/join/");
    expect(rows[0].blocked_uri).toBe("https://cdn.evil.example");
    expect(JSON.stringify(rows[0])).not.toContain("secret");
    expect(JSON.stringify(rows[0])).not.toContain("@");
  });
});

describe("CSP report injection is structurally prevented", () => {
  beforeEach(clearCsp);

  it("stores a SQL-metacharacter payload as inert data, table intact", async () => {
    // blocked-uri is not a valid URL, so it passes through normalization as a
    // lowercased string and reaches the parameterized write verbatim.
    const payload = "'; DROP TABLE csp_reports;--";
    const res = await postCspReport(cspBody({ "blocked-uri": payload }));
    expect(res.status).toBe(204);

    // The table still exists and is queryable, and the payload is stored as data.
    const rows = await cspRows();
    expect(rows).toHaveLength(1);
    expect(rows[0].blocked_uri).toBe(payload.toLowerCase());

    // A second write still works, proving the table was never dropped.
    await postCspReport(cspBody());
    expect((await cspRows()).length).toBe(2);
  });
});

describe("CSP weekly digest", () => {
  beforeEach(clearCsp);

  it("includes only violation types new within the window", async () => {
    const now = Date.now();
    const old = new Date(now - 30 * DAY).toISOString();
    const recent = new Date(now - 1 * DAY).toISOString();
    await insertRow("img-src", "https://old.example", "/", 9, old, old);
    await insertRow("script-src-elem", "https://new.example", "/framework/", 2, recent, recent);

    const since = new Date(now - 7 * DAY).toISOString();
    const digest = await buildCspDigest(env, since);
    expect(digest).not.toBeNull();
    expect(digest?.subject).toContain("1 new violation type");
    expect(digest?.body).toContain("https://new.example");
    expect(digest?.body).not.toContain("https://old.example");
    // Totals still count every row on record.
    expect(digest?.body).toContain("Distinct violation types on record: 2");
  });

  it("returns null (stays silent) when nothing is new in the window", async () => {
    const now = Date.now();
    const old = new Date(now - 30 * DAY).toISOString();
    await insertRow("img-src", "https://old.example", "/", 9, old, old);

    const since = new Date(now - 7 * DAY).toISOString();
    expect(await buildCspDigest(env, since)).toBeNull();
  });
});

describe("scheduled() digest handler", () => {
  beforeEach(clearCsp);

  it("runs without throwing on an empty table (silent) and with a new row", async () => {
    const controller = { scheduledTime: Date.now(), cron: "0 15 * * 1", noRetry() {} };

    const ctx1 = createExecutionContext();
    await worker.scheduled?.(controller, env, ctx1);
    await waitOnExecutionContext(ctx1);

    const recent = new Date(Date.now() - 1 * DAY).toISOString();
    await insertRow("script-src-elem", "https://new.example", "/", 1, recent, recent);

    const ctx2 = createExecutionContext();
    await worker.scheduled?.(controller, env, ctx2);
    await waitOnExecutionContext(ctx2);
  });
});
