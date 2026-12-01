// Progressive enhancement for /compute/: Ladder Quest XP explorer,
// Solar Campus Capital Stack scenario switcher, and 50-Week Solar Calendar converter.
import {
  COMPUTE_LADDER,
  QUANTUM_BESIDE,
  SOLAR_SCENARIOS,
  toColoradoSolar,
} from "../lib/compute_hub";

const root = document.querySelector<HTMLElement>("[data-compute-hub]");
if (root) {
  // 1. Gamified 5-Rung Compute Ladder
  const rungBtns = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-rung-btn]"));
  const xpFill = root.querySelector<HTMLElement>("[data-xp-fill]");
  const xpLabel = root.querySelector<HTMLElement>("[data-xp-label]");
  const detailTitle = root.querySelector<HTMLElement>("[data-rung-title]");
  const detailPlace = root.querySelector<HTMLElement>("[data-rung-place]");
  const detailGnome = root.querySelector<HTMLElement>("[data-rung-gnome]");
  const detailHorizon = root.querySelector<HTMLElement>("[data-rung-horizon]");
  const detailSummary = root.querySelector<HTMLElement>("[data-rung-summary]");
  const powerBar = root.querySelector<HTMLElement>("[data-power-bar]");
  const waterBar = root.querySelector<HTMLElement>("[data-water-bar]");
  const powerLabel = root.querySelector<HTMLElement>("[data-power-label]");
  const waterLabel = root.querySelector<HTMLElement>("[data-water-label]");

  function selectRung(key: string) {
    rungBtns.forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.rungBtn === key));
    });

    if (key === "quantum") {
      if (xpFill) xpFill.style.width = "100%";
      if (xpLabel) xpLabel.textContent = "Discovery Mode Unlocked (All 5 Rungs + Quantum)";
      if (detailTitle) detailTitle.textContent = QUANTUM_BESIDE.name;
      if (detailPlace) detailPlace.textContent = QUANTUM_BESIDE.place;
      if (detailGnome) detailGnome.textContent = QUANTUM_BESIDE.gnome;
      if (detailHorizon) detailHorizon.textContent = QUANTUM_BESIDE.horizon;
      if (detailSummary) detailSummary.textContent = QUANTUM_BESIDE.summary;
      if (powerBar) powerBar.style.width = "85%";
      if (waterBar) waterBar.style.width = "95%";
      if (powerLabel) powerLabel.textContent = "Optical + low-heat research infrastructure";
      if (waterLabel) waterLabel.textContent = "Closed-loop cryogenic lab cooling";
      return;
    }

    const level = Number(key);
    const rung = COMPUTE_LADDER.find((r) => r.level === level) ?? COMPUTE_LADDER[2];
    if (xpFill) xpFill.style.width = `${rung.level * 20}%`;
    if (xpLabel) xpLabel.textContent = `Level ${rung.level} of 5 · ${rung.level * 20}% Ladder Progression`;
    if (detailTitle) detailTitle.textContent = `Rung ${rung.level}: ${rung.name}`;
    if (detailPlace) detailPlace.textContent = rung.place;
    if (detailGnome) detailGnome.textContent = rung.gnome;
    if (detailHorizon) detailHorizon.textContent = rung.horizon;
    if (detailSummary) detailSummary.textContent = rung.summary;
    if (powerBar) powerBar.style.width = `${rung.powerPct}%`;
    if (waterBar) waterBar.style.width = `${rung.waterPct}%`;
    if (powerLabel) powerLabel.textContent = rung.powerText;
    if (waterLabel) waterLabel.textContent = rung.waterText;
  }

  rungBtns.forEach((btn) => {
    btn.addEventListener("click", () => selectRung(btn.dataset.rungBtn ?? "3"));
  });

  // 2. Solar Campus Capital Stack Simulator
  const stackBtns = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-stack-id]"));
  const stackTotal = root.querySelector<HTMLElement>("[data-stack-total]");
  const stackCaption = root.querySelector<HTMLElement>("[data-stack-caption]");
  const segPrivate = root.querySelector<HTMLElement>("[data-seg-private]");
  const segGrants = root.querySelector<HTMLElement>("[data-seg-grants]");
  const segVendor = root.querySelector<HTMLElement>("[data-seg-vendor]");

  function selectScenario(id: string) {
    const sc = SOLAR_SCENARIOS.find((s) => s.id === id) ?? SOLAR_SCENARIOS[1];
    stackBtns.forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.stackId === sc.id));
    });
    if (stackTotal) stackTotal.textContent = sc.totalLabel;
    if (stackCaption) stackCaption.textContent = sc.caption;
    if (segPrivate) segPrivate.style.width = `${sc.privateAndTaxCreditPct}%`;
    if (segGrants) segGrants.style.width = `${sc.grantsAndMatchPct}%`;
    if (segVendor) segVendor.style.width = `${sc.vendorDiscountPct}%`;
  }

  stackBtns.forEach((btn) => {
    btn.addEventListener("click", () => selectScenario(btn.dataset.stackId ?? "base"));
  });

  // 3. 50-Week Solar Calendar Date Converter
  const dateInput = root.querySelector<HTMLInputElement>("[data-solar-date]");
  const presetBtns = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-solar-preset]"));
  const outDoy = root.querySelector<HTMLElement>("[data-solar-doy]");
  const outBlock = root.querySelector<HTMLElement>("[data-solar-block]");
  const outWeek = root.querySelector<HTMLElement>("[data-solar-week]");
  const outStatus = root.querySelector<HTMLElement>("[data-solar-status]");
  const outNote = root.querySelector<HTMLElement>("[data-solar-note]");

  function updateCalendar(iso: string) {
    try {
      const conv = toColoradoSolar(iso);
      if (outDoy) outDoy.textContent = `Day ${conv.dayOfYear}`;
      if (outBlock) {
        outBlock.textContent = conv.isBreak
          ? `${conv.blockName} · Day ${conv.dayInBlock}`
          : `${conv.blockName} · Day ${conv.dayInBlock}`;
      }
      if (outWeek) {
        outWeek.textContent = conv.weekInMonth
          ? `Week ${conv.weekInMonth} · ${conv.dayOfWeekLabel}`
          : conv.dayOfWeekLabel;
      }
      if (outStatus) outStatus.textContent = conv.workStatus;
      if (outNote) outNote.textContent = conv.note;
    } catch {
      if (outNote) outNote.textContent = "Enter a valid calendar date such as 2026-12-01.";
    }
  }

  dateInput?.addEventListener("input", () => {
    if (dateInput.value) updateCalendar(dateInput.value);
  });

  presetBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const val = btn.dataset.solarPreset ?? "2026-12-01";
      if (dateInput) dateInput.value = val;
      updateCalendar(val);
    });
  });
}
