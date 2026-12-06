// Shared site constants. One place to change, every page follows.

export const SITE_NAME = "Colorado Compute";

// The legal entity. Colorado Compute is its trade name; legal notices,
// disclaimers and "paid for by" lines keep this name exactly (rename spec §2).
export const LEGAL_NAME = "Colorado AI Action";

// The footer legal line (rename spec §2).
export const LEGAL_LINE =
  "Colorado Compute is the trade name of Colorado AI Action, a 501(c)(4) social welfare organization.";

// The locked motto (Colorado Compute rename, 2026-10-17; was "AI to serve all
// Coloradans."). Terminal period in all standalone use.
export const MOTTO = "Build the next computers here, for every Coloradan.";

// The candidate-pack hero line, shown in the footer brand rail (adopted
// 2026-06-10; reworded for the rename 2026-10-17).
export const SPINE = "The next computers can make life better for every Coloradan.";

export const EMAIL_PAUL = "paul@coloradocompute.org";

// Live community spaces. Invite links can rotate, so they live here once and
// every surface (footer, join, thank-you, home) follows from this one place.
export const GROUP_LINKEDIN = "https://www.linkedin.com/groups/31020007/";
export const GROUP_WHATSAPP = "https://chat.whatsapp.com/HSeIq4sjA5oK47l35JSRpZ?mode=gi_t";

// The WhatsApp group is built but not launched yet (Paul, 2026-06-21). While
// this is false, the WhatsApp card and footer link are withheld everywhere and
// LinkedIn is the only community group shown. Flip to true to restore WhatsApp
// across the site in one move. Mirrors PRIMARY_LIVE below; GROUP_WHATSAPP stays
// defined above so re-enabling is just this flip (plus the two skill files).
export const WHATSAPP_LIVE = false;

export const PRIMARY_DATE = "June 30, 2026";

// Gate for the candidate scorecard at /primary/ (Task #80). Turned on 2026-06-28 for the
// pre-primary scorecard publish (Paul: publish today, election-law read in
// parallel). Flipping this adds the footer "Candidate tracker" link
// (SiteFooter.astro). Set back to false to withhold the page sitewide.
export const PRIMARY_LIVE = true;

// The primary-window nav promotion (PRIMARY_IN_NAV) expired 2026-07-02 and was
// retired 2026-09-20 when the site transitioned to the general election; the
// same pattern now runs on GENERAL_IN_NAV below.

// ---------------------------------------------------------------------------
// General election (Website #18, 2026-09-20). The site transitioned from the
// June 30 primary to the November 3, 2026 general election; /primary/ stays
// live as the frozen record and /election/ carries the live scorecard.
export const GENERAL_ELECTION_DATE = "November 3, 2026";

// Gate for the general-election scorecard at /election/. When true the page is
// indexed, the footer "Candidate scorecard" link and the home banner point to
// it, and the assistant may route candidate questions there. Set to false to
// withhold the page sitewide (the footer then falls back to /primary/).
export const GENERAL_LIVE = true;

// Promotes /election/ to the TOP NAV as the highlighted "Candidates" link in
// SiteHeader through Election Day. Auto-expires: the highlight shows through
// the cutoff, then the FIRST DEPLOY AFTER the cutoff drops it. This is a
// build-time check (re-evaluates on each build, like the footer's © year), so
// it does NOT vanish on its own without a rebuild; trigger a deploy after
// Election Day to guarantee it comes down. Gated on GENERAL_LIVE so an
// unpublished page can never leave an orphaned nav link. Mountain Standard
// Time applies after daylight saving ends on November 1, 2026.
const GENERAL_NAV_UNTIL = new Date("2026-11-04T00:00:00-07:00"); // through Nov 3, Mountain Time
export const GENERAL_IN_NAV = GENERAL_LIVE && new Date() < GENERAL_NAV_UNTIL;

// Gates whether the assistant widget (Ask Colorado Compute)
// renders on the home page. Default true (Paul, 2026-06-22): merging this branch
// made the assistant live on
// the home page (do the compliance read first). Flip CHAT_LIVE_DEFAULT to false
// (one line) and redeploy to pull the widget while keeping the code, e.g. if it
// ever needs to be taken down; the home hero falls back to single-column and the
// /api/chat endpoint stays live regardless. Override per build without touching
// the default: `PUBLIC_CHAT_LIVE=false npm run build`.
const CHAT_LIVE_DEFAULT = true; // <- flip to false to hide the assistant on the home page
export const CHAT_LIVE =
  import.meta.env.PUBLIC_CHAT_LIVE != null && import.meta.env.PUBLIC_CHAT_LIVE !== ""
    ? import.meta.env.PUBLIC_CHAT_LIVE === "true"
    : CHAT_LIVE_DEFAULT;

