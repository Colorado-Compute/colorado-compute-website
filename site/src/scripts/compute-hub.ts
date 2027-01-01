// Progressive enhancement for /compute/: Ladder Quest XP explorer,
// Solar Campus Capital Stack scenario switcher, and Holocene Earth Calendar converter.
import {
  COMPUTE_LADDER,
  QUANTUM_BESIDE,
  SOLAR_SCENARIOS,
  computeMatrixData,
  toHoloceneEarth,
  type CalendarSystem,
  type MatrixLocation,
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

  // 3. Holocene Earth Calendar (default Light Side) / Roman Empire Calendar (opt-in Dark Side)
  const calBox = root.querySelector<HTMLElement>("[data-cal-box]");
  const dateInput = root.querySelector<HTMLInputElement>("[data-solar-date]");
  const presetBtns = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-solar-preset]"));
  const modeBtns = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-cal-mode]"));
  const outDoy = root.querySelector<HTMLElement>("[data-solar-doy]");
  const outBlock = root.querySelector<HTMLElement>("[data-solar-block]");
  const outWeek = root.querySelector<HTMLElement>("[data-solar-week]");
  const outStatus = root.querySelector<HTMLElement>("[data-solar-status]");
  const outNote = root.querySelector<HTMLElement>("[data-solar-note]");
  const lblBlock = root.querySelector<HTMLElement>("[data-lbl-block]");
  const lblWeek = root.querySelector<HTMLElement>("[data-lbl-week]");
  const lblStatus = root.querySelector<HTMLElement>("[data-lbl-status]");
  const matrixHost = root.querySelector<HTMLElement>("[data-cal-matrix]");
  const matrixHeading = root.querySelector<HTMLElement>("[data-matrix-heading]");
  const layerBtns = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-layer-tog]"));
  const locBtns = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-cal-loc]"));
  let calMode: CalendarSystem = "holocene";
  let calLoc: MatrixLocation = "boulder";
  const layers = { moons: true, forces: true, moonlight: true, geo: true };

  function fmtDur(h: number): string {
    const t = Math.round(h * 60);
    return `${Math.floor(t / 60)}h ${String(t % 60).padStart(2, "0")}m`;
  }

  function renderMatrix() {
    if (!matrixHost) return;
    const ds = computeMatrixData(calMode, calLoc);
    if (matrixHeading) matrixHeading.textContent = `${ds.title} | ${ds.subtitle}`;
    const frag = document.createDocumentFragment();
    const selIso = dateInput?.value || "2026-12-31";
    ds.rows.forEach((r, ri) => {
      const row = document.createElement("div");
      row.className = ri > 0 && ri % 3 === 0 ? "ch-matrix-row q-gap" : "ch-matrix-row";
      const lbl = document.createElement("div");
      lbl.className = "ch-matrix-lbl";
      const sw = document.createElement("span");
      sw.className = "ch-matrix-swatch";
      sw.style.background = r.color;
      const txt = document.createElement("span");
      txt.textContent = r.label;
      lbl.appendChild(sw);
      lbl.appendChild(txt);
      row.appendChild(lbl);

      for (let c = 1; c <= 32; c++) {
        if (c > r.days) {
          row.appendChild(document.createElement("div"));
          continue;
        }
        const cell = r.cells[c - 1];
        const btn = document.createElement("button");
        btn.type = "button";
        const cls = ["ch-matrix-cell"];
        if (layers.moonlight && cell.brightEve) cls.push("is-moonlight");
        if (calMode === "holocene" && cell.dayNum === 32) cls.push("is-day32");
        if (layers.forces && cell.milestone) cls.push("is-force");
        if (layers.geo && cell.isGeoPeak) cls.push("is-geo");
        if (cell.iso === selIso) cls.push(calMode === "holocene" ? "is-sel" : "is-roman-sel");
        btn.className = cls.join(" ");
        if (cell.dayNum === 1 && r.card) {
          btn.style.borderLeftWidth = "3px";
          btn.style.borderLeftColor = r.color;
        }
        btn.textContent = layers.moons && cell.glyph ? cell.glyph : String(cell.dayNum);
        const info = `${cell.lunarLabel}, ${cell.hecCompact} (${cell.iso}) | ${fmtDur(cell.dayLenHours)} | ${cell.tempC.toFixed(1)}C | Tide ${cell.tide.toFixed(2)}x | Geo ${cell.geoPct}%`;
        const fullInfo = cell.milestone ? `${info} | ${cell.milestone}` : info;
        btn.title = fullInfo;
        btn.setAttribute("aria-label", fullInfo);
        btn.addEventListener("click", () => {
          if (dateInput) dateInput.value = cell.iso;
          updateCalendar(cell.iso);
          renderMatrix();
        });
        row.appendChild(btn);
      }
      frag.appendChild(row);
    });
    matrixHost.replaceChildren(frag);
  }

  function applyCalMode(mode: CalendarSystem) {
    calMode = mode;
    if (calBox) calBox.setAttribute("data-cal-system", mode);
    modeBtns.forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.calMode === mode));
    });
    if (lblBlock) lblBlock.textContent = mode === "holocene" ? "Quarter / Orbital" : "ISO Date";
    if (lblWeek) lblWeek.textContent = mode === "holocene" ? "Lunar Day" : "Holocene Earth";
    if (lblStatus) lblStatus.textContent = mode === "holocene" ? "Mean Solar Arc" : "System";
    if (dateInput?.value) updateCalendar(dateInput.value);
    renderMatrix();
  }

  function updateCalendar(iso: string) {
    try {
      const conv = toHoloceneEarth(iso);
      if (calMode === "holocene") {
        if (outDoy) outDoy.textContent = `${conv.monthName} ${conv.dayInMonth}, ${conv.holoceneYear}`;
        if (outBlock) outBlock.textContent = `${conv.quarterName} (Day ${conv.dayOfYear}/${conv.yearLength})`;
        if (outWeek) outWeek.textContent = `${conv.lunarGlyph} ${conv.lunarDayLabel}`;
        if (outStatus) outStatus.textContent = `${conv.solarArcDeg.toFixed(1)} deg solar arc`;
        if (outNote) outNote.textContent = conv.note;
      } else {
        if (outDoy) outDoy.textContent = conv.romanLabel;
        if (outBlock) outBlock.textContent = `ISO ${conv.isoDate}`;
        if (outWeek) outWeek.textContent = conv.formattedCompact;
        if (outStatus) outStatus.textContent = "Legacy Roman Empire Grid";
        if (outNote) outNote.textContent = "Compatibility mode anchored to 153 BCE Jan 1 consul shift. Switch back to Holocene Earth for equinox-anchored dates.";
      }
    } catch {
      if (outDoy) outDoy.textContent = "Invalid date";
      if (outBlock) outBlock.textContent = "";
      if (outWeek) outWeek.textContent = "";
      if (outStatus) outStatus.textContent = "";
      if (outNote) outNote.textContent = "Enter a valid calendar date such as 2026-12-31.";
    }
  }

  modeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      applyCalMode(btn.dataset.calMode === "roman" ? "roman" : "holocene");
    });
  });

  dateInput?.addEventListener("input", () => {
    if (dateInput.value) {
      updateCalendar(dateInput.value);
      renderMatrix();
    }
  });

  presetBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const val = btn.dataset.solarPreset ?? "2026-12-31";
      if (dateInput) dateInput.value = val;
      updateCalendar(val);
      renderMatrix();
    });
  });

  layerBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.layerTog as keyof typeof layers | undefined;
      if (!key) return;
      layers[key] = !layers[key];
      btn.setAttribute("aria-pressed", String(layers[key]));
      renderMatrix();
    });
  });

  locBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      calLoc = btn.dataset.calLoc === "null" ? "null" : "boulder";
      locBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.calLoc === calLoc)));
      renderMatrix();
    });
  });

  renderMatrix();
}
