import type { BrandDNA, Campaign, SubscriptionRecord, TeamMember, WorkspaceSettings, WorkspaceState } from "@/lib/types";
import { defaultLocalAdminEmail, defaultWhiteLabelDomain, productName } from "@/lib/product";

export const defaultBrandDNA: BrandDNA = {
  voice: "clear, premium, useful, direct, human, and never generic",
  values: ["consented identity", "creator autonomy", "owned audience", "consistent expertise", "monetization integrity"],
  audience: "creators, founders, consultants, agencies, educators, coaches, and creator-led businesses",
  positioning: "the content automation operating system that turns one source idea into avatar, voice, content, growth, education, sales, and revenue assets",
  proofPoints: ["digital twin readiness from one input", "brand voice persistence", "consented voice workflow", "avatar and video scene generation", "approval-ready business assets"],
  contentRules: [
    "lead with a concrete promise",
    "write in the brand voice before optimizing for the channel",
    "protect consent, likeness, and trust before automation",
    "turn attention into owned audience capture",
    "ship specific next actions, not vague inspiration"
  ],
  bannedPhrases: ["unlock your potential", "game changer", "revolutionary", "10x your content", "fully autonomous human replacement"],
  offers: ["digital twin buildout sprint", "creator growth audit", "brand DNA and voice workshop", "avatar-led content-to-revenue launch"],
  updatedAt: new Date("2026-06-17T00:00:00.000Z").toISOString()
};

export const defaultTeam: TeamMember[] = [
  {
    id: "tm-founder",
    name: "Founder",
    role: "owner",
    email: defaultLocalAdminEmail
  },
  {
    id: "tm-editor",
    name: "Editorial Lead",
    role: "editor",
    email: "editor@contentengineos.com"
  },
  {
    id: "tm-growth",
    name: "Growth Lead",
    role: "strategist",
    email: "growth@contentengineos.com"
  }
];

export const defaultSettings: WorkspaceSettings = {
  brandName: productName,
  accentColor: "#D7B56D",
  whiteLabelDomain: defaultWhiteLabelDomain,
  apiAccessEnabled: true,
  plan: "growth"
};

export const defaultSubscription: SubscriptionRecord = {
  plan: "growth",
  status: "configuration_required",
  updatedAt: new Date("2026-07-05T00:00:00.000Z").toISOString()
};

export const emptyWorkspaceState: WorkspaceState = {
  workspaceId: "demo-workspace",
  workspaceName: productName,
  brandDNA: defaultBrandDNA,
  settings: defaultSettings,
  team: defaultTeam,
  campaigns: [],
  usageEvents: [],
  outbox: [],
  apiKeys: [],
  subscription: defaultSubscription
};

export function withCampaign(state: WorkspaceState, campaign: Campaign): WorkspaceState {
  const campaigns = [campaign, ...state.campaigns.filter((item) => item.id !== campaign.id)].slice(0, 25);
  return {
    ...state,
    campaigns
  };
}
