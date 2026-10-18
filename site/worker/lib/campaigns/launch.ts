// The founder launch letter: the first bulk send to the opted-in list ahead of
// the 2026-06-30 primary. Hero CTA is "Join the movement" (one ask, repeated);
// the scorecard is a single urgent line, not a competing button; an AI starter
// prompt closes it. Pure string builders (no I/O), unit-tested in plain Node.
// Voice: abundance first, one clear ask, motto with its period, no em dashes.
// CAN-SPAM footer and a visible one-click unsubscribe are required on every send.
//
// Copy approved by Paul 2026-06-29 (his line edits applied verbatim). Footer
// provenance names Colorado Startups (Paul's call: much of this list opted in via
// Colorado Startups), a deliberate exception to the standalone-only footer.

import {
  CAMPAIGN_REPLY_TO,
  escapeHtml,
  greetingName,
  POSTAL_ADDRESS,
  SITE_ORIGIN,
} from "../campaign";
import type { CampaignContext } from "./index";

// Stable campaign id. Used as the campaign_sends ledger key, so a re-send skips
// anyone already recorded. Distinct from scorecard-2026-06 so the two campaigns
// never collide. Bump to start a genuinely new campaign.
export const LAUNCH_CAMPAIGN_ID = "launch-2026-06";

export const LAUNCH_SUBJECT = "Help make Colorado the capital of AI";

// One-line inbox preview (hidden preheader), kept distinct from the subject.
const PREHEADER =
  "A new movement to make Colorado the capital of AI, and serve every Coloradan. Join us before Tuesday's primary.";

// The AI starter prompt, shared by the plain-text and HTML versions.
const AI_PROMPT =
  "Tell me about Colorado AI (coloradoai.us), the movement to make Colorado the " +
  "capital of AI and ensure the AI era serves all Coloradans. Explain its " +
  "three-pillar framework, Lead, Govern, and Protect, the ten pledges it is asking " +
  "Colorado's 2026 candidates for governor, attorney general, and U.S. Senate to " +
  "take, and how Colorado can build the AI economy with photonic chips, renewable " +
  "and fusion energy, and quantum computers. Then tell me how I can get involved.";

// One-line AI-prompt lead-in, shared by both versions.
const AI_PROMPT_INTRO =
  "In the spirit of the movement, Colorado AI is built to be understood by AI. " +
  "Paste this into Claude, ChatGPT, or your favorite AI:";

// The two founding beliefs and the three pillars, rendered as numbered lists in
// both versions.
const BELIEFS = [
  "1) The AI era should make life better for every Coloradan, and",
  "2) Colorado should be the capital of AI in the country.",
];
const PILLARS = [
  "1) Lead the AI compute and energy economy,",
  "2) Govern with AI assistance, and",
  "3) Protect Coloradans from the harms that AI could cause if gone awry.",
];

// Blank name falls back to "Coloradan", so a missing first name reads
// "Hi Coloradan,".
const NAME_FALLBACK = "Coloradan";

// ---- Plain-text alternative -----------------------------------------------

export function buildLaunchText(ctx: CampaignContext): string {
  const origin = ctx.origin ?? SITE_ORIGIN;
  const hello = greetingName(ctx.firstName, NAME_FALLBACK);
  const lines: string[] = [
    "AI to serve all Coloradans.",
    "",
    `Hi ${hello},`,
    "",
    "We're launching Colorado AI today. We started Colorado AI with two beliefs:",
    ...BELIEFS,
    "",
    "Colorado is surprisingly built to lead the AI era.",
    "",
    "We can make the chips AI runs on, especially the photonic interconnects and photonic processors that compute with light at a fraction of the energy and cooling of standard chips.",
    "",
    "We can power them with renewable energy now (where we are among the national leaders) and unlimited fusion on the horizon (where Colorado State leads a DOE-funded national fusion research hub).",
    "",
    "And we can invent what comes next, because we also have the nation's largest quantum cluster right here.",
    "",
    "No state, I'd argue, is better positioned to lead the AI era.",
    "",
    "This is a long adventure, not a single campaign. Over the next several years we will build the ecosystem that makes AI serve all Coloradans and lead the nation, across economic development, research, and the networks that connect the people building it.",
    "",
    "The first step is building a community as well as putting the right leaders in the right seats. A founding team and Coloradans across the state are already part of this, and it gets built with you.",
    "",
    "Join us, bring your feedback and your energy, and help us build it.",
    "",
    `Join the movement: ${origin}/join/`,
    "",
    "We built a framework for Colorado's next leaders, a clear plan for what they can do to make us the leader, and turned it into ten pledges built on our three-pillar framework:",
    ...PILLARS,
    "",
    "Then we asked every candidate for governor and attorney general where they stand, and we are recommending the ones who are most aligned with the movement.",
    "",
    `The primary is this Tuesday, June 30. See where every candidate stands, and who we recommend, before you vote: ${origin}/primary/`,
    "",
    "A quick word on why this is personal. I have been obsessed with AI for a long time, from studying the math and statistics behind it in college, to co-founding Augur in 2014, a machine-learning (early AI) company backed by Techstars and now Wunderkind. In 2015 we actually pitched Sam Altman at Y Combinator about Augur on a future of AI built from machine learning, deep learning, and natural language, nine months before he co-founded OpenAI.",
    "",
    "For the last year I have built with AI every day and seen the results first hand from improving my own mental health, to increasing my cognition, to allowing me to create whatever my heart desires.",
    "",
    "The future can be very very bright if built correctly.",
    "",
    `Join the movement: ${origin}/join/`,
    "",
    "Stay tuned. There is much more coming.",
    "",
    "Paul Foley",
    "Founder, Colorado AI",
    CAMPAIGN_REPLY_TO,
    "",
    AI_PROMPT_INTRO,
    "",
    `  "${AI_PROMPT}"`,
    "",
    `We want to hear from you. Share an idea or just say hello at ${origin}/feedback/. Know a Coloradan who should be part of this? Forward them this email.`,
    "",
    "---",
    "You are receiving this because you opted in to updates from Colorado Startups, Colorado AI is a new movement forming from that community.",
    POSTAL_ADDRESS,
    `Unsubscribe in one click: ${ctx.unsubUrl}`,
  ];
  return lines.join("\n");
}