// Top-bar content links. Trimmed to a movement-lean set (research 2026-06-18):
// the logo is the home link, the join action is the CTA below, and the
// secondary/utility links (Invite, Feedback, Press, Contact) live in the
// footer. The three pillars carry a `pillar` tag so the header can mark them
// as one group under Framework using the LOCKED pillar colors (global.css).
export const NAV: {
  href: string;
  label: string;
  pillar?: "lead" | "govern" | "protect";
  /** Time-boxed accent (the election-window "Candidates" link). See GENERAL_IN_NAV. */
  highlight?: boolean;
}[] = [
  { href: "/opportunity/", label: "Opportunity" },
  { href: "/compute/", label: "Compute" },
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
// routes; the GENERAL_LIVE / PRIMARY_LIVE-gated scorecard link is appended in
// SiteFooter.astro.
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
      { href: "/compute/", label: "Compute" },
      { href: "/alliance/", label: "Open Weight Alliance" },
      { href: "/policies/", label: "Policies" },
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
      { href: "/partners/", label: "Partners" },
      { href: GROUP_LINKEDIN, label: "LinkedIn group", external: true, icon: "network" },
      // WhatsApp is gated until launch (WHATSAPP_LIVE). The entry stays in code,
      // withheld from the footer, so restoring it is just flipping the flag.
      ...(WHATSAPP_LIVE
        ? [
            {
              href: GROUP_WHATSAPP,
              label: "WhatsApp group",
              external: true,
              icon: "message-circle",
            } as FooterLink,
          ]
        : []),
    ],
  },
  {
    eyebrow: "More",
    links: [
      { href: "/news/", label: "News", soon: true },
      { href: "/downloads/", label: "Downloads", soon: true },
      // Paul's One Tax proposal (2026-10-05). A secondary page, not a primary
      // journey, so footer only, per 01_doctrine/website_ia_guide.md in
      // colorado-compute-movement.
      { href: "/one-tax/", label: "One tax on land" },
      // The AI Power Scorecard (2026-12-05). A secondary page fed by the open
      // colorado-compute-ai-scorecard repo, so footer only, per the same guide.
      { href: "/ai-for-all/", label: "AI Power Scorecard" },
    ],
  },
];

// The federal-reassurance sentence is a dated, load-bearing policy claim. It
// renders on the Framework page (under the three-pillar intro), not the footer
// (Paul, 2026-06-22; moved off the footer). FOOTER_DATA_NOTE is the global
// form-data reassurance still shown in the footer meta bar (Paul, 2026-06-19).
// Both stay single strings, not part of FOOTER_GROUPS.
export const FRAMEWORK_FEDERAL_LINE =
  "This framework works with the national AI framework released March 20, 2026, and keeps child safety, fraud, and consumer protection in the state's hands.";
export const FOOTER_DATA_NOTE =
  "We use your information only to organize the movement, and we never sell it.";

// Organizations credited on /partners/, in two tiers. PARTNERS are named
// partners with a defined role (AI Colorado = AI Education Partner, Colorado
// Startups = Startup Ecosystem Partner). COLLABORATORS are organizations across
// Colorado's innovation ecosystem we work alongside and point our community to.
// Every entry uses FULL names. That rule began with a name collision (our old
// name was a near-mirror of "AI Colorado"); the 2026-10-17 rename to Colorado
// Compute ended it, but full names stay the rule, since "Rocky Mountain AI" and
// other look-alike names remain; named partners carry a standing
// separation clarifier, and the page carries one shared non-endorsement note.
// Listing a collaborator is not a claim of a formal partnership or a mutual
// endorsement. Logo is optional; the page falls back to the visible name when
// public/partners/<file> is absent.
export type Partner = {
  /** Full name, always; never abbreviated (keeps look-alike partner names distinct). */
  name: string;
  /** Relationship label shown as the card tag. */
  role: string;
  /** Their site; rendered as a safe external link. */
  url: string;
  /** Web path under /public, e.g. "/partners/ai-colorado.svg". Omit for the name-only fallback. */
  logo?: string;
  /** Set when the logo is a compact badge/icon (sized by height) rather than a wide wordmark. */
  logoCompact?: boolean;
  /** What they do, 50-80 words. */
  blurb: string;
  /** The standing "separate organization" line, shown beneath the blurb. */
  clarifier: string;
  /** Card call to action. */
  cta: string;
};

