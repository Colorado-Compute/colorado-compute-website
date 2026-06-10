// Shared site constants. One place to change, every page follows.

export const SITE_NAME = "Colorado AI";

// The locked motto (CLAUDE.md Brand decision, 2026-06-08). Terminal period
// in all standalone use.
export const MOTTO = "AI to serve all Coloradans.";

// The candidate-pack spine line, reused as the site hero per Paul (2026-06-10).
export const SPINE = "AI should make life better for every Coloradan.";

export const EMAIL_PAUL = "paul@coloradostartups.org";
export const EMAIL_DANNY = "danny@letsvibe.org";

export const PRIMARY_DATE = "June 30, 2026";

// Gate for the candidate tracker route (Task #80). Stays false until Paul
// records the election-law compliance read; flipping this adds the nav link.
export const TRACKER_LIVE = false;

export const NAV = [
  { href: "/", label: "Home" },
  { href: "/framework/", label: "Framework" },
  { href: "/protect/", label: "Protect" },
  { href: "/govern/", label: "Govern" },
  { href: "/lead/", label: "Lead" },
  { href: "/coalition/", label: "Coalition" },
  { href: "/about/", label: "About" },
  { href: "/press/", label: "Press" },
  { href: "/contact/", label: "Contact" },
] as const;
