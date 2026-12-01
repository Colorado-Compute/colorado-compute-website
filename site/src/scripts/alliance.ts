// Progressive enhancement for /alliance/: Front Range node selection & charter unlock counter.
import { ALLIANCE_MEMBERS } from "../lib/alliance_data";

const root = document.querySelector<HTMLElement>("[data-alliance-hub]");
if (root) {
  const unlocked = new Set<string>(["state-of-colorado", "boulder"]);
  const cityBtns = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-city-id]"));
  const toggleBtn = root.querySelector<HTMLButtonElement>("[data-toggle-unlock]");
  const titleEl = root.querySelector<HTMLElement>("[data-city-title]");
  const anchorEl = root.querySelector<HTMLElement>("[data-city-anchor]");
  const badgeEl = root.querySelector<HTMLElement>("[data-city-badge]");
  const descEl = root.querySelector<HTMLElement>("[data-city-desc]");
  const xpLabel = root.querySelector<HTMLElement>("[data-alliance-xp-label]");
  const xpFill = root.querySelector<HTMLElement>("[data-alliance-xp-fill]");

  let activeId = ALLIANCE_MEMBERS[1].id; // Boulder default

  function render() {
    const member = ALLIANCE_MEMBERS.find((m) => m.id === activeId) ?? ALLIANCE_MEMBERS[0];
    if (titleEl) titleEl.textContent = member.jurisdiction;
    if (anchorEl) anchorEl.textContent = member.anchor;
    if (badgeEl) badgeEl.textContent = member.metricBadge;
    if (descEl) descEl.textContent = member.valueProp;

    const isUnlocked = unlocked.has(member.id);
    if (toggleBtn) {
      toggleBtn.setAttribute("aria-pressed", String(isUnlocked));
      toggleBtn.textContent = isUnlocked
        ? `Target Active: ${member.jurisdiction} (Click to Toggle)`
        : `Simulate Charter Unlock: ${member.jurisdiction}`;
    }

    cityBtns.forEach((btn) => {
      const id = btn.dataset.cityId ?? "";
      btn.setAttribute("aria-pressed", String(id === activeId));
      btn.dataset.unlocked = String(unlocked.has(id));
    });

    const count = unlocked.size;
    const pct = Math.round((count / ALLIANCE_MEMBERS.length) * 100);
    if (xpFill) xpFill.style.width = `${pct}%`;
    if (xpLabel) xpLabel.textContent = `${count} of ${ALLIANCE_MEMBERS.length} Jurisdictions Modeled · ${pct}% Corridor Coverage`;
  }

  cityBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeId = btn.dataset.cityId ?? activeId;
      render();
    });
  });

  toggleBtn?.addEventListener("click", () => {
    if (unlocked.has(activeId)) {
      if (unlocked.size > 1) unlocked.delete(activeId);
    } else {
      unlocked.add(activeId);
    }
    render();
  });

  render();
}
