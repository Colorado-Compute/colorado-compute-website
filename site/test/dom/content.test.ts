import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { builtPages, DIST_DIR, sitemapPaths, SITE_DIR } from "./pages";
import { SCORECARD } from "../../src/lib/scorecard";
import { GENERAL_IN_NAV, WHATSAPP_LIVE } from "../../src/lib/site";

const pages = builtPages();
// Redirect stubs (e.g. /pledges/) are minimal meta-refresh pages, not BaseLayout
// pages, so they are exempt from the per-page structural/footer/a11y contracts.
const contentPages = pages.filter((p) => !p.isRedirect);
const parse = (html: string) => new DOMParser().parseFromString(html, "text/html");

const commitmentValues = (doc: Document) =>
  Array.from(doc.querySelectorAll('input[name="commitments"]')).map((el) =>
    el.getAttribute("value"),
  );
const groupFor = (pillarClass: string) =>
  SCORECARD.find((g) => g.pillarClass === pillarClass)!;

function isNoindex(doc: Document): boolean {
  return doc.querySelector('meta[name="robots"][content~="noindex"]') !== null;
}

describe("every built page", () => {
  it("emits the expected routes (regression guard for missing/renamed pages)", () => {
    const routes = pages.map((p) => p.route);
    for (const expected of [
      "/",
      "/about/",
      "/ai-for-all/",
      "/alliance/",
      "/build/gpus/",
      "/build/models/",
      "/compute/",
      "/contact/",
      "/council/",
      "/election/",
      "/feedback/",
      "/framework/",
      "/govern/",
      "/invite/",
      "/join/",
      "/lead/",
      "/one-tax/",
      "/opportunity/",
      "/partners/",
      "/policies/",
      "/press/",
      "/primary/",
      "/protect/",
      "/404.html",
    ]) {
      expect(routes).toContain(expected);
    }
  });

  it("renders the assistant widget on the home page (CHAT_LIVE on by default)", () => {
    // CHAT_LIVE defaults on, so the default build renders the assistant on the
    // home page. Guards against the flag silently flipping off (which would
    // pull the widget on the next deploy).
    const home = pages.find((p) => p.route === "/");
    expect(home, "home page should be built").toBeTruthy();
    const doc = parse(home!.html);
    expect(doc.querySelector("[data-chat]")).not.toBeNull();
    expect(home!.html).toContain("Ask Colorado Compute");
  });

  it("says each assistant key point once (de-dup regression guard)", () => {
    // Each point has one owner: persona -> greeting, topics -> the lead, the
    // identity trade-off -> the consent line, saving + IP -> the privacy note.
    // Guards against the doubled phrasing creeping back into the card.
    const home = pages.find((p) => p.route === "/");
    expect(home, "home page should be built").toBeTruthy();
    const doc = parse(home!.html);
    // Greeting carries persona only; topics are not re-listed here.
    expect(home!.html).toContain("Ask me anything");
    expect(home!.html).not.toContain("I was built to help answer questions");
    // Consent line discloses the sign-up plainly (compliance 2.1/2.6).
    expect(home!.html).toContain("add you to movement updates");
    // Privacy note discloses retention (2.5) and a removal path (2.6); the old
    // doubled lines are gone.
    expect(home!.html).toContain("we clear them, and never store your IP");
    // Collapse whitespace: the source line-wraps this phrase, so the rendered
    // HTML carries a newline between "remove" and "yours" (see ChatBox.astro).
    expect(home!.html.replace(/\s+/g, " ")).toContain("to see or remove yours");
    expect(home!.html).not.toContain("Chats are saved to improve our answers");
    expect(home!.html).not.toContain("to keep you posted");
    // The identity-gate prompt ships in the DOM (revealed after the first answer).
    expect(doc.querySelector("[data-gate-msg]")).not.toBeNull();
  });

  it("/pledges/ is a redirect to /framework/ (where the assistant points pledge questions)", () => {
    const p = pages.find((x) => x.route === "/pledges/");
    expect(p, "/pledges/ should be built as a redirect stub").toBeTruthy();
    expect(p!.isRedirect, "/pledges/ should be a meta-refresh redirect").toBe(true);
    expect(p!.html).toContain("url=/framework/");
  });

  it("/gpus/ is a redirect to /build/gpus/ (the short link on the demo slide)", () => {
    const p = pages.find((x) => x.route === "/gpus/");
    expect(p, "/gpus/ should be built as a redirect stub").toBeTruthy();
    expect(p!.isRedirect, "/gpus/ should be a meta-refresh redirect").toBe(true);
    expect(p!.html).toContain("url=/build/gpus/");
  });

  it("/build/gpus/ (the GPU poster, a static file from public/) is built and noindex", () => {
    const p = pages.find((x) => x.route === "/build/gpus/");
    expect(p, "/build/gpus/ should be built").toBeTruthy();
    expect(p!.isRedirect).toBe(false);
    expect(isNoindex(parse(p!.html))).toBe(true);
  });

  it("/partners/ credits Colorado Startups' current leader", () => {
    // Paul Foley returned to lead Colorado Startups as Founder and President
    // (community announcement, Oct 6, 2026). Guards the clarifier against the
    // retired Executive Director line.
    const p = pages.find((x) => x.route === "/partners/");
    expect(p, "/partners/ should be built").toBeTruthy();
    const clarifier = Array.from(parse(p!.html).querySelectorAll(".partner-clarifier"))
      .map((el) => el.textContent?.trim() ?? "")
      .find((t) => t.startsWith("Colorado Startups"));
    expect(clarifier, "Colorado Startups clarifier should render").toBeTruthy();
    expect(clarifier).toContain("led by Founder and President Paul Foley");
    expect(p!.html).not.toContain("Micah Mador");
  });

  it.each(contentPages.map((p) => [p.route, p] as const))(
    "%s has the SEO + structural contract from BaseLayout",
    (_route, page) => {
      const doc = parse(page.html);
      expect(doc.documentElement.getAttribute("lang")).toBe("en");
      expect(doc.querySelector("title")?.textContent?.trim()).toBeTruthy();
      expect(
        doc.querySelector('meta[name="description"]')?.getAttribute("content")?.trim(),
      ).toBeTruthy();
      expect(doc.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBeTruthy();
      for (const prop of ["og:title", "og:description", "og:url", "og:image"]) {
        expect(
          doc.querySelector(`meta[property="${prop}"]`)?.getAttribute("content")?.trim(),
        ).toBeTruthy();
      }
      expect(doc.querySelector("main#main")).not.toBeNull();
    },
  );
});

describe("voice/brand discipline in rendered text", () => {
  // The unambiguous, context-free subset of the check-voice / check-brand hooks,
  // applied to the rendered public text so it also holds cross-platform in CI.
  // Context-dependent checks (NREL, EO numbers, "March 26") stay in the hooks.
  const banned: Array<[string, RegExp]> = [
    ["em dash (no em dashes, ever)", /—/],
    ["banned term 'Big Tech'", /\bBig Tech\b/],
    ["stale figure '$8.9B by 2034'", /\$8\.9B\s+by\s+2034/],
    ["old contact email", /(?:email|me)@paulnfoley\.com/],
    ["internal-only motto", /Love first,\s+love creates,\s+love protects/],
    ["'Stand with us.' fragment", /Stand with us\./],
    // Retired by the Colorado Compute rename (2026-10-17).
    ["retired motto 'AI to serve all Coloradans.'", /AI to serve all Coloradans/],
    ["retired assistant name 'ColorAIdo'", /ColorAIdo/],
  ];

  // Body text plus head-level public copy (title + meta/og descriptions), since
  // those are authored prose where a voice slip would also be public-facing.
  function publicText(doc: Document): string {
    const metaContent = (selector: string) =>
      doc.querySelector(selector)?.getAttribute("content") ?? "";
    return [
      doc.body?.textContent ?? "",
      doc.querySelector("title")?.textContent ?? "",
      metaContent('meta[name="description"]'),
      metaContent('meta[property="og:title"]'),
      metaContent('meta[property="og:description"]'),
    ].join("\n");
  }

  it.each(contentPages.map((p) => [p.route, p] as const))("%s is clean", (_route, page) => {
    const text = publicText(parse(page.html));
    const hits = banned.filter(([, re]) => re.test(text)).map(([label]) => label);
    expect(hits).toEqual([]);
  });
});

describe("form confirmation pages", () => {
  it.each(["/join/thanks/", "/contact/thanks/", "/press/thanks/", "/feedback/thanks/"])(
    "%s is noindex",
    (route) => {
      const page = pages.find((p) => p.route === route);
      expect(page, `${route} should be built`).toBeDefined();
      expect(isNoindex(parse(page!.html))).toBe(true);
    },
  );
});

describe("internal links", () => {
  function resolveTarget(href: string): string | null {
    if (!href.startsWith("/")) return null; // external, mailto, tel, #fragment, relative
    const clean = href.split("#")[0].split("?")[0];
    if (clean === "") return null;
    const last = clean.split("/").pop() ?? "";
    if (last.includes(".")) return clean.replace(/^\//, ""); // direct file (e.g. .pdf, .xml)
    const withSlash = clean.endsWith("/") ? clean : clean + "/";
    return withSlash.replace(/^\//, "") + "index.html";
  }

  it("every internal <a href> resolves to a built file", () => {
    const broken: string[] = [];
    for (const page of pages) {
      const doc = parse(page.html);
      for (const a of doc.querySelectorAll("a[href]")) {
        const href = a.getAttribute("href") ?? "";
        const target = resolveTarget(href);
        if (target && !existsSync(path.join(DIST_DIR, target))) {
          broken.push(`${page.route} -> ${href}`);
        }
      }
    }
    expect(broken).toEqual([]);
  });
});

describe("home page is the lean, pillar-free join entry", () => {
  const home = pages.find((p) => p.route === "/");

  it("is built", () => {
    expect(home, "home page should be built").toBeDefined();
  });

  it("renders the compact join form (name + email, no commitments)", () => {
    const doc = parse(home!.html);
    expect(doc.querySelector('form[action="/api/join"] input[name="name"]')).not.toBeNull();
    expect(doc.querySelector('form[action="/api/join"] input[name="email"]')).not.toBeNull();
    expect(doc.querySelector('form[action="/api/join"] input[name="return_to"]')
      ?.getAttribute("value")).toBe("/");
    expect(doc.querySelectorAll('input[name="commitments"]').length).toBe(0);
  });

  it("has a #join anchor the hero links to", () => {
    const doc = parse(home!.html);
    expect(doc.querySelector("#join")).not.toBeNull();
    expect(doc.querySelector('a.btn[href="#join"]')).not.toBeNull();
  });

  it("does not name the pillars on the home page", () => {
    const doc = parse(home!.html);
    expect(doc.querySelector(".pillar-grid")).toBeNull();
    expect(doc.querySelector(".stack-strip")).toBeNull();
    expect(doc.querySelector(".stat-band")).toBeNull();
  });
});

describe("community group links", () => {
  const LINKEDIN = "https://www.linkedin.com/groups/31020007/";
  const WHATSAPP = "https://chat.whatsapp.com/HSeIq4sjA5oK47l35JSRpZ?mode=gi_t";

  const anchorsTo = (doc: Document, url: string) =>
    Array.from(doc.querySelectorAll("a[href]")).filter((a) => a.getAttribute("href") === url);

  // WhatsApp is gated by WHATSAPP_LIVE (site.ts). While it is paused, LinkedIn is
  // the only group every page must carry; the assertions track the flag so they
  // hold both now and when WhatsApp is restored.
  const liveGroups = WHATSAPP_LIVE ? [LINKEDIN, WHATSAPP] : [LINKEDIN];

  it("every page links to its live groups (footer at minimum), opened safely", () => {
    for (const page of contentPages) {
      const doc = parse(page.html);
      for (const url of liveGroups) {
        const matches = anchorsTo(doc, url);
        expect(matches.length, `${page.route} should link to ${url}`).toBeGreaterThan(0);
        for (const a of matches) {
          expect(a.getAttribute("target"), `${page.route} ${url}`).toBe("_blank");
          const rel = a.getAttribute("rel") ?? "";
          expect(rel, `${page.route} ${url}`).toContain("noopener");
          expect(rel, `${page.route} ${url}`).toContain("noreferrer");
        }
      }
    }
  });

  it("surfaces the live groups as cards on the conversion pages (footer + card)", () => {
    for (const route of ["/", "/join/thanks/"]) {
      const page = pages.find((p) => p.route === route);
      expect(page, `${route} should be built`).toBeDefined();
      const doc = parse(page!.html);
      for (const url of liveGroups) {
        expect(anchorsTo(doc, url).length, `${route} expects footer + card`).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it("does not surface WhatsApp anywhere while it is paused", () => {
    if (WHATSAPP_LIVE) return; // the live-groups assertions cover the enabled case
    for (const page of contentPages) {
      const doc = parse(page.html);
      expect(anchorsTo(doc, WHATSAPP).length, `${page.route} must not link WhatsApp`).toBe(0);
    }
  });
});

describe("framework page hosts the deep join", () => {
  const fw = pages.find((p) => p.route === "/framework/");

  it("renders one posting form with the ten pledges and a return_to of /framework/", () => {
    const doc = parse(fw!.html);
    const form = doc.querySelector('form[action="/api/join"]');
    expect(form).not.toBeNull();
    expect(form!.querySelector('input[name="return_to"]')?.getAttribute("value")).toBe("/framework/");
    expect(doc.querySelectorAll('input[name="commitments"]').length).toBe(10);
    expect(doc.querySelectorAll(".pillar-check-detail").length).toBe(10);
    expect(doc.querySelector('input[name="name"]')).not.toBeNull();
  });
});

describe("pillar + council asks are the scorecard pledges (synced, interactive)", () => {
  it.each([
    ["/lead/", "lead"],
    ["/govern/", "govern"],
    ["/protect/", "protect"],
  ])("%s renders exactly its three pledges as commitment checkboxes", (route, pillarClass) => {
    const page = pages.find((p) => p.route === route);
    expect(page, `${route} should be built`).toBeDefined();
    const values = commitmentValues(parse(page!.html));
    expect(values).toEqual(groupFor(pillarClass).items.map((i) => i.id));
  });

  it("/council/ renders the single council pledge as a commitment checkbox", () => {
    const page = pages.find((p) => p.route === "/council/");
    expect(page, "/council/ should be built").toBeDefined();
    expect(commitmentValues(parse(page!.html))).toEqual(["council-90-days"]);
  });

  it.each(["/lead/", "/govern/", "/protect/"])(
    "%s exposes the per-pillar progress bar + overall counter the sync script drives",
    (route) => {
      const doc = parse(pages.find((p) => p.route === route)!.html);
      expect(doc.querySelector("[data-commit-progress]")).not.toBeNull();
      expect(doc.querySelector("[data-commit-overall]")).not.toBeNull();
      expect(doc.querySelector("[data-commit-count]")).not.toBeNull();
    },
  );

  it("/council/ exposes the overall counter (no per-item bar for a single pledge)", () => {
    const doc = parse(pages.find((p) => p.route === "/council/")!.html);
    expect(doc.querySelector("[data-commit-overall]")).not.toBeNull();
  });
});

describe("sitemap", () => {
  it("has a sitemap index", () => {
    expect(existsSync(path.join(DIST_DIR, "sitemap-index.xml"))).toBe(true);
  });

  it("excludes every noindex page (search engines must not be pointed at them)", () => {
    const noindexRoutes = pages
      .filter((p) => isNoindex(parse(p.html)) && p.route.endsWith("/"))
      .map((p) => p.route);
    const listed = sitemapPaths();
    const leaked = noindexRoutes.filter((route) => listed.includes(route));
    expect(leaked).toEqual([]);
  });

  it("only lists routes that were actually built", () => {
    const builtRoutes = new Set(pages.map((p) => p.route));
    const missing = sitemapPaths().filter((route) => !builtRoutes.has(route));
    expect(missing).toEqual([]);
  });
});

describe("brand tokens", () => {
  const ALLOWED = new Set(
    [
      "#F7F3EB", "#15191F", "#5A6068", "#E8E4DC", "#C68A2E", "#8B5E14",
      "#1F4E48", "#475063", "#8C4A2A", "#2C2F36", "#D5D0C5", "#B4B2A9",
      "#7BB3A8", "#A8B3C2", "#D89568", "#FFFFFF", "#000000",
      // 2026-06-15 identity update (brand_identity_locked.md): turquoise,
      // pine green, evergreen, alpine teal, teal ink, flag gold.
      "#22B2C2", "#20543C", "#143D2B", "#1C8A7C", "#0F5E55", "#FFC72C",
    ].map((h) => h.toUpperCase()),
  );

  it("generated tokens.css uses only the brand palette", () => {
    const css = readFileSync(path.join(SITE_DIR, "src/styles/tokens.css"), "utf8");
    const offPalette = (css.match(/#[0-9a-fA-F]{6}/g) ?? []).filter(
      (hex) => !ALLOWED.has(hex.toUpperCase()),
    );
    expect(offPalette).toEqual([]);
  });
});

describe("/one-tax/ (One tax on land, 2026-10-05)", () => {
  // Spec: 00_project_system/reference/superpowers/specs/2026-10-05-one-tax-page.md in
  // colorado-compute-movement. The no-inline-script
  // and voice/brand contracts above already cover this route like every page.
  const page = pages.find((p) => p.route === "/one-tax/");
  const doc = () => parse(page!.html);
  const text = (id: string) => doc().getElementById(id)?.textContent?.replace(/\s+/g, " ").trim();

  it("is built, indexed and in the sitemap", () => {
    expect(page, "/one-tax/ should be built").toBeTruthy();
    expect(isNoindex(doc())).toBe(false);
    expect(sitemapPaths()).toContain("/one-tax/");
    expect(doc().querySelector("title")?.textContent).toBe("One tax on land · Colorado Compute");
  });

  it("carries the site footer, whose More group links it on every page, never the top nav", () => {
    expect(parse(page!.html).querySelector("footer.site-footer")).not.toBeNull();
    // Static files from public/ (the /build/gpus/ poster) carry no site footer.
    const withFooter = contentPages.filter((p) => parse(p.html).querySelector("footer.site-footer"));
    expect(withFooter.length).toBeGreaterThan(20);
    for (const p of withFooter) {
      const d = parse(p.html);
      const more = d.getElementById("footer-more")?.closest(".footer-col");
      expect(more?.querySelector('a[href="/one-tax/"]')?.textContent, p.route).toContain("One tax on land");
      expect(d.querySelector('#primary-nav a[href="/one-tax/"]'), p.route).toBeNull();
    }
  });

  it("renders the statewide figures and the opening example at build time", () => {
    expect(text("ot-total")).toBe("$40.9 billion");
    expect(text("ot-share")).toBe("The densest 1% of Colorado's land carries about 89% of the total.");
    expect(doc().querySelectorAll(".ot-bars li")).toHaveLength(8);
    expect(text("ot-land-label")).toBe("Example");
    expect(text("ot-place")).toBe("A 6,250 sq ft lot in Denver");
    expect(text("ot-bill-year")).toMatch(/^\$\d{1,3}(,\d{3})*$/);
    expect(text("ot-acre")).toMatch(/^\$\d{1,3}(,\d{3})*$/);
    expect(page!.html).toContain("350 homes, $1,679 each");
  });

  it("carries the lookup form, the live status line and the accessible map", () => {
    const d = doc();
    expect(d.querySelector("form#ot-form input#ot-q")?.getAttribute("placeholder")).toBe(
      "Your home, building, ranch or lot address",
    );
    expect(d.querySelector("#ot-go")?.textContent?.trim()).toBe("See my bill");
    expect(d.getElementById("ot-status")?.getAttribute("aria-live")).toBe("polite");
    const map = d.querySelector("svg#ot-map");
    expect(map?.getAttribute("role")).toBe("img");
    expect(map?.getAttribute("aria-label")).toBeTruthy();
    expect(d.querySelectorAll(".ot-ramp span")).toHaveLength(8);
    expect(Array.from(d.querySelectorAll(".ot-ticks span")).map((s) => s.textContent)).toEqual([
      "", "$0.10", "$1", "$10", "$100", "$1k", "$10k", "$100k",
    ]);
  });

  it("links the full proposal PDF, and says it is a proposal that shows no owner names", () => {
    expect(doc().querySelector('a[href="/one-tax/one-tax-on-land.pdf"]')?.textContent).toContain(
      "Read the full proposal (PDF, 3 pages)",
    );
    expect(existsSync(path.join(DIST_DIR, "one-tax", "one-tax-on-land.pdf"))).toBe(true);
    expect(page!.html).toContain("A proposal for discussion, not current law.");
    expect(page!.html).toContain("We never show owner names.");
  });
});

describe("general-election transition (Website #18, 2026-09-20)", () => {
  const find = (route: string) => {
    const page = pages.find((p) => p.route === route);
    expect(page, `${route} should be built`).toBeTruthy();
    return page!;
  };

  it("publishes /election/ indexed, anchored to November 3, 2026, with every certified race", () => {
    const page = find("/election/");
    const doc = parse(page.html);
    expect(isNoindex(doc)).toBe(false);
    expect(page.html).toContain("November 3, 2026");
    for (const label of ["Governor", "Attorney General", "U.S. Senate", "U.S. House, District 8"]) {
      expect(page.html).toContain(label);
    }
    // No race is published one-sided: a coming-soon race shows both nominees,
    // never a matrix; the transparency line stays on the page.
    expect(page.html).toContain("not authorized by, or coordinated with, any candidate or committee");
  });

  it("keeps /primary/ as the frozen record, linked to the general-election page", () => {
    const page = find("/primary/");
    expect(page.html).toContain('href="/election/"');
    expect(page.html).toContain("June 30, 2026");
  });

  it("moves the home banner and header link off the primary", () => {
    const home = find("/");
    expect(home.html).not.toContain("June 30 primary");
    expect(home.html).toContain('href="/election/"');
    const nav = parse(home.html).querySelector("#primary-nav");
    expect(nav).not.toBeNull();
    // The header "Candidates" link follows GENERAL_IN_NAV in src/lib/site.ts (off after Election Day).
    expect(nav?.textContent?.includes("Candidates") ?? false).toBe(GENERAL_IN_NAV);
  });
});
