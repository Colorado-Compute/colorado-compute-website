// Progressive enhancement for /policies/: Harm Penalty calculator,
// C.R.S. § 13-1-127 Solo-LLC claim simulator, and Structural Reform tabs.
import { calcHarmPenalty, calcSoloLlcStatus, REFORM_BRIEFS } from "../lib/policies_data";

const root = document.querySelector<HTMLElement>("[data-policies-hub]");
if (root) {
  // 1. State AG Penalty Simulator
  const revBtns = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-rev-m]"));
  const revOut = root.querySelector<HTMLElement>("[data-pen-rev]");
  const lowOut = root.querySelector<HTMLElement>("[data-pen-low]");
  const highOut = root.querySelector<HTMLElement>("[data-pen-high]");

  revBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const m = Number(btn.dataset.revM ?? "1000");
      revBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      const res = calcHarmPenalty(m);
      if (revOut) revOut.textContent = res.revenueLabel;
      if (lowOut) lowOut.textContent = res.lowLabel;
      if (highOut) highOut.textContent = res.highLabel;
    });
  });

  // 2. C.R.S. § 13-1-127 Solo-LLC Claim Amount Simulator
  const claimBtns = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-claim-usd]"));
  const claimAmt = root.querySelector<HTMLElement>("[data-llc-amt]");
  const claimCur = root.querySelector<HTMLElement>("[data-llc-current]");
  const claimProp = root.querySelector<HTMLElement>("[data-llc-proposed]");

  claimBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const usd = Number(btn.dataset.claimUsd ?? "25000");
      claimBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      const res = calcSoloLlcStatus(usd);
      if (claimAmt) claimAmt.textContent = res.amountLabel;
      if (claimCur) claimCur.textContent = res.currentLaw;
      if (claimProp) claimProp.textContent = res.proposedLaw;
    });
  });

  // 3. Structural Policy Brief Switcher
  const tabBtns = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-brief-id]"));
  const brHead = root.querySelector<HTMLElement>("[data-brief-head]");
  const brSum = root.querySelector<HTMLElement>("[data-brief-summary]");
  const brLink = root.querySelector<HTMLAnchorElement>("[data-brief-link]");
  const metricLabels = Array.from(root.querySelectorAll<HTMLElement>("[data-metric-label]"));
  const metricVals = Array.from(root.querySelectorAll<HTMLElement>("[data-metric-val]"));

  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const brief = REFORM_BRIEFS.find((r) => r.id === btn.dataset.briefId) ?? REFORM_BRIEFS[0];
      tabBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      if (brHead) brHead.textContent = brief.headline;
      if (brSum) brSum.textContent = brief.summary;
      if (brLink) brLink.href = brief.repoUrl;
      brief.metrics.forEach((m, i) => {
        if (metricLabels[i]) metricLabels[i].textContent = m.label;
        if (metricVals[i]) metricVals[i].textContent = m.value;
      });
    });
  });
}
