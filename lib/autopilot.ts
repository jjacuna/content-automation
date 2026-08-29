import { assetCatalog } from "@/lib/content-engine";
import type { DataPersistenceMode } from "@/lib/data";
import type { AutopilotBrief, AutopilotMove, AutopilotRisk, Campaign, ChannelMixItem, WorkspaceState } from "@/lib/types";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function percent(part: number, total: number): number {
  if (!total) return 0;
  return Math.round((part / total) * 100);
}

function words(value: string): number {
  return value.trim().split(/\s+/).filter(Boolean).length;
}

function uniqueChannels(campaign: Campaign | null): string[] {
  if (!campaign) return [];
  return [...new Set(campaign.assets.map((asset) => asset.channel))];
}

function channelMix(campaign: Campaign | null): ChannelMixItem[] {
  if (!campaign) return [];
  const counts = new Map<string, number>();
  for (const item of campaign.calendar) {
    counts.set(item.channel, (counts.get(item.channel) || 0) + 1);
  }

  return [...counts.entries()]
    .map(([channel, count]) => ({
      channel,
      count,
      share: percent(count, campaign.calendar.length)
    }))
    .sort((left, right) => right.count - left.count)
    .slice(0, 6);
}

function approvedCount(campaign: Campaign | null): number {
  return campaign?.approvals.filter((approval) => approval.status === "approved").length || 0;
}

function draftCount(campaign: Campaign | null): number {
  return campaign?.approvals.filter((approval) => approval.status === "draft").length || 0;
}

function scoreWorkspace(state: WorkspaceState, campaign: Campaign | null): number {
  const brandScore = clamp(
    state.brandDNA.values.length * 2 +
      state.brandDNA.proofPoints.length * 2 +
      state.brandDNA.contentRules.length * 2 +
      state.brandDNA.offers.length * 2 +
      Math.min(10, words(state.brandDNA.positioning)),
    0,
    30
  );
  const campaignScore = campaign ? 24 : 0;
  const assetScore = campaign ? clamp(Math.round((campaign.assets.length / assetCatalog.length) * 20), 0, 20) : 0;
  const calendarScore = campaign ? clamp(Math.round((campaign.calendar.length / 30) * 12), 0, 12) : 0;
  const approvalScore = campaign ? clamp(approvedCount(campaign) * 2 + (campaign.approvals.length ? 4 : 0), 0, 18) : 0;
  const revenueScore = campaign?.revenue.length ? 8 : 0;
  const distributionScore = uniqueChannels(campaign).length >= 8 ? 8 : uniqueChannels(campaign).length;
  const twinScore = campaign?.digitalTwin?.readiness?.length ? 6 : 0;

  return clamp(brandScore + campaignScore + assetScore + calendarScore + approvalScore + revenueScore + distributionScore + twinScore, 18, 98);
}

function stageFor(campaign: Campaign | null): string {
  if (!campaign) return "Source ready";
  if (approvedCount(campaign) >= 6) return "Launch ready";
  if (draftCount(campaign) > 0) return "Review sprint";
  return "Distribution buildout";
}

function bottleneckFor(campaign: Campaign | null): string {
  if (!campaign) return "No campaign has been generated in this workspace yet.";
  if (draftCount(campaign) > 0) return `${draftCount(campaign)} draft approval decisions are blocking the launch queue.`;
  if (!campaign.assets.some((asset) => asset.type === "lead_magnet")) return "The campaign needs an owned-audience capture asset.";
  return "The next constraint is distribution discipline: publish, capture replies, and route warm demand to the offer.";
}

function launchReadiness(score: number, campaign: Campaign | null): string {
  if (!campaign) return "Needs first generation";
  if (score >= 88) return "Ready for public demo and sales conversations";
  if (score >= 72) return "Strong enough for demo; finish approvals before a real launch";
  return "Useful draft; needs approval and distribution polish";
}

function revenueLever(campaign: Campaign | null): string {
  const primary = campaign?.revenue[0];
  if (!primary) return "Generate a campaign to expose the first monetization lever.";
  return `${primary.title}: ${primary.priceAnchor}. ${primary.nextStep}`;
}

function demoMode(mode: DataPersistenceMode): string {
  if (mode === "supabase") return "Durable hosted workspace";
  if (mode === "demo-memory") return "Public-safe ephemeral demo";
  return "Local no-key file workspace";
}

