// Client behavior for the JoinForm commitments: a live "you're with us on
// N of M" counter, plus carry-over of the checked commitments via localStorage.
// Only the deep (Framework) join renders commitments; on the compact (home)
// form there are no checkboxes, so this no-ops there.
//
// Progressive enhancement only: the checkboxes are real inputs that work
// without this script; it adds the counter and the remembered selections.
// Idempotent and scoped to whatever input[name="commitments"] exist on the
// page, so importing it from multiple components is safe.

const STORAGE_KEY = "coai:commitments";

function readSaved(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const parsed: unknown = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed.map(String) : []);
  } catch {
    return new Set();
  }
}

function writeSaved(ids: string[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Private mode or storage full: the page still works, selections just
    // are not remembered across pages.
  }
}

function init(): void {
  const boxes = Array.from(
    document.querySelectorAll<HTMLInputElement>('input[name="commitments"]'),
  );
  if (boxes.length === 0) return;

  const counters = Array.from(document.querySelectorAll<HTMLElement>("[data-commit-count]"));
  const total = boxes.length;

  const update = (persist: boolean) => {
    const checkedIds = boxes.filter((b) => b.checked).map((b) => b.value);
    for (const el of counters) el.textContent = String(checkedIds.length);
    if (persist) writeSaved(checkedIds);
  };

  // Hydrate from any prior selection, ignoring ids no longer on the page.
  const saved = readSaved();
  if (saved.size > 0) {
    for (const box of boxes) if (saved.has(box.value)) box.checked = true;
  }

  for (const box of boxes) {
    box.addEventListener("change", () => update(true));
  }

  // Also reflect the page total into any "of M" slot that opts in.
  for (const el of document.querySelectorAll<HTMLElement>("[data-commit-total]")) {
    el.textContent = String(total);
  }

  // Initial paint reflects hydrated state; persist so a fresh visit and a
  // returning one converge on the same stored set.
  update(saved.size > 0);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init, { once: true });
} else {
  init();
}