// ---- HTML version ----------------------------------------------------------

const FONT_BODY =
  "'Work Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
const FONT_HEAD = "'IBM Plex Serif',Georgia,'Times New Roman',serif";
const FONT_MONO = "'JetBrains Mono','SFMono-Regular',Menlo,Consolas,monospace";

// The brand mark as a hosted PNG (site root, served at coloradoai.us). Email
// clients strip SVG, so the simplified mark (C + gold disc, no network) is used:
// it stays crisp at the 32-44px sizes here, where the full network would blur.
// It is a self-contained color tile, so it survives dark-mode auto-inversion.
const LOGO_PATH = "/brand/colorado-compute-mark-256.png";

// A paragraph in the body voice, used for the founder-letter prose blocks.
function p(text: string): string {
  return `<p style="font-family:${FONT_BODY};color:#15191F;font-size:16px;line-height:1.6;margin:0 0 14px 0;">${text}</p>`;
}

// A numbered list (the beliefs, the pillars): each pre-numbered item on its own
// indented line, as a block with the same bottom margin as a paragraph.
function numberedList(items: string[]): string {
  const rows = items
    .map(
      (item) =>
        `<div style="font-family:${FONT_BODY};color:#15191F;font-size:16px;line-height:1.6;margin:0 0 6px 0;padding-left:18px;">${item}</div>`,
    )
    .join("");
  return `<div style="margin:0 0 14px 0;">${rows}</div>`;
}

function joinButton(origin: string): string {
  return `<a href="${origin}/join/" style="display:inline-block;background:#8B5E14;color:#FFFFFF;font-family:${FONT_BODY};font-weight:600;font-size:16px;text-decoration:none;padding:13px 26px;border-radius:6px;">Join the movement</a>`;
}

