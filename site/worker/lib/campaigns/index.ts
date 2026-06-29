// Campaign registry: maps a campaign id to its content builders. The send
// handler (worker/index.ts) used to hardcode the scorecard content regardless of
// the requested campaign id; the id only partitioned the campaign_sends ledger.
// This registry lets /api/campaign/send route different letters (scorecard, the
// launch letter) by id, while the selection/ledger/idempotency stay identical.

import {
  buildScorecardHtml,
  buildScorecardText,
  SCORECARD_CAMPAIGN_ID,
  SCORECARD_SUBJECT,
} from "./scorecard";
import {
  buildLaunchHtml,
  buildLaunchText,
  LAUNCH_CAMPAIGN_ID,
  LAUNCH_SUBJECT,
} from "./launch";

// Per-recipient render context shared by every campaign module.
export interface CampaignContext {
  firstName: string;
  unsubUrl: string;
  origin?: string;
}

export interface CampaignContent {
  id: string;
  subject: string;
  buildText: (ctx: CampaignContext) => string;
  buildHtml: (ctx: CampaignContext) => string;
}

export const CAMPAIGNS: Record<string, CampaignContent> = {
  [SCORECARD_CAMPAIGN_ID]: {
    id: SCORECARD_CAMPAIGN_ID,
    subject: SCORECARD_SUBJECT,
    buildText: buildScorecardText,
    buildHtml: buildScorecardHtml,
  },
  [LAUNCH_CAMPAIGN_ID]: {
    id: LAUNCH_CAMPAIGN_ID,
    subject: LAUNCH_SUBJECT,
    buildText: buildLaunchText,
    buildHtml: buildLaunchHtml,
  },
};

// Fallback when the caller omits a campaign id (preserves the runbook's bare
// curl behavior). The driver normally passes an explicit campaign id.
export const DEFAULT_CAMPAIGN_ID = SCORECARD_CAMPAIGN_ID;

// Returns the content for a campaign id, or undefined for an unknown id (so the
// handler can reject a real send to a campaign it has no content for).
export function getCampaign(id: string): CampaignContent | undefined {
  return CAMPAIGNS[id];
}
