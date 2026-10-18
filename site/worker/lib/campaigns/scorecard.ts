// The candidate-scorecard campaign: the first bulk send to the opted-in list.
// Content is built from the canonical ten-pledge SCORECARD (src/lib/scorecard.ts,
// itself synced from 02_framework/pledges.md in colorado-compute-movement), so the
// public, directional pledge wording stays in one place. Pure string builders
// (no I/O), unit-tested in plain Node. Voice: abundance first, one clear ask,
// motto with its period, no em dashes. CAN-SPAM footer and a visible one-click
// unsubscribe are required on every send.

import { SCORECARD } from "../../../src/lib/scorecard";
import { CAMPAIGN_REPLY_TO, escapeHtml, greetingName, POSTAL_ADDRESS, SITE_ORIGIN } from "../campaign";

// Stable campaign id. Used as the campaign_sends key, so a re-send skips anyone
// already recorded. Bump this string to start a genuinely new campaign.
export const SCORECARD_CAMPAIGN_ID = "scorecard-2026-06";

export const SCORECARD_SUBJECT = "AI should make life better for every Coloradan";

// One-line inbox preview (hidden preheader), kept distinct from the subject.
const PREHEADER =
  "The ten AI pledges we are asking Colorado's next governor to take, and where it leads, before Tuesday's primary.";

interface PillarMeta {
  tagline: string;
  heading: string; // text-safe brand ink
  accent: string; // left-rule accent
}

// Pillar framing and color, keyed by the scorecard group's pillarClass. Heading
// colors are the text-safe inks; the brighter accents are used only as a rule.
const PILLAR_META: Record<string, PillarMeta> = {
  lead: {
    tagline: "Build the AI economy in Colorado, end to end: chips, energy, and quantum.",
    heading: "#8B5E14",
    accent: "#FFC72C",
  },
  govern: {
    tagline: "Deploy AI across state government on a public timeline.",
    heading: "#0F5E55",
    accent: "#1C8A7C",
  },
  protect: {
    tagline: "Hold AI to the same standard we hold ourselves.",
    heading: "#8C4A2A",
    accent: "#8C4A2A",
  },
  council: {
    tagline: "Convene a standing body to guide Colorado's AI direction in the open.",
    heading: "#20543C",
    accent: "#20543C",
  },
};

export interface ScorecardContext {
  firstName: string;
  unsubUrl: string;
  origin?: string;
}

// ---- Plain-text alternative -----------------------------------------------

export function buildScorecardText(ctx: ScorecardContext): string {
  const origin = ctx.origin ?? SITE_ORIGIN;
  const hello = greetingName(ctx.firstName);
  const lines: string[] = [
    "AI to serve all Coloradans.",
    "",
    `Hi ${hello},`,
    "",
    "The AI era can make life better for every Coloradan: prosperity that actually reaches people, more time and less grind, and the freedom to pursue purpose, family, and community. That future is not automatic. It depends on what Colorado's next governor chooses to build.",
    "",
    "Coloradans vote in the primary on Tuesday, June 30. Before you do, here are the ten pledges we are asking every candidate for governor to take, and where each one leads.",
    "",
  ];
  for (const group of SCORECARD) {
    const meta = PILLAR_META[group.pillarClass];
    lines.push(`${group.label.toUpperCase()}: ${meta.tagline}`);
    for (const item of group.items) {
      lines.push(`  - ${item.text}`);
      lines.push(`    ${item.detail}`);
    }
    lines.push("");
  }
  lines.push(
    `See the full scorecard and where the candidates stand: ${origin}/framework/`,
    `Join the movement: ${origin}/join/`,
    "",
    "Colorado can lead the AI era and make it serve everyone who lives here.",
    "",
    "Paul Foley",
    "Founder, Colorado AI",
    CAMPAIGN_REPLY_TO,
    "",
    "---",
    "You are receiving this because you opted in to updates from Colorado AI.",
    POSTAL_ADDRESS,
    `Unsubscribe in one click: ${ctx.unsubUrl}`,
  );
  return lines.join("\n");
}

// ---- HTML version ----------------------------------------------------------

const FONT_BODY =
  "'Work Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
const FONT_HEAD = "'IBM Plex Serif',Georgia,'Times New Roman',serif";

