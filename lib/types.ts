export const sourceTypes = ["idea", "video", "audio", "transcript", "blog", "url"] as const;

export type SourceType = (typeof sourceTypes)[number];

export const contentAssetTypes = [
  "blog_article",
  "linkedin_post",
  "x_thread",
  "facebook_post",
  "instagram_caption",
  "reels_script",
  "tiktok_script",
  "youtube_video",
  "email_newsletter",
  "ebook_chapter",
  "lead_magnet",
  "crm_follow_up",
  "sales_letter"
] as const;

export const businessAssetTypes = [
  "landing_page",
  "funnel",
  "lead_capture_form",
  "email_sequence",
  "webinar_outline",
  "product_description",
  "course_module"
] as const;

export const twinAssetTypes = [
  "digital_twin_profile",
  "avatar_prompt",
  "voice_clone_script",
  "video_scene_pack",
  "sales_avatar_script",
  "educator_lesson",
  "customer_success_qa",
  "community_manager_reply",
  "social_autopilot_plan"
] as const;

export const assetTypes = [...contentAssetTypes, ...businessAssetTypes, ...twinAssetTypes] as const;

export type ContentAssetType = (typeof contentAssetTypes)[number];
export type BusinessAssetType = (typeof businessAssetTypes)[number];
export type TwinAssetType = (typeof twinAssetTypes)[number];
export type AssetType = (typeof assetTypes)[number];

export type AssetStatus = "draft" | "in_review" | "approved" | "scheduled" | "published" | "needs_revision" | "changes_requested";

export type ApprovalStatus = "draft" | "approved" | "changes_requested";

export type GenerationSection = "content" | "calendar" | "research" | "growth" | "revenue" | "twin";

export type WorkspaceView = "dashboard" | "twin" | "content" | "calendar" | "research" | "growth" | "revenue" | "approvals";

export type PlanId = "creator" | "studio" | "growth" | "enterprise";

export type WorkspaceRole = "owner" | "strategist" | "editor" | "designer" | "viewer";

export interface BrandDNA {
  voice: string;
  values: string[];
  audience: string;
  positioning: string;
  proofPoints: string[];
  contentRules: string[];
  bannedPhrases: string[];
  offers: string[];
  updatedAt: string;
}

export interface ContentAsset {
  id: string;
  type: AssetType;
  channel: string;
  title: string;
  hook: string;
  body: string;
  cta: string;
  goal: string;
  score: number;
  status: AssetStatus;
  owner: string;
  dueDay: number;
  estimatedMinutes: number;
}

export interface CalendarItem {
  day: number;
  dateLabel: string;
  channel: string;
  assetId: string;
  title: string;
  bestTime: string;
  objective: string;
  status: AssetStatus;
}

export interface ResearchReport {
  competitors: string[];
  trends: string[];
  keywords: string[];
  audiencePainPoints: string[];
  opportunityGaps: string[];
  summary: string;
}

export interface GrowthRecommendation {
  id: string;
  priority: "high" | "medium" | "low";
  channel: string;
  action: string;
  bestTime: string;
  expectedLift: string;
  reason: string;
}

export interface RevenueIdea {
  id: string;
  type: "offer" | "upsell" | "subscription" | "course" | "ebook" | "launch";
  title: string;
  promise: string;
  priceAnchor: string;
  nextStep: string;
}

export interface ApprovalItem {
  id: string;
  assetId: string;
  title: string;
  requestedBy: string;
  reviewer: string;
  status: ApprovalStatus;
  note: string;
  updatedAt: string;
}

export interface AnalyticsSnapshot {
  assetsGenerated: number;
  calendarDays: number;
  repurposeRatio: string;
  estimatedHoursSaved: number;
  revenueIdeas: number;
  approvalVelocity: string;
}

export type TwinCapabilityStatus = "ready" | "provider_ready" | "guarded";

export interface TwinReadinessMetric {
  label: string;
  score: number;
  status: "strong" | "watch" | "blocked";
  evidence: string;
}

export interface TwinKnowledgeSource {
  name: string;
  scope: string;
  trustRule: string;
}

export interface TwinVoicePlan {
  status: TwinCapabilityStatus;
  consentRequired: boolean;
  providerHint: string;
  voiceSignature: string;
  sampleScript: string;
  emotionControls: string[];
  languages: string[];
  qualityChecklist: string[];
}

