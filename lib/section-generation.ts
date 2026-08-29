import {
  generateApprovals,
  generateCalendar,
  generateContentAssets,
  generateDigitalTwinSystem,
  generateGrowthRecommendations,
  generateResearchReport,
  generateRevenueIdeas
} from "@/lib/content-engine";
import type { ApprovalItem, BrandDNA, Campaign, ContentAsset, GenerateInput, GenerationSection } from "@/lib/types";

export const generationSections: GenerationSection[] = ["content", "calendar", "research", "growth", "revenue", "twin"];

export function isGenerationSection(value: string): value is GenerationSection {
  return generationSections.includes(value as GenerationSection);
}

export function buildGenerationInputFromCampaign(campaign: Campaign, brand: BrandDNA): GenerateInput {
  return {
    workspaceId: campaign.workspaceId,
    sourceType: campaign.sourceType,
    source: campaign.source,
    sourceUrl: campaign.sourceUrl,
    audience: brand.audience,
    offer: brand.offers[0]
  };
}

function preserveAssetIds(nextAssets: ContentAsset[], previousAssets: ContentAsset[]): ContentAsset[] {
  const previousByType = new Map(previousAssets.map((asset) => [asset.type, asset]));
  return nextAssets.map((asset) => {
    const previous = previousByType.get(asset.type);
    return {
      ...asset,
      id: previous?.id || asset.id,
      status: previous?.status || "draft"
    };
  });
}

function preserveApprovalStates(nextApprovals: ApprovalItem[], previousApprovals: ApprovalItem[]): ApprovalItem[] {
  const previousByAssetId = new Map(previousApprovals.map((approval) => [approval.assetId, approval]));
  return nextApprovals.map((approval) => {
    const previous = previousByAssetId.get(approval.assetId);
    return {
      ...approval,
      status: previous?.status || "draft",
      note: previous?.note || approval.note,
      reviewer: previous?.reviewer || approval.reviewer,
      updatedAt: previous?.updatedAt || approval.updatedAt
    };
  });
}

export function regenerateCampaignSection(campaign: Campaign, section: GenerationSection, brand: BrandDNA): Campaign {
  const input = buildGenerationInputFromCampaign(campaign, brand);

  if (section === "content") {
    const assets = preserveAssetIds(generateContentAssets(input, brand), campaign.assets);
    const approvals = preserveApprovalStates(generateApprovals(assets), campaign.approvals);
    return {
      ...campaign,
      assets,
      approvals,
      analytics: {
        ...campaign.analytics,
        assetsGenerated: assets.length,
        approvalVelocity: `${approvals.filter((approval) => approval.status === "draft").length} draft assets ready for review`
      }
    };
  }

  if (section === "calendar") {
    const calendar = generateCalendar(campaign.assets);
    return {
      ...campaign,
      calendar,
      analytics: {
        ...campaign.analytics,
        calendarDays: calendar.length,
        repurposeRatio: `1:${campaign.assets.length + calendar.length}`
      }
    };
  }

  if (section === "research") {
    return {
      ...campaign,
      research: generateResearchReport(input, brand)
    };
  }

  if (section === "growth") {
    return {
      ...campaign,
      growth: generateGrowthRecommendations(input, brand)
    };
  }

  if (section === "revenue") {
    const revenue = generateRevenueIdeas(input, brand);
    return {
      ...campaign,
      revenue,
      analytics: {
        ...campaign.analytics,
        revenueIdeas: revenue.length
      }
    };
  }

  return {
    ...campaign,
    digitalTwin: generateDigitalTwinSystem(input, brand)
  };
}

export function sectionProgressSteps(section: GenerationSection): string[] {
  const labels: Record<GenerationSection, string[]> = {
    content: ["Reading Brand DNA", "Drafting content assets", "Preserving approval states", "Saving content section"],
    calendar: ["Reading campaign assets", "Rebuilding 30-day calendar", "Saving calendar section"],
    research: ["Reading source context", "Refreshing competitors and trends", "Saving research section"],
    growth: ["Reading campaign promise", "Refreshing growth recommendations", "Saving growth section"],
    revenue: ["Reading offer context", "Refreshing revenue ideas", "Saving revenue section"],
    twin: ["Reading Brand DNA", "Refreshing avatar, voice, and trust system", "Saving twin section"]
  };

  return labels[section];
}
