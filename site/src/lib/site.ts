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

export const NAV = [
  { href: "/", label: "Home" },
  { href: "/opportunity/", label: "Opportunity" },
  { href: "/framework/", label: "Framework" },
  { href: "/lead/", label: "Lead" },
  { href: "/govern/", label: "Govern" },
  { href: "/protect/", label: "Protect" },
  { href: "/council/", label: "Council" },
  { href: "/#join", label: "Join" },
  { href: "/invite/", label: "Invite" },
  { href: "/about/", label: "About" },
  { href: "/feedback/", label: "Feedback" },
  { href: "/press/", label: "Press" },
  { href: "/contact/", label: "Contact" },
] as const;
