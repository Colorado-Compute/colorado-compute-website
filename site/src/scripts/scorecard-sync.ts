// Client behavior for the pledge checkboxes: a live per-page "N of M" counter,
// a progress-bar ratio, a running "X of 10 across the framework" total, and
// carry-over of the checked pledges across pages via localStorage.
//
// Pages that render commitments: the Join form (all ten), each pillar page (its
// three), and the council page (the one). Because pillar pages hold only a
// subset, persistence MERGES into the saved set (so checking on one pillar does
// not erase another pillar's picks), then prunes anything that is neither a
// known pledge nor on the current page (clears stale/foreign ids).
//
// Progressive enhancement only: the checkboxes are real inputs that work
// without this script; it adds the counters, the bar, and the remembered
// selections. Idempotent and scoped to whatever input[name="commitments"] exist
// on the page, so importing it from multiple components is safe.
import { SCORECARD } from "../lib/scorecard";

const STORAGE_KEY = "coai:commitments";
const KNOWN_IDS = new Set(SCORECARD.flatMap((group) => group.items.map((item) => item.id)));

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
  const overalls = Array.from(document.querySelectorAll<HTMLElement>("[data-commit-overall]"));
  const bars = Array.from(document.querySelectorAll<HTMLElement>("[data-commit-progress]"));
  const total = boxes.length;
  const pageIds = boxes.map((b) => b.value);

  const update = (persist: boolean) => {
    const checkedHere = boxes.filter((b) => b.checked).map((b) => b.value);

    // Merge this page's state into the cross-page saved set: drop this page's
    // ids, re-add the ones checked here, leaving other pages' picks intact.
    const saved = readSaved();
    for (const id of pageIds) saved.delete(id);
    for (const id of checkedHere) saved.add(id);
    // Prune ids that are neither a known pledge nor present on this page.
    for (const id of [...saved]) {
      if (!KNOWN_IDS.has(id) && !pageIds.includes(id)) saved.delete(id);
    }
    if (persist) writeSaved([...saved]);

    // Per-page counter + progress ratio (0..1) for the bar fill, plus an
    // is-complete marker (all boxes on the page checked) the CSS can react to.
    for (const el of counters) el.textContent = String(checkedHere.length);
    const ratio = total > 0 ? checkedHere.length / total : 0;
    const complete = total > 0 && checkedHere.length === total;
    for (const el of bars) {
      el.style.setProperty("--commit-ratio", String(ratio));
      el.classList.toggle("is-complete", complete);
    }

    // Running total of real pledges selected across the whole framework.
    const overall = [...saved].filter((id) => KNOWN_IDS.has(id)).length;
    for (const el of overalls) el.textContent = String(overall);
  };

  // Hydrate from any prior selection, ignoring ids no longer on the page.
  const saved = readSaved();
  if (saved.size > 0) {
    for (const box of boxes) if (saved.has(box.value)) box.checked = true;
  }

  for (const box of boxes) {
    box.addEventListener("change", () => update(true));
  }

  // Reflect the page total into any "of M" slot that opts in.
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