export const PARTNERS: Partner[] = [
  {
    name: "AI Colorado",
    role: "AI Education Partner",
    url: "https://www.aicolorado.org/",
    logo: "/partners/ai-colorado.svg",
    blurb:
      "AI Colorado helps Coloradans learn to use AI by doing, not by sitting through lectures. Its growing library of hands-on lessons runs from first conversations with AI to applied and practitioner-level skills, so anyone can build real fluency and reskill for the AI era.",
    clarifier:
      "AI Colorado is a separate, independent organization, led by Colorado Compute founding member Robert Reich.",
    cta: "Visit AI Colorado to start learning",
  },
  {
    name: "Colorado Startups",
    role: "Startup Ecosystem Partner",
    url: "https://www.coloradostartups.org/",
    logo: "/partners/colorado-startups.png",
    logoCompact: true,
    blurb:
      "Colorado Startups is a starting and scaling place for the people building the next generation of companies here. It connects founders through active LinkedIn, Slack, and Facebook communities, curates resources like its ecosystem canvas and leaderboard, and runs events that turn one of the world's largest startup ecosystems into real introductions, mentors, and momentum.",
    clarifier:
      "Colorado Startups is a separate organization, led by Founder and President Paul Foley, who also founded Colorado Compute.",
    cta: "Visit Colorado Startups to plug in",
  },
];

// Lighter tier: organizations across Colorado's innovation ecosystem we work
// alongside and point our community to. No per-card clarifier or CTA; the page
// carries one shared non-endorsement note and a "Visit" link per card.
export type Collaborator = {
  /** Full name, always (the full-name rule applies here too). */
  name: string;
  /** What the organization IS, e.g. "Builder community", "Quantum tech hub". */
  role: string;
  /** Their site; rendered as a safe external link. */
  url: string;
  /** Web path under /public; omit for the name-only fallback. */
  logo?: string;
  /** A factual one-liner of what they do, ~20-35 words. */
  blurb: string;
};

export const COLLABORATORS: Collaborator[] = [
  {
    name: "Rocky Mountain AI",
    role: "AI community nonprofit",
    url: "https://www.rockymountainai.org/",
    logo: "/partners/rocky-mountain-ai.svg",
    blurb:
      "A volunteer-run 501(c)(3) behind the Rocky Mountain AI Interest Group, growing AI education, ethics, and collaboration through meetups and subgroups across Colorado and the Mountain West.",
  },
  {
    name: "Elevate Quantum",
    role: "Quantum tech hub",
    url: "https://www.elevatequantum.org/",
    logo: "/partners/elevate-quantum.png",
    blurb:
      "A federally designated Tech Hub and consortium of 120 organizations working to make Colorado and the Mountain West the world's center for quantum technology, from research to commercialization.",
  },
  {
    name: "CO-LABS",
    role: "Research labs consortium",
    url: "https://www.co-labs.org/",
    logo: "/partners/co-labs.png",
    blurb:
      "A 501(c)(3) consortium connecting Colorado's federal research laboratories with universities, industry, and civic leaders, championing the taxpayer-funded science that makes the state a global research hub.",
  },
  {
    name: "Endeavor Colorado",
    role: "Scale-up entrepreneur network",
    url: "https://www.endeavorcolorado.org/",
    logo: "/partners/endeavor-colorado.svg",
    blurb:
      "The Colorado affiliate of the global Endeavor network, supporting high-impact founders with mentorship, capital, and worldwide connections as they scale companies across energy, space, health, and technology.",
  },
  {
    name: "Engage Colorado",
    role: "Innovation community & media",
    url: "https://engagecolorado.org/",
    logo: "/partners/engage-colorado.svg",
    blurb:
      "A platform documenting Colorado's journey to become a top innovation ecosystem, through the Bear Roars newsletter and podcast and community events that bring Coloradans together across geography and generation.",
  },
  {
    name: "Ensuring Colorado's Innovation Future",
    role: "Innovation-economy coalition",
    url: "https://ensuringcolorado.com/",
    logo: "/partners/ensuring-colorado.svg",
    blurb:
      "A bipartisan coalition of more than 230 Colorado business and civic leaders advocating a long-term, cross-sector strategy to keep the state competitive in technology and innovation, from quantum and aerospace to software and energy.",
  },
  {
    name: "Let's Vibe AI",
    role: "Builder community",
    url: "https://letsvibe.org/",
    logo: "/partners/lets-vibe-ai.svg",
    blurb:
      "A community of builders, hackers, and vibe coders meeting across Denver, Boulder, and Colorado Springs to build with AI together, open to everyone from a first prompt to a production app.",
  },
];
