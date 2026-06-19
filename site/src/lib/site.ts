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

// Footer link groups (research 2026-06-19). The header owns primary
// orientation (NAV) and the Join CTA; the footer carries the secondary/utility
// set plus a compact "Explore" subset (Framework + the three pillars) for
// bottom-of-page orientation. News/Downloads are real noindex "coming soon"
// routes; the TRACKER_LIVE-gated tracker link is appended in SiteFooter.astro.
// Order here is render order, left to right across the columns.
export type FooterLink = {
  href: string;
  label: string;
  /** Opens in a new tab with the safe-link rel + a screen-reader affordance. */
  external?: boolean;
  /** Appends a visible, in-link "(coming soon)" status tag. */
  soon?: boolean;
  /** Optional leading Icon name (Icon.astro), e.g. "network". */
  icon?: string;
};

export type FooterGroup = { eyebrow: string; links: FooterLink[] };

export const FOOTER_GROUPS: FooterGroup[] = [
  {
    eyebrow: "Explore",
    links: [
      { href: "/framework/", label: "Framework" },
      { href: "/lead/", label: "Lead" },
      { href: "/govern/", label: "Govern" },
      { href: "/protect/", label: "Protect" },
    ],
  },
  {
    eyebrow: "Get involved",
    links: [
      { href: "/join/", label: "Join the movement" },
      { href: "/invite/", label: "Invite a friend" },
      { href: "/feedback/", label: "Feedback" },
    ],
  },
  {
    eyebrow: "Connect",
    links: [
      { href: "/contact/", label: "Contact" },
      { href: "/press/", label: "Press" },
      { href: GROUP_LINKEDIN, label: "LinkedIn group", external: true, icon: "network" },
      { href: GROUP_WHATSAPP, label: "WhatsApp group", external: true, icon: "message-circle" },
    ],
  },
  {
    eyebrow: "More",
    links: [
      { href: "/news/", label: "News", soon: true },
      { href: "/downloads/", label: "Downloads", soon: true },
    ],
  },
];

// Footer prose that is not a link. The federal-reassurance sentence is a dated,
// load-bearing policy claim; the data note is the global form-data reassurance
// (Paul, 2026-06-19). Both stay single strings, not part of FOOTER_GROUPS.
export const FOOTER_FEDERAL_LINE =
  "This framework works with the national AI framework released March 20, 2026, and keeps child safety, fraud, and consumer protection in the state's hands.";
export const FOOTER_DATA_NOTE =
  "We use your information only to organize the movement, and we never sell it.";
