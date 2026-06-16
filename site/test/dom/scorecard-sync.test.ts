import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const STORAGE_KEY = "coai:commitments";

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
});