export interface TwinAvatarMode {
  id: string;
  mode: "creator" | "sales" | "educator" | "support" | "community" | "executive";
  title: string;
  useCase: string;
  visualDirection: string;
  deliveryNotes: string;
  providerHint: string;
}

export interface TwinVideoScene {
  id: string;
  title: string;
  objective: string;
  avatarMode: TwinAvatarMode["mode"];
  prompt: string;
  channel: string;
}

export interface TwinRolePlan {
  role: "sales" | "educator" | "customer_success" | "community_manager";
  mission: string;
  openingLine: string;
  qualificationQuestions: string[];
  successMetric: string;
}

export interface TwinConversationSimulation {
  id: string;
  persona: string;
  scenario: string;
  userPrompt: string;
  twinResponse: string;
  escalationRule: string;
  score: number;
}

export interface TwinTrustControl {
  area: string;
  control: string;
  reason: string;
}

export interface DigitalTwinOperatingSystem {
  profileName: string;
  avatarName: string;
  promise: string;
  personality: string;
  memoryModel: string;
  knowledgeSources: TwinKnowledgeSource[];
  voice: TwinVoicePlan;
  avatarModes: TwinAvatarMode[];
  videoScenes: TwinVideoScene[];
  rolePlans: TwinRolePlan[];
  simulations: TwinConversationSimulation[];
  trustControls: TwinTrustControl[];
  readiness: TwinReadinessMetric[];
}

export interface Campaign {
  id: string;
  workspaceId: string;
  sourceType: SourceType;
  source: string;
  sourceUrl?: string;
  corePromise: string;
  campaignName: string;
  assets: ContentAsset[];
  calendar: CalendarItem[];
  research: ResearchReport;
  growth: GrowthRecommendation[];
  revenue: RevenueIdea[];
  digitalTwin: DigitalTwinOperatingSystem;
  approvals: ApprovalItem[];
  analytics: AnalyticsSnapshot;
  createdAt: string;
}

export interface TeamMember {
  id: string;
  name: string;
  role: WorkspaceRole;
  email: string;
}

export interface WorkspaceSettings {
  brandName: string;
  accentColor: string;
  whiteLabelDomain: string;
  apiAccessEnabled: boolean;
  plan: PlanId;
}

export interface SubscriptionRecord {
  plan: PlanId;
  status:
    | "inactive"
    | "trialing"
    | "active"
    | "past_due"
    | "canceled"
    | "incomplete"
    | "incomplete_expired"
    | "unpaid"
    | "paused"
    | "configuration_required";
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  stripePriceId?: string;
  currentPeriodEnd?: string;
  cancelAtPeriodEnd?: boolean;
  updatedAt: string;
}

export interface ApiKeyRecord {
  id: string;
  name: string;
  prefix: string;
  createdAt: string;
  lastUsedAt?: string;
}

export interface WorkspaceState {
  workspaceId: string;
  workspaceName: string;
  brandDNA: BrandDNA;
  settings: WorkspaceSettings;
  team: TeamMember[];
  campaigns: Campaign[];
  usageEvents: UsageEvent[];
  outbox: OutboxMessage[];
  apiKeys: ApiKeyRecord[];
  subscription: SubscriptionRecord;
}

export interface UsageEvent {
  id: string;
  event: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface OutboxMessage {
  id: string;
  to: string;
  subject: string;
  body: string;
  provider: "resend" | "local";
  status: "sent" | "queued";
  createdAt: string;
}

export interface AutopilotMove {
  id: string;
  priority: "now" | "next" | "later";
  title: string;
  owner: string;
  impact: string;
  action: string;
}

export interface AutopilotRisk {
  id: string;
  severity: "high" | "medium" | "low";
  title: string;
  mitigation: string;
}

export interface ChannelMixItem {
  channel: string;
  count: number;
  share: number;
}

export interface AutopilotBrief {
  score: number;
  stage: string;
  bottleneck: string;
  executiveSummary: string;
  launchReadiness: string;
  revenueLever: string;
  demoMode: string;
  nextMoves: AutopilotMove[];
  risks: AutopilotRisk[];
  channelMix: ChannelMixItem[];
  updatedAt: string;
}

export interface GenerateInput {
  workspaceId?: string;
  sourceType: SourceType;
  source: string;
  sourceUrl?: string;
  audience?: string;
  offer?: string;
}