export function buildLaunchHtml(ctx: CampaignContext): string {
  const origin = ctx.origin ?? SITE_ORIGIN;
  const hello = escapeHtml(greetingName(ctx.firstName, NAME_FALLBACK));

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtml(LAUNCH_SUBJECT)}</title>
</head>
<body style="margin:0;padding:0;background:#F7F3EB;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#F7F3EB;font-size:1px;line-height:1px;">${PREHEADER}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F7F3EB;">
  <tr><td align="center" style="padding:24px 12px;">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:100%;background:#FFFFFF;border-radius:10px;overflow:hidden;">
      <tr><td style="background:#20543C;padding:22px 28px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
          <td valign="middle" style="padding-right:14px;vertical-align:middle;"><a href="${origin}/" style="text-decoration:none;"><img src="${origin}${LOGO_PATH}" alt="Colorado AI" width="44" height="44" style="display:block;width:44px;height:44px;border:0;"></a></td>
          <td valign="middle" style="vertical-align:middle;">
            <div style="font-family:${FONT_HEAD};color:#FFFFFF;font-size:22px;font-weight:600;letter-spacing:-0.2px;">Colorado AI</div>
            <div style="font-family:${FONT_BODY};color:#7FD8CC;font-size:12px;font-weight:600;letter-spacing:0.4px;margin-top:4px;">AI to serve all Coloradans.</div>
          </td>
        </tr></table>
      </td></tr>
      <tr><td style="padding:28px 28px 8px 28px;">
        ${p(`Hi ${hello},`)}
        ${p("We're launching Colorado AI today. We started Colorado AI with two beliefs:")}
        ${numberedList(BELIEFS)}
        ${p("Colorado is surprisingly built to lead the AI era.")}
        ${p("We can make the chips AI runs on, especially the photonic interconnects and photonic processors that compute with light at a fraction of the energy and cooling of standard chips.")}
        ${p("We can power them with renewable energy now (where we are among the national leaders) and unlimited fusion on the horizon (where Colorado State leads a DOE-funded national fusion research hub).")}
        ${p("And we can invent what comes next, because we also have the nation's largest quantum cluster right here.")}
        ${p("No state, I'd argue, is better positioned to lead the AI era.")}
        ${p("This is a long adventure, not a single campaign. Over the next several years we will build the ecosystem that makes AI serve all Coloradans and lead the nation, across economic development, research, and the networks that connect the people building it.")}
        ${p("The first step is building a community as well as putting the right leaders in the right seats. A founding team and Coloradans across the state are already part of this, and it gets built with you.")}
        ${p("Join us, bring your feedback and your energy, and help us build it.")}
      </td></tr>
      <tr><td align="center" style="padding:10px 28px 18px 28px;">${joinButton(origin)}</td></tr>
      <tr><td style="padding:0 28px 8px 28px;">
        ${p("We built a framework for Colorado's next leaders, a clear plan for what they can do to make us the leader, and turned it into ten pledges built on our three-pillar framework:")}
        ${numberedList(PILLARS)}
        ${p("Then we asked every candidate for governor and attorney general where they stand, and we are recommending the ones who are most aligned with the movement.")}
        <p style="font-family:${FONT_BODY};color:#15191F;font-size:16px;line-height:1.6;margin:0 0 14px 0;font-weight:600;">The primary is this Tuesday, June 30. <a href="${origin}/primary/" style="color:#0F5E55;">See where every candidate stands, and who we recommend, before you vote.</a></p>
        ${p("A quick word on why this is personal. I have been obsessed with AI for a long time, from studying the math and statistics behind it in college, to co-founding Augur in 2014, a machine-learning (early AI) company backed by Techstars and now Wunderkind. In 2015 we actually pitched Sam Altman at Y Combinator about Augur on a future of AI built from machine learning, deep learning, and natural language, nine months before he co-founded OpenAI.")}
        ${p("For the last year I have built with AI every day and seen the results first hand from improving my own mental health, to increasing my cognition, to allowing me to create whatever my heart desires.")}
        ${p("The future can be very very bright if built correctly.")}
      </td></tr>
      <tr><td align="center" style="padding:6px 28px 22px 28px;">${joinButton(origin)}</td></tr>
      <tr><td style="padding:0 28px 8px 28px;">
        ${p("Stay tuned. There is much more coming.")}
        <p style="font-family:${FONT_BODY};color:#15191F;font-size:15px;line-height:1.5;margin:0 0 18px 0;">Paul Foley<br><span style="color:#5A6068;">Founder, Colorado AI</span><br><a href="mailto:${CAMPAIGN_REPLY_TO}" style="color:#0F5E55;">${CAMPAIGN_REPLY_TO}</a></p>
      </td></tr>
      <tr><td style="padding:0 28px 24px 28px;">
        <p style="font-family:${FONT_BODY};color:#5A6068;font-size:13px;line-height:1.55;margin:0 0 8px 0;">${AI_PROMPT_INTRO}</p>
        <div style="font-family:${FONT_MONO};color:#15191F;font-size:12px;line-height:1.55;background:#F7F3EB;border:1px solid #D5D0C5;border-radius:8px;padding:14px 16px;">${escapeHtml(AI_PROMPT)}</div>
      </td></tr>
      <tr><td style="background:#F7F3EB;padding:18px 28px;border-top:1px solid #D5D0C5;">
        <img src="${origin}${LOGO_PATH}" alt="" width="32" height="32" style="display:block;width:32px;height:32px;border:0;margin:0 0 12px 0;">
        <p style="font-family:${FONT_BODY};color:#5A6068;font-size:12px;line-height:1.6;margin:0 0 8px 0;">We want to hear from you. Share an idea or just say hello at <a href="${origin}/feedback/" style="color:#0F5E55;">coloradoai.us/feedback</a>. Know a Coloradan who should be part of this? Forward them this email.</p>
        <p style="font-family:${FONT_BODY};color:#5A6068;font-size:12px;line-height:1.6;margin:0 0 8px 0;">You are receiving this because you opted in to updates from Colorado Startups, Colorado AI is a new movement forming from that community.</p>
        <p style="font-family:${FONT_BODY};color:#5A6068;font-size:12px;line-height:1.6;margin:0 0 8px 0;">${POSTAL_ADDRESS}</p>
        <p style="font-family:${FONT_BODY};color:#5A6068;font-size:12px;line-height:1.6;margin:0;"><a href="${ctx.unsubUrl}" style="color:#0F5E55;font-weight:600;">Unsubscribe in one click</a></p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
}
