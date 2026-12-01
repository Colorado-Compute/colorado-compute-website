// The supporter "Invite" share kit: ready-to-send messages, talking points,
// share links, and downloadable graphics. The page at src/pages/invite/ maps
// these arrays into copy-to-clipboard cards and download buttons.
//
// PLACEHOLDER COPY (2026-06-16). A separate workstream is producing the
// canonical "explaining the movement" language. This file is the single swap
// point: replace the strings in MESSAGES and TALKING_POINTS with the canonical
// wording when it lands, then re-run /colorado-compute-fact-check-sweep (a
// colorado-compute-movement skill). No page or
// component change is needed. GRAPHICS and SHARE_LINKS use locked, stable
// strings (the motto, the join URL, the pillar names) and do not need a swap.
//
// Voice law (01_doctrine/writing_guide.md in colorado-compute-movement): no em
// dashes, complete-sentence
// closers, lead with better-life framing ("a better life for every Coloradan")
// rather than "abundance" (which stays the internal north star), pillars in
// Lead/Govern/Protect order, the motto
// written "Build the next computers here, for every Coloradan." with its
// terminal period, no figures,
// and no embedded contact email (every message routes to the /join/ link and
// the supporter sends it from their own account).

export const JOIN_URL = "https://coloradocompute.org/join/";

export interface InviteMessage {
  /** Stable id, also the copy-button target key. */
  id: string;
  /** Card heading. */
  label: string;
  /** Where the supporter would send this. */
  channel: string;
  /** Icon name (must exist in components/Icon.astro). */
  icon: string;
  /** The full message body, copied verbatim to the clipboard. */
  body: string;
}

export const MESSAGES: InviteMessage[] = [
  {
    id: "email",
    label: "Personal note",
    channel: "Email or direct message",
    icon: "mail",
    body: `Hi [name],

I joined Colorado Compute, a movement to make Colorado the best place in the country to build and benefit from AI. The idea is simple. Colorado can build the AI economy at home, run the state on AI so government actually works, and protect people from the real harms AI can cause. All three at once.

I think you would want in. You can read the plan and add your name here: ${JOIN_URL}

Would love to have you with us.`,
  },
  {
    id: "linkedin",
    label: "LinkedIn post",
    channel: "LinkedIn",
    icon: "share-2",
    body: `Colorado can be the best place in the country to build and benefit from AI. We can start now.

I joined Colorado Compute because it holds together three things that usually get split apart:

Lead. Build the AI economy here at home, the chips, the renewable power, and the quantum that invents what comes next.
Govern. Run the state on AI so licenses, permits, and services actually move.
Protect. Give Coloradans real recourse when an AI product causes harm.

One plan, for an AI era that makes life better for every Coloradan.

If that is the Colorado you want, add your name: ${JOIN_URL}`,
  },
  {
    id: "text",
    label: "Text message",
    channel: "Text",
    icon: "message-square",
    body: `I just joined Colorado Compute, a movement to make Colorado the best place to build and benefit from AI, and to protect people from its harms. Thought you would want in. Add your name here: ${JOIN_URL}`,
  },
  {
    id: "peer",
    label: "Note to a fellow builder",
    channel: "Email or direct message",
    icon: "cpu",
    body: `Hey [name],

You are building in Colorado, so you should know about Colorado Compute. It is a movement to make this state the place where the AI economy gets built end to end, the chips, the data centers, and the renewable power, with rules clear enough to actually build against.

It also takes protecting people seriously, which is what earns the public trust this industry needs to grow.

Founders and operators are signing on here: ${JOIN_URL}

It is worth two minutes of your time.`,
  },
];

export const TALKING_POINTS: string[] = [
  "Colorado Compute is a movement to make Colorado the best place in the country to build and benefit from AI.",
  "It holds three things together: lead the AI economy, govern the state with AI, and protect Coloradans from real AI harms.",
  "The goal is a better life for every Coloradan, an AI era with prosperity that reaches people and more time for what matters.",
  "Builders get clear rules that make Colorado the obvious place to build. Coloradans get a state that acts when an AI product hurts someone.",
  "Adding your name is free, takes a minute, and tells the next governor where Coloradans stand.",
];

export interface ShareLink {
  label: string;
  url: string;
}

export const SHARE_LINKS: ShareLink[] = [
  { label: "Join the movement", url: JOIN_URL },
  { label: "The full framework", url: "https://coloradocompute.org/framework/" },
  { label: "Colorado Compute home", url: "https://coloradocompute.org/" },
];

export interface ShareGraphic {
  label: string;
  description: string;
  /** Path under public/, used for the on-page preview and the download href. */
  src: string;
  /** Suggested filename when the supporter downloads it. */
  download: string;
  width: number;
  height: number;
}

export const GRAPHICS: ShareGraphic[] = [
  {
    label: "Announcement card",
    description: "A square card for a post or a story, with the mark, the motto, and the three pillars.",
    src: "/share/announcement.png",
    download: "colorado-compute-invite.png",
    width: 1200,
    height: 1200,
  },
  {
    label: "Motto card",
    description: "A clean square that leads with the motto. Good for a quick repost.",
    src: "/share/quote.png",
    download: "colorado-compute-motto.png",
    width: 1200,
    height: 1200,
  },
  {
    label: "Link card",
    description: "The wide card that shows when you paste a Colorado Compute link. Save it for posts that want an image.",
    src: "/og/default.png",
    download: "colorado-compute-link-card.png",
    width: 1200,
    height: 630,
  },
  {
    label: "LinkedIn banner",
    description: "A profile banner so your network can see you are part of the movement.",
    src: "/share/linkedin-banner.png",
    download: "colorado-compute-linkedin-banner.png",
    width: 2256,
    height: 382,
  },
];
