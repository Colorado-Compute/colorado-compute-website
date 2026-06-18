// Shared site constants. One place to change, every page follows.

export const SITE_NAME = "Colorado AI";

// The locked motto (CLAUDE.md Brand decision, 2026-06-08). Terminal period
// in all standalone use.
export const MOTTO = "AI to serve all Coloradans.";

// The candidate-pack spine line, reused as the site hero per Paul (2026-06-10).
export const SPINE = "AI should make life better for every Coloradan.";

export const EMAIL_PAUL = "paul@coloradoai.us";

// Live community spaces. Invite links can rotate, so they live here once and
// every surface (footer, join, thank-you, home) follows from this one place.
export const GROUP_LINKEDIN = "https://www.linkedin.com/groups/31020007/";
export const GROUP_WHATSAPP = "https://chat.whatsapp.com/HSeIq4sjA5oK47l35JSRpZ?mode=gi_t";

export const PRIMARY_DATE = "June 30, 2026";

// Gate for the candidate tracker route (Task #80). Stays false until Paul
// records the election-law compliance read; flipping this adds the nav link.
export const TRACKER_LIVE = false;

// Top-bar content links. Trimmed to a movement-lean set (research 2026-06-18):
// the logo is the home link, the join action is the CTA below, and the
// secondary/utility links (Invite, Feedback, Press, Contact) live in the
// footer. The three pillars carry a `pillar` tag so the header can mark them
// as one group under Framework using the LOCKED pillar colors (global.css).
export const NAV: { href: string; label: string; pillar?: "lead" | "govern" | "protect" }[] = [
  { href: "/opportunity/", label: "Opportunity" },
  { href: "/framework/", label: "Framework" },
  { href: "/lead/", label: "Lead", pillar: "lead" },
  { href: "/govern/", label: "Govern", pillar: "govern" },
  { href: "/protect/", label: "Protect", pillar: "protect" },
  { href: "/council/", label: "Council" },
  { href: "/about/", label: "About" },
];

// The single primary call to action, rendered as a distinct button in the
// header (and the canonical destination every "Join the movement" link points
// to, except the home hero's on-page scroll).
export const JOIN_CTA = { href: "/join/", label: "Join" };