function pledgeGroupHtml(label: string, pillarClass: string): string {
  const group = SCORECARD.find((g) => g.label === label && g.pillarClass === pillarClass);
  if (!group) return "";
  const meta = PILLAR_META[pillarClass];
  const items = group.items
    .map(
      (item) => `
            <tr><td style="padding:0 0 14px 0;">
              <div style="font-family:${FONT_BODY};font-weight:600;color:#15191F;font-size:15px;line-height:1.45;">${item.text}</div>
              <div style="font-family:${FONT_BODY};color:#5A6068;font-size:13px;line-height:1.5;margin-top:4px;">${item.detail}</div>
            </td></tr>`,
    )
    .join("");
  return `
          <tr><td style="padding:20px 0 8px 0;">
            <div style="border-left:4px solid ${meta.accent};padding-left:12px;">
              <div style="font-family:${FONT_HEAD};font-size:19px;font-weight:600;color:${meta.heading};">${group.label}</div>
              <div style="font-family:${FONT_BODY};color:#5A6068;font-size:13px;margin-top:3px;">${meta.tagline}</div>
            </div>
          </td></tr>
          <tr><td style="padding-left:16px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${items}</table>
          </td></tr>`;
}

export function buildScorecardHtml(ctx: ScorecardContext): string {
  const origin = ctx.origin ?? SITE_ORIGIN;
  const hello = escapeHtml(greetingName(ctx.firstName));
  const groups = SCORECARD.map((g) => pledgeGroupHtml(g.label, g.pillarClass)).join("");
  const button = (href: string, label: string, bg: string) =>
    `<a href="${href}" style="display:inline-block;background:${bg};color:#FFFFFF;font-family:${FONT_BODY};font-weight:600;font-size:15px;text-decoration:none;padding:12px 22px;border-radius:6px;">${label}</a>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtml(SCORECARD_SUBJECT)}</title>
</head>
<body style="margin:0;padding:0;background:#F7F3EB;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#F7F3EB;font-size:1px;line-height:1px;">${PREHEADER}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F7F3EB;">
  <tr><td align="center" style="padding:24px 12px;">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:100%;background:#FFFFFF;border-radius:10px;overflow:hidden;">
      <tr><td style="background:#20543C;padding:22px 28px;">
        <div style="font-family:${FONT_HEAD};color:#FFFFFF;font-size:22px;font-weight:600;letter-spacing:-0.2px;">Colorado AI</div>
        <div style="font-family:${FONT_BODY};color:#7FD8CC;font-size:12px;font-weight:600;letter-spacing:0.4px;margin-top:4px;">AI to serve all Coloradans.</div>
      </td></tr>
      <tr><td style="padding:28px 28px 8px 28px;">
        <p style="font-family:${FONT_BODY};color:#15191F;font-size:16px;line-height:1.55;margin:0 0 14px 0;">Hi ${hello},</p>
        <p style="font-family:${FONT_BODY};color:#15191F;font-size:16px;line-height:1.6;margin:0 0 14px 0;">The AI era can make life better for every Coloradan: prosperity that actually reaches people, more time and less grind, and the freedom to pursue purpose, family, and community. That future is not automatic. It depends on what Colorado's next governor chooses to build.</p>
        <p style="font-family:${FONT_BODY};color:#15191F;font-size:16px;line-height:1.6;margin:0;">Coloradans vote in the primary on Tuesday, June 30. Before you do, here are the ten pledges we are asking every candidate for governor to take, and where each one leads.</p>
      </td></tr>
      <tr><td style="padding:4px 28px 8px 28px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${groups}</table>
      </td></tr>
      <tr><td align="center" style="padding:20px 28px 30px 28px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
          <td style="padding:6px;">${button(`${origin}/framework/`, "See the full scorecard", "#20543C")}</td>
          <td style="padding:6px;">${button(`${origin}/join/`, "Join the movement", "#8B5E14")}</td>
        </tr></table>
      </td></tr>
      <tr><td style="padding:0 28px 28px 28px;">
        <p style="font-family:${FONT_BODY};color:#15191F;font-size:16px;line-height:1.6;margin:0 0 16px 0;">Colorado can lead the AI era and make it serve everyone who lives here.</p>
        <p style="font-family:${FONT_BODY};color:#15191F;font-size:15px;line-height:1.5;margin:0;">Paul Foley<br><span style="color:#5A6068;">Founder, Colorado AI</span><br><a href="mailto:${CAMPAIGN_REPLY_TO}" style="color:#0F5E55;">${CAMPAIGN_REPLY_TO}</a></p>
      </td></tr>
      <tr><td style="background:#F7F3EB;padding:18px 28px;border-top:1px solid #D5D0C5;">
        <p style="font-family:${FONT_BODY};color:#5A6068;font-size:12px;line-height:1.6;margin:0 0 8px 0;">You are receiving this because you opted in to updates from Colorado AI.</p>
        <p style="font-family:${FONT_BODY};color:#5A6068;font-size:12px;line-height:1.6;margin:0 0 8px 0;">${POSTAL_ADDRESS}</p>
        <p style="font-family:${FONT_BODY};color:#5A6068;font-size:12px;line-height:1.6;margin:0;"><a href="${ctx.unsubUrl}" style="color:#0F5E55;font-weight:600;">Unsubscribe in one click</a></p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
}
