// Client script for the internal campaign dashboard (pages/internal/campaign.astro).
// Fetches /api/campaign/stats and renders the metrics. Cloudflare Access gates the
// route, so the Access cookie rides the same-origin fetch; an unauthenticated
// request comes back 401 and we show a sign-in note. Dependency-free and CSP-safe:
// no inline handlers, and response data is written via textContent, never innerHTML.
// DOM is built with appendChild (not ParentNode.append) because the worker
// Cloudflare types share this program and break append's overload resolution.

interface Stats {
  campaign: string;
  viewer?: string;
  totals: {
    subscribed: number;
    sent: number;
    failed: number;
    remaining: number;
    delivered: number;
    bounced: number;
    complained: number;
    uniqueOpens: number;
    totalOpens: number;
    uniqueClicks: number;
    totalClicks: number;
    unsubscribed: number;
  };
  rates: {
    deliveryRate: number;
    openRate: number;
    clickRate: number;
    bounceRate: number;
    complaintRate: number;
    unsubRate: number;
  };
  flags: { bounceHigh: boolean; complaintHigh: boolean };
  topLinks: { url: string; clicks: number }[];
  sendsByHour: { hour: string; sent: number }[];
  recipients?: { opened: string[]; clicked: string[]; bounced: string[]; unsubscribed: string[] };
}

// Keep in sync with the campaign ids in worker/lib/campaigns/.
const CAMPAIGNS = [
  { id: "launch-2026-06", label: "Launch letter (Jun 2026)" },
  { id: "scorecard-2026-06", label: "Candidate scorecard (Jun 2026)" },
];

const byId = (id: string): HTMLElement | null => document.getElementById(id);
const num = (x: number): string => x.toLocaleString("en-US");
const pct = (x: number): string => `${(x * 100).toFixed(1)}%`;

function add(parent: Node, ...kids: Node[]): void {
  for (const kid of kids) parent.appendChild(kid);
}

function el(tag: string, className = "", text = ""): HTMLElement {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function setText(id: string, text: string): void {
  const node = byId(id);
  if (node) node.textContent = text;
}

function clear(node: HTMLElement): void {
  while (node.firstChild) node.removeChild(node.firstChild);
}

function card(label: string, value: string, note = ""): HTMLElement {
  const div = el("div", "card");
  add(div, el("div", "card-value", value), el("div", "card-label", label));
  if (note) add(div, el("div", "card-note", note));
  return div;
}

function renderCards(stats: Stats): void {
  const node = byId("cards");
  if (!node) return;
  clear(node);
  const t = stats.totals;
  const r = stats.rates;
  add(
    node,
    card("Sent", num(t.sent), `${num(t.remaining)} not yet sent`),
    card("Delivered", num(t.delivered), `${pct(r.deliveryRate)} of sent`),
    card("Unique opens", num(t.uniqueOpens), pct(r.openRate)),
    card("Unique clicks", num(t.uniqueClicks), pct(r.clickRate)),
    card("Bounced", num(t.bounced), pct(r.bounceRate)),
    card("Complaints", num(t.complained), pct(r.complaintRate)),
    card("Unsubscribed", num(t.unsubscribed), pct(r.unsubRate)),
    card("Send errors", num(t.failed)),
  );
}

function renderFlags(stats: Stats): void {
  const node = byId("flags");
  if (!node) return;
  clear(node);
  const bounce = stats.flags.bounceHigh;
  const complaint = stats.flags.complaintHigh;
  add(
    node,
    el(
      "span",
      `flag ${bounce ? "flag-bad" : "flag-ok"}`,
      `Bounce ${pct(stats.rates.bounceRate)} ${bounce ? "(over 2%)" : "(ok)"}`,
    ),
    el(
      "span",
      `flag ${complaint ? "flag-bad" : "flag-ok"}`,
      `Complaints ${pct(stats.rates.complaintRate)} ${complaint ? "(over 0.1%)" : "(ok)"}`,
    ),
  );
}

function renderChart(stats: Stats): void {
  const node = byId("sends-chart");
  if (!node) return;
  clear(node);
  if (stats.sendsByHour.length === 0) {
    node.textContent = "No sends recorded yet.";
    return;
  }
  const max = stats.sendsByHour.reduce((m, h) => Math.max(m, h.sent), 0);
  for (const h of stats.sendsByHour) {
    const row = el("div", "bar-row");
    const track = el("span", "bar-track");
    const fill = el("span", "bar-fill");
    fill.style.width = max > 0 ? `${(h.sent / max) * 100}%` : "0";
    add(track, fill);
    add(row, el("span", "bar-label", `${h.hour}:00`), track, el("span", "bar-val", num(h.sent)));
    add(node, row);
  }
}

function renderLinks(stats: Stats): void {
  const node = byId("top-links");
  if (!node) return;
  clear(node);
  if (stats.topLinks.length === 0) {
    node.textContent = "No link clicks recorded yet.";
    return;
  }
  const ul = el("ul");
  for (const link of stats.topLinks) {
    const li = el("li");
    const a = document.createElement("a");
    a.href = link.url;
    a.textContent = link.url;
    a.rel = "noopener noreferrer";
    add(li, el("span", "link-count", num(link.clicks)), a);
    add(ul, li);
  }
  add(node, ul);
}

function renderRecipients(stats: Stats): void {
  const node = byId("recipients");
  if (!node) return;
  clear(node);
  if (!stats.recipients) return;
  const groups: [string, string[]][] = [
    ["Opened", stats.recipients.opened],
    ["Clicked", stats.recipients.clicked],
    ["Bounced", stats.recipients.bounced],
    ["Unsubscribed", stats.recipients.unsubscribed],
  ];
  for (const [name, emails] of groups) {
    add(node, el("h3", "", `${name} (${num(emails.length)})`));
    const ul = el("ul", "email-list");
    for (const email of emails) add(ul, el("li", "", email));
    add(node, ul);
  }
}

function render(stats: Stats): void {
  renderFlags(stats);
  renderCards(stats);
  renderChart(stats);
  renderLinks(stats);
  renderRecipients(stats);
}

let currentCampaign = CAMPAIGNS[0].id;
let showDetail = false;

async function load(): Promise<void> {
  setText("dash-status", "Loading...");
  const detail = showDetail ? "&detail=1" : "";
  try {
    const res = await fetch(
      `/api/campaign/stats?campaign=${encodeURIComponent(currentCampaign)}${detail}`,
      { headers: { Accept: "application/json" } },
    );
    if (res.status === 401) {
      setText("dash-status", "Not authorized. Sign in through Cloudflare Access to view this page.");
      return;
    }
    if (!res.ok) {
      setText("dash-status", `Could not load stats (HTTP ${res.status}).`);
      return;
    }
    const stats = (await res.json()) as Stats;
    setText("dash-status", stats.viewer ? `Signed in as ${stats.viewer}` : "");
    render(stats);
  } catch {
    setText("dash-status", "Network error loading stats.");
  }
}

function init(): void {
  const select = byId("campaign-select") as HTMLSelectElement | null;
  if (select) {
    for (const c of CAMPAIGNS) {
      const opt = document.createElement("option");
      opt.value = c.id;
      opt.textContent = c.label;
      add(select, opt);
    }
    select.addEventListener("change", () => {
      currentCampaign = select.value;
      void load();
    });
  }
  const toggle = byId("detail-toggle") as HTMLButtonElement | null;
  if (toggle) {
    toggle.addEventListener("click", () => {
      showDetail = !showDetail;
      toggle.textContent = showDetail ? "Hide recipients" : "Show recipients";
      void load();
    });
  }
  void load();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