function movesFor(state: WorkspaceState, campaign: Campaign | null): AutopilotMove[] {
  if (!campaign) {
    return [
      {
        id: "move-generate",
        priority: "now",
        title: "Generate the first 30-day campaign",
        owner: "Founder",
        impact: "Creates the content, calendar, research, growth, and revenue baseline.",
        action: "Use the source input above and generate once."
      },
      {
        id: "move-brand",
        priority: "next",
        title: "Sharpen the Brand DNA",
        owner: "Editorial Lead",
        impact: "Improves every future asset before adding external AI keys.",
        action: `Tighten positioning for ${state.brandDNA.audience}.`
      },
      {
        id: "move-offer",
        priority: "later",
        title: "Pick one commercial next step",
        owner: "Growth Lead",
        impact: "Turns the demo from content output into a revenue system.",
        action: `Lead with ${state.brandDNA.offers[0] || "one concrete offer"}.`
      }
    ];
  }

  const leadMagnet = campaign.assets.find((asset) => asset.type === "lead_magnet");
  const newsletter = campaign.assets.find((asset) => asset.type === "email_newsletter");
  const authority = campaign.assets.find((asset) => asset.channel === "LinkedIn") || campaign.assets[0];

  return [
    {
      id: "move-approval-sprint",
      priority: "now",
      title: draftCount(campaign) ? "Clear the approval queue" : "Schedule the first publishing block",
      owner: draftCount(campaign) ? "Founder" : "Growth Lead",
      impact: draftCount(campaign) ? "Removes the main blocker before distribution." : "Turns strategy into visible market signal.",
      action: draftCount(campaign) ? `Decide on ${draftCount(campaign)} draft review items.` : `Publish ${authority.title}.`
    },
    {
      id: "move-owned-audience",
      priority: "next",
      title: "Attach owned-audience capture",
      owner: "Growth Lead",
      impact: "Converts attention into a reusable audience asset.",
      action: leadMagnet ? `Route traffic to ${leadMagnet.title}.` : "Generate or draft a lead magnet before launch."
    },
    {
      id: "move-revenue-path",
      priority: "next",
      title: "Connect newsletter to the first revenue offer",
      owner: "Founder",
      impact: "Makes the campaign measurable beyond engagement.",
      action: newsletter ? `Send ${newsletter.title} with the primary CTA: ${campaign.assets[0].cta}.` : `Use ${campaign.assets[0].cta} as the first conversion step.`
    }
  ];
}

function risksFor(state: WorkspaceState, campaign: Campaign | null, mode: DataPersistenceMode): AutopilotRisk[] {
  const risks: AutopilotRisk[] = [];

  if (mode === "demo-memory") {
    risks.push({
      id: "risk-ephemeral",
      severity: "low",
      title: "Demo data resets when the hosted function recycles",
      mitigation: "Use Supabase variables when the public demo needs durable accounts or saved campaigns."
    });
  }

  if (!campaign) {
    risks.push({
      id: "risk-empty",
      severity: "medium",
      title: "No campaign exists yet",
      mitigation: "Generate once so the app can prove the complete operating system, not only the shell."
    });
  } else if (draftCount(campaign) > 0) {
    risks.push({
      id: "risk-approval",
      severity: "medium",
      title: "Approval queue can stall the launch",
      mitigation: "Approve, request changes, or rewrite each draft item before sharing the calendar."
    });
  }

  if (state.brandDNA.offers.length < 2) {
    risks.push({
      id: "risk-offer-depth",
      severity: "low",
      title: "Offer ladder is thin",
      mitigation: "Add one entry offer and one expansion offer to Brand DNA."
    });
  }

  if (campaign && !campaign.digitalTwin) {
    risks.push({
      id: "risk-twin-missing",
      severity: "medium",
      title: "Digital twin layer is missing from this campaign",
      mitigation: "Regenerate with the latest engine so avatar, voice, simulation, and trust controls are included."
    });
  }

  if (risks.length < 3) {
    risks.push({
      id: "risk-measurement",
      severity: "low",
      title: "Distribution needs a feedback loop",
      mitigation: "Track replies, clicks, approvals, and generated revenue ideas after each publishing block."
    });
  }

  return risks.slice(0, 3);
}

export function generateAutopilotBrief(state: WorkspaceState, mode: DataPersistenceMode): AutopilotBrief {
  const campaign = state.campaigns[0] || null;
  const score = scoreWorkspace(state, campaign);
  const summary = campaign
    ? `${campaign.campaignName} is a ${campaign.assets.length}-asset system across ${uniqueChannels(campaign).length} channels with ${campaign.revenue.length} monetization paths${campaign.digitalTwin ? ` and a ${campaign.digitalTwin.readiness.length}-point digital twin readiness model` : ""}.`
    : `${state.workspaceName} is ready to generate its first content-to-revenue operating plan.`;

  return {
    score,
    stage: stageFor(campaign),
    bottleneck: bottleneckFor(campaign),
    executiveSummary: summary,
    launchReadiness: launchReadiness(score, campaign),
    revenueLever: revenueLever(campaign),
    demoMode: demoMode(mode),
    nextMoves: movesFor(state, campaign),
    risks: risksFor(state, campaign, mode),
    channelMix: channelMix(campaign),
    updatedAt: new Date().toISOString()
  };
}
