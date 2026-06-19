import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SCORECARD } from "../../src/lib/scorecard";

const STORAGE_KEY = "coai:commitments";

// Real pledge ids from different pillars, so the merge/prune and overall-count
// logic (which keys off the canonical ids) is exercised the way the site does.
const LEAD_ID = SCORECARD.find((g) => g.pillarClass === "lead")!.items[0].id;
const GOVERN_ID = SCORECARD.find((g) => g.pillarClass === "govern")!.items[0].id;

const SCORECARD_HTML = `
  <p>You're with us on <span data-commit-count>0</span> of <span data-commit-total>0</span></p>
  <label><input type="checkbox" name="commitments" value="a" /> A</label>
  <label><input type="checkbox" name="commitments" value="b" /> B</label>
  <label><input type="checkbox" name="commitments" value="c" /> C</label>
`;

// Build the page body from an HTML fragment without assigning innerHTML.
function setBody(fragment: string): void {
  const parsed = new DOMParser().parseFromString(fragment, "text/html");
  document.body.replaceChildren(...Array.from(parsed.body.childNodes));
}

// The module runs init() on import (document.readyState is "complete" in jsdom),
// so resetting modules and re-importing re-runs it against the current DOM.
async function runScript(): Promise<void> {
  vi.resetModules();
  await import("../../src/scripts/scorecard-sync.ts");
}

function box(value: string): HTMLInputElement {
  return document.querySelector<HTMLInputElement>(`input[value="${value}"]`)!;
}

function countText(): string | null {
  return document.querySelector("[data-commit-count]")?.textContent ?? null;
}

beforeEach(() => {
  localStorage.clear();
  document.body.replaceChildren();
});
afterEach(() => localStorage.clear());

describe("scorecard-sync", () => {
  it("hydrates checkboxes from a saved selection and updates the counter", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(["a", "c"]));
    setBody(SCORECARD_HTML);
    await runScript();

    expect(box("a").checked).toBe(true);
    expect(box("b").checked).toBe(false);
    expect(box("c").checked).toBe(true);
    expect(countText()).toBe("2");
    expect(document.querySelector("[data-commit-total]")?.textContent).toBe("3");
  });

  it("persists the selection to localStorage on change", async () => {
    setBody(SCORECARD_HTML);
    await runScript();

    const a = box("a");
    a.checked = true;
    a.dispatchEvent(new Event("change"));

    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]")).toEqual(["a"]);
    expect(countText()).toBe("1");
  });

  it("ignores saved ids that are no longer on the page", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(["a", "ghost"]));
    setBody(SCORECARD_HTML);
    await runScript();

    expect(box("a").checked).toBe(true);
    expect(countText()).toBe("1");
    // the stale id is dropped from storage on the hydrate-time persist
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]")).toEqual(["a"]);
  });

  it("no-ops on a page with no commitment checkboxes", async () => {
    setBody(`<p>nothing to track here</p>`);
    await expect(runScript()).resolves.not.toThrow();
    expect(countText()).toBeNull();
  });

  it("sets --commit-ratio and toggles is-complete on the progress element", async () => {
    setBody(SCORECARD_HTML + `<div data-commit-progress></div>`);
    await runScript();
    const bar = document.querySelector<HTMLElement>("[data-commit-progress]")!;

    expect(bar.style.getPropertyValue("--commit-ratio")).toBe("0");
    expect(bar.classList.contains("is-complete")).toBe(false);

    const a = box("a");
    a.checked = true;
    a.dispatchEvent(new Event("change"));
    // 1 of 3 boxes checked.
    expect(bar.style.getPropertyValue("--commit-ratio")).toBe(String(1 / 3));
    expect(bar.classList.contains("is-complete")).toBe(false);

    for (const v of ["b", "c"]) {
      const el = box(v);
      el.checked = true;
      el.dispatchEvent(new Event("change"));
    }
    // All 3 of 3 checked: full bar, marked complete.
    expect(bar.style.getPropertyValue("--commit-ratio")).toBe("1");
    expect(bar.classList.contains("is-complete")).toBe(true);
  });

  it("accumulates the overall count across pages and preserves other pillars' picks", async () => {
    // A pick made on another pillar page is already saved.
    localStorage.setItem(STORAGE_KEY, JSON.stringify([GOVERN_ID]));
    // This page (a different pillar) holds only its own pledge plus the cues.
    setBody(`
      <span data-commit-overall>0</span>
      <label><input type="checkbox" name="commitments" value="${LEAD_ID}" /> Lead</label>
    `);
    await runScript();

    const overall = () => document.querySelector("[data-commit-overall]")?.textContent;
    // The govern pick survives even though it is not on this page.
    expect(overall()).toBe("1");

    const lead = box(LEAD_ID);
    lead.checked = true;
    lead.dispatchEvent(new Event("change"));

    // Now two real pledges are selected across the framework, and storage keeps both.
    expect(overall()).toBe("2");
    expect(new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]"))).toEqual(
      new Set([GOVERN_ID, LEAD_ID]),
    );
  });
});
