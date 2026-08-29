import { promises as fs } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import path from "node:path";
import { defaultSubscription, emptyWorkspaceState, withCampaign } from "@/lib/defaults";
import { defaultWhiteLabelDomain, productName } from "@/lib/product";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase";
import { plans } from "@/lib/plans";
import type {
  ApiKeyRecord,
  ApprovalStatus,
  AssetStatus,
  BrandDNA,
  Campaign,
  GenerationSection,
  OutboxMessage,
  PlanId,
  SubscriptionRecord,
  UsageEvent,
  WorkspaceSettings,
  WorkspaceRole,
  WorkspaceState
} from "@/lib/types";

const localDataPath = process.env.LOCAL_DATA_PATH || ".data/content-engine-os.json";
const demoWorkspacePrefix = "demo-session-";
const demoWorkspaceTtlMs = 1000 * 60 * 60 * 6;
const maxDemoWorkspaces = 100;

export type DataPersistenceMode = "supabase" | "local-file" | "demo-memory";

interface DemoWorkspaceRecord {
  state: WorkspaceState;
  updatedAt: number;
}

const demoWorkspaces = new Map<string, DemoWorkspaceRecord>();
const legacyTextReplacements: Array<[string, string]> = [
  ["NINJA AVATAR AI", productName],
  ["Ninja Avatar AI", productName],
  ["Ninja Avatar", "Content Engine Avatar"],
  ["ninja-avatar-ai", "content-engine-os"],
  ["ninjaavatar.ai", "contentengineos.com"],
  ["ninjaavatar.local", defaultWhiteLabelDomain],
  ["ContentEngine OS", productName],
  ["contentengine.local", defaultWhiteLabelDomain]
];

function cloneState(state: WorkspaceState): WorkspaceState {
  return JSON.parse(JSON.stringify(state)) as WorkspaceState;
}

function replaceLegacyText(value: string): string {
  return legacyTextReplacements.reduce((next, [from, to]) => next.replaceAll(from, to), value);
}

function sanitizeLegacyStrings<T>(value: T): T {
  if (typeof value === "string") {
    return replaceLegacyText(value) as T;
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeLegacyStrings(item)) as T;
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, sanitizeLegacyStrings(entry)])) as T;
  }

  return value;
}

function isLegacyProductName(value: string | undefined): boolean {
  return value === "NINJA AVATAR AI" || value === "Ninja Avatar AI" || value === "ninja-avatar-ai" || value === "ContentEngine OS";
}

function normalizeApprovalStatus(status: unknown): ApprovalStatus {
  if (status === "approved" || status === "changes_requested") {
    return status;
  }
  return "draft";
}

function normalizeAssetStatus(status: unknown): AssetStatus {
  if (status === "approved" || status === "scheduled" || status === "published") {
    return status;
  }
  if (status === "changes_requested" || status === "needs_revision") {
    return "changes_requested";
  }
  return "draft";
}

function normalizeCampaignForCurrentProduct(campaign: Campaign): Campaign {
  return {
    ...campaign,
    assets: campaign.assets.map((asset) => ({
      ...asset,
      status: normalizeAssetStatus(asset.status)
    })),
    calendar: campaign.calendar.map((item) => ({
      ...item,
      status: normalizeAssetStatus(item.status)
    })),
    approvals: campaign.approvals.map((approval) => ({
      ...approval,
      status: normalizeApprovalStatus(approval.status)
    }))
  };
}

export function migrateWorkspaceStateForCurrentProduct(state: WorkspaceState): WorkspaceState {
  const next = sanitizeLegacyStrings(cloneState(state));

  if (isLegacyProductName(next.workspaceName)) {
    next.workspaceName = productName;
  }

  if (isLegacyProductName(next.settings.brandName)) {
    next.settings.brandName = productName;
  }

  if (next.settings.whiteLabelDomain === "ninjaavatar.local" || next.settings.whiteLabelDomain === "contentengine.local") {
    next.settings.whiteLabelDomain = defaultWhiteLabelDomain;
  }

  next.team = next.team.map((member) => {
    const defaultMember = emptyWorkspaceState.team.find((item) => item.id === member.id);
    if (!defaultMember || (!member.email.endsWith("@ninjaavatar.ai") && !member.email.endsWith("@contentengineos.com"))) {
      return member;
    }

    return {
      ...member,
      email: defaultMember.email
    };
  });

  next.campaigns = next.campaigns.map((campaign) => normalizeCampaignForCurrentProduct(campaign));
  next.subscription = next.subscription || defaultSubscription;

  return next;
}

function isHostedRuntime(): boolean {
  return Boolean(process.env.VERCEL || process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.AWS_EXECUTION_ENV);
}

function requestedDataMode(): "auto" | "local-file" | "demo-memory" {
  const mode = (process.env.CONTENT_ENGINE_DATA_MODE || "auto").trim().toLowerCase();
  if (["demo", "demo-memory", "memory"].includes(mode)) return "demo-memory";
  if (["local", "local-file", "file"].includes(mode)) return "local-file";
  return "auto";
}

export function getDataPersistenceMode(): DataPersistenceMode {
  if (isSupabaseConfigured()) {
    return "supabase";
  }

  const requestedMode = requestedDataMode();
  if (requestedMode === "demo-memory") {
    return "demo-memory";
  }

  if (requestedMode === "local-file" && !isHostedRuntime()) {
    return "local-file";
  }

  return isHostedRuntime() ? "demo-memory" : "local-file";
}

async function ensureLocalFile(): Promise<void> {
  const absolutePath = path.resolve(process.cwd(), localDataPath);
  await fs.mkdir(path.dirname(absolutePath), { recursive: true });
  try {
    await fs.access(absolutePath);
  } catch {
    await fs.writeFile(absolutePath, JSON.stringify(emptyWorkspaceState, null, 2));
  }
}

async function readLocalState(): Promise<WorkspaceState> {
  await ensureLocalFile();
  const absolutePath = path.resolve(process.cwd(), localDataPath);
  const raw = await fs.readFile(absolutePath, "utf8");
  const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
  return migrateWorkspaceStateForCurrentProduct({
    ...cloneState(emptyWorkspaceState),
    ...parsed,
    brandDNA: {
      ...emptyWorkspaceState.brandDNA,
      ...parsed.brandDNA
    },
    settings: {
      ...emptyWorkspaceState.settings,
      ...parsed.settings
    },
    team: parsed.team?.length ? parsed.team : emptyWorkspaceState.team,
    campaigns: parsed.campaigns || [],
    usageEvents: parsed.usageEvents || [],
    outbox: parsed.outbox || [],
    apiKeys: parsed.apiKeys || [],
    subscription: parsed.subscription || defaultSubscription
  });
}

async function writeLocalState(state: WorkspaceState): Promise<void> {
  await ensureLocalFile();
  const absolutePath = path.resolve(process.cwd(), localDataPath);
  await fs.writeFile(absolutePath, JSON.stringify(state, null, 2));
}

function pruneDemoWorkspaces(): void {
  const now = Date.now();
  for (const [workspaceId, record] of demoWorkspaces.entries()) {
    if (now - record.updatedAt > demoWorkspaceTtlMs) {
      demoWorkspaces.delete(workspaceId);
    }
  }

  const overflow = demoWorkspaces.size - maxDemoWorkspaces;
  if (overflow <= 0) {
    return;
  }

  const oldestWorkspaceIds = [...demoWorkspaces.entries()]
    .sort((left, right) => left[1].updatedAt - right[1].updatedAt)
    .slice(0, overflow)
    .map(([workspaceId]) => workspaceId);

  for (const workspaceId of oldestWorkspaceIds) {
    demoWorkspaces.delete(workspaceId);
  }
}

function createDemoWorkspaceState(workspaceId: string): WorkspaceState {
  return {
    ...cloneState(emptyWorkspaceState),
    workspaceId
  };
}

function resolveDemoWorkspaceId(workspaceId: string): string {
  if (!workspaceId || workspaceId === emptyWorkspaceState.workspaceId) {
    return `${demoWorkspacePrefix}${randomUUID()}`;
  }

  return workspaceId;
}

async function readDemoState(workspaceId = emptyWorkspaceState.workspaceId): Promise<WorkspaceState> {
  pruneDemoWorkspaces();
  const resolvedWorkspaceId = resolveDemoWorkspaceId(workspaceId);
  const existing = demoWorkspaces.get(resolvedWorkspaceId);
  if (existing) {
    existing.updatedAt = Date.now();
    return cloneState(existing.state);
  }

  const state = createDemoWorkspaceState(resolvedWorkspaceId);
  demoWorkspaces.set(resolvedWorkspaceId, {
    state: cloneState(state),
    updatedAt: Date.now()
  });
  return state;
}

async function writeDemoState(state: WorkspaceState): Promise<void> {
  pruneDemoWorkspaces();
  demoWorkspaces.set(state.workspaceId, {
    state: cloneState(state),
    updatedAt: Date.now()
  });
}

async function ensureSupabaseWorkspace(workspaceId: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.from("workspaces").select("id").eq("id", workspaceId).maybeSingle();
  if (error) {
    throw error;
  }
  if (!data) {
    const { error: insertError } = await supabase.from("workspaces").insert({
      id: workspaceId,
      name: emptyWorkspaceState.workspaceName,
      brand_dna: emptyWorkspaceState.brandDNA,
      settings: emptyWorkspaceState.settings
    });
    if (insertError) {
      throw insertError;
    }
  }
}

export async function ensureSupabaseWorkspaceForUser(userId: string, email: string): Promise<string> {
  if (!isSupabaseConfigured()) {
    return emptyWorkspaceState.workspaceId;
  }

  const supabase = getSupabaseAdmin();
  const { data: member, error: memberError } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", userId)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (memberError) throw memberError;
  if (member?.workspace_id) {
    return member.workspace_id;
  }

  const { data: emailMember, error: emailMemberError } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("email", email)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (emailMemberError) throw emailMemberError;
  if (emailMember?.workspace_id) {
    const { error: attachError } = await supabase
      .from("workspace_members")
      .update({ user_id: userId })
      .eq("workspace_id", emailMember.workspace_id)
      .eq("email", email);
    if (attachError) throw attachError;
    return emailMember.workspace_id;
  }

  const workspaceId = `workspace-${userId}`;
  const team = [
    {
      id: `tm-${userId}`,
      name: email.split("@")[0] || "Owner",
      role: "owner",
      email
    },
    ...emptyWorkspaceState.team.filter((memberItem) => memberItem.role !== "owner")
  ];

  const { error: workspaceError } = await supabase.from("workspaces").upsert(
    {
      id: workspaceId,
      name: emptyWorkspaceState.workspaceName,
      brand_dna: emptyWorkspaceState.brandDNA,
      settings: emptyWorkspaceState.settings,
      team,
      owner_user_id: userId
    },
    { onConflict: "id" }
  );
  if (workspaceError) throw workspaceError;

  const { error: insertMemberError } = await supabase.from("workspace_members").upsert(
    {
      workspace_id: workspaceId,
      user_id: userId,
      email,
      role: "owner"
    },
    { onConflict: "workspace_id,email" }
  );
  if (insertMemberError) throw insertMemberError;

  return workspaceId;
}

export async function getSupabaseWorkspaceMembershipForUser(
  userId: string,
  email: string
): Promise<{ workspaceId: string; role: WorkspaceRole }> {
  const workspaceId = await ensureSupabaseWorkspaceForUser(userId, email);
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .single();

  if (error) throw error;
  return { workspaceId, role: data.role as WorkspaceRole };
}

async function readSupabaseState(workspaceId: string): Promise<WorkspaceState> {
  await ensureSupabaseWorkspace(workspaceId);
  const supabase = getSupabaseAdmin();

  const [
    { data: workspace, error: workspaceError },
    { data: campaigns, error: campaignsError },
    { data: usage, error: usageError },
    { data: outbox, error: outboxError },
    { data: apiKeys, error: apiKeysError },
    { data: subscription, error: subscriptionError }
  ] =
    await Promise.all([
      supabase.from("workspaces").select("*").eq("id", workspaceId).single(),
      supabase.from("campaigns").select("*").eq("workspace_id", workspaceId).order("created_at", { ascending: false }).limit(25),
      supabase.from("usage_events").select("*").eq("workspace_id", workspaceId).order("created_at", { ascending: false }).limit(100),
      supabase.from("outbox_messages").select("*").eq("workspace_id", workspaceId).order("created_at", { ascending: false }).limit(100),
      supabase.from("api_keys").select("id,name,key_prefix,created_at,last_used_at").eq("workspace_id", workspaceId).order("created_at", { ascending: false }).limit(25),
      supabase.from("subscriptions").select("*").eq("workspace_id", workspaceId).order("updated_at", { ascending: false }).limit(1).maybeSingle()
    ]);

  if (workspaceError) throw workspaceError;
  if (campaignsError) throw campaignsError;
  if (usageError) throw usageError;
  if (outboxError) throw outboxError;
  if (apiKeysError) throw apiKeysError;
  if (subscriptionError) throw subscriptionError;

  return migrateWorkspaceStateForCurrentProduct({
    workspaceId,
    workspaceName: workspace.name,
    brandDNA: workspace.brand_dna,
    settings: workspace.settings,
    team: workspace.team?.length ? workspace.team : emptyWorkspaceState.team,
    campaigns: (campaigns || []).map((row) => row.campaign_payload as Campaign),
    usageEvents: (usage || []).map((row) => ({
      id: row.id,
      event: row.event,
      metadata: row.metadata || {},
      createdAt: row.created_at
    })),
    outbox: (outbox || []).map((row) => ({
      id: row.id,
      to: row.recipient,
      subject: row.subject,
      body: row.body,
      provider: row.provider,
      status: row.status,
      createdAt: row.created_at
    })),
    apiKeys: (apiKeys || []).map((row) => ({
      id: row.id,
      name: row.name,
      prefix: row.key_prefix,
      createdAt: row.created_at,
      lastUsedAt: row.last_used_at || undefined
    })),
    subscription: subscription
      ? {
          plan: subscription.plan,
          status: subscription.status,
          stripeCustomerId: subscription.stripe_customer_id || undefined,
          stripeSubscriptionId: subscription.stripe_subscription_id || undefined,
          stripePriceId: subscription.stripe_price_id || undefined,
          currentPeriodEnd: subscription.current_period_end || undefined,
          cancelAtPeriodEnd: subscription.cancel_at_period_end || false,
          updatedAt: subscription.updated_at
        }
      : defaultSubscription
  });
}

export function getEffectivePlan(state: WorkspaceState): PlanId {
  if (state.subscription.status === "active" || state.subscription.status === "trialing") {
    return state.subscription.plan;
  }

  if (state.subscription.status === "configuration_required") {
    return state.settings.plan;
  }

  return "creator";
}

export type CampaignLimitResult =
  | { allowed: true; plan: PlanId; limit: number; used: number }
  | { allowed: false; plan: PlanId; limit: number; used: number; message: string };

export async function assertCampaignLimit(workspaceId: string): Promise<CampaignLimitResult> {
  const state = await getWorkspaceState(workspaceId);
  const plan = getEffectivePlan(state);
  const limit = plans[plan].campaigns;
  let used = state.campaigns.length;

  if (getDataPersistenceMode() === "supabase") {
    const supabase = getSupabaseAdmin();
    const { count, error } = await supabase.from("campaigns").select("id", { count: "exact", head: true }).eq("workspace_id", workspaceId);
    if (error) throw error;
    used = count || 0;
  }

  if (used >= limit) {
    return {
      allowed: false,
      plan,
      limit,
      used,
      message: `${plans[plan].name} allows ${limit} campaigns. Upgrade or archive old campaigns before generating another.`
    };
  }

  return { allowed: true, plan, limit, used };
}

export async function getWorkspaceState(workspaceId = emptyWorkspaceState.workspaceId): Promise<WorkspaceState> {
  const mode = getDataPersistenceMode();
  if (mode === "supabase") {
    return readSupabaseState(workspaceId);
  }

  if (mode === "demo-memory") {
    return readDemoState(workspaceId);
  }

  const state = await readLocalState();
  return state.workspaceId === workspaceId ? state : { ...state, workspaceId };
}

function sectionRowsForCampaign(campaign: Campaign) {
  const rows: Array<{ id: string; workspace_id: string; campaign_id: string; section: GenerationSection; payload: unknown; status: string; updated_at: string }> = [
    { id: `${campaign.id}:content`, workspace_id: campaign.workspaceId, campaign_id: campaign.id, section: "content", payload: { assets: campaign.assets }, status: "ready", updated_at: new Date().toISOString() },
    { id: `${campaign.id}:calendar`, workspace_id: campaign.workspaceId, campaign_id: campaign.id, section: "calendar", payload: { calendar: campaign.calendar }, status: "ready", updated_at: new Date().toISOString() },
    { id: `${campaign.id}:research`, workspace_id: campaign.workspaceId, campaign_id: campaign.id, section: "research", payload: campaign.research, status: "ready", updated_at: new Date().toISOString() },
    { id: `${campaign.id}:growth`, workspace_id: campaign.workspaceId, campaign_id: campaign.id, section: "growth", payload: { growth: campaign.growth }, status: "ready", updated_at: new Date().toISOString() },
    { id: `${campaign.id}:revenue`, workspace_id: campaign.workspaceId, campaign_id: campaign.id, section: "revenue", payload: { revenue: campaign.revenue }, status: "ready", updated_at: new Date().toISOString() },
    { id: `${campaign.id}:twin`, workspace_id: campaign.workspaceId, campaign_id: campaign.id, section: "twin", payload: campaign.digitalTwin, status: "ready", updated_at: new Date().toISOString() }
  ];
  return rows;
}

export async function saveCampaign(
  campaign: Campaign,
  usageEvent = "campaign.generated",
  metadata: Record<string, unknown> = {
    campaignId: campaign.id,
    assetsGenerated: campaign.assets.length,
    calendarDays: campaign.calendar.length
  }
): Promise<WorkspaceState> {
  const mode = getDataPersistenceMode();
  if (mode === "supabase") {
    await ensureSupabaseWorkspace(campaign.workspaceId);
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("campaigns").upsert({
      id: campaign.id,
      workspace_id: campaign.workspaceId,
      source_type: campaign.sourceType,
      source_text: campaign.source,
      core_promise: campaign.corePromise,
      campaign_payload: campaign,
      created_at: campaign.createdAt
    });
    if (error) throw error;

    const approvalRows = campaign.approvals.map((approval) => ({
      id: approval.id,
      workspace_id: campaign.workspaceId,
      campaign_id: campaign.id,
      asset_id: approval.assetId,
      title: approval.title,
      requested_by: approval.requestedBy,
      reviewer: approval.reviewer,
      status: approval.status,
      note: approval.note,
      updated_at: approval.updatedAt
    }));
    const { error: approvalError } = await supabase.from("approval_items").upsert(approvalRows);
    if (approvalError) throw approvalError;

    const assetRows = campaign.assets.map((asset) => ({
      id: asset.id,
      workspace_id: campaign.workspaceId,
      campaign_id: campaign.id,
      asset_type: asset.type,
      channel: asset.channel,
      title: asset.title,
      hook: asset.hook,
      body: asset.body,
      cta: asset.cta,
      goal: asset.goal,
      score: asset.score,
      status: asset.status,
      owner: asset.owner,
      due_day: asset.dueDay,
      estimated_minutes: asset.estimatedMinutes
    }));
    const { error: assetError } = await supabase.from("content_assets").upsert(assetRows);
    if (assetError) throw assetError;

    const calendarRows = campaign.calendar.map((item) => ({
      id: `${campaign.id}-${item.day}`,
      workspace_id: campaign.workspaceId,
      campaign_id: campaign.id,
      day_number: item.day,
      date_label: item.dateLabel,
      channel: item.channel,
      asset_id: item.assetId,
      title: item.title,
      best_time: item.bestTime,
      objective: item.objective,
      status: item.status
    }));
    const { error: calendarError } = await supabase.from("publication_calendar").upsert(calendarRows);
    if (calendarError) throw calendarError;

    const { error: sectionError } = await supabase.from("campaign_sections").upsert(sectionRowsForCampaign(campaign));
    if (sectionError) throw sectionError;

    await recordUsage(campaign.workspaceId, usageEvent, metadata);
    return readSupabaseState(campaign.workspaceId);
  }

  const state = withCampaign(mode === "demo-memory" ? await readDemoState(campaign.workspaceId) : await readLocalState(), campaign);
  state.usageEvents.unshift({
    id: randomUUID(),
    event: usageEvent,
    metadata,
    createdAt: new Date().toISOString()
  });
  if (mode === "demo-memory") {
    await writeDemoState(state);
  } else {
    await writeLocalState(state);
  }
  return state;
}

export async function saveSubscription(workspaceId: string, subscription: SubscriptionRecord): Promise<WorkspaceState> {
  const mode = getDataPersistenceMode();
  const updatedAt = subscription.updatedAt || new Date().toISOString();

  if (mode === "supabase") {
    await ensureSupabaseWorkspace(workspaceId);
    const supabase = getSupabaseAdmin();
    const { data: workspace, error: workspaceError } = await supabase.from("workspaces").select("settings").eq("id", workspaceId).single();
    if (workspaceError) throw workspaceError;

    const settings = {
      ...emptyWorkspaceState.settings,
      ...(workspace.settings || {}),
      plan: subscription.status === "active" || subscription.status === "trialing" || subscription.status === "configuration_required" ? subscription.plan : "creator"
    };

    const { error: subscriptionError } = await supabase.from("subscriptions").upsert(
      {
        workspace_id: workspaceId,
        plan: subscription.plan,
        status: subscription.status,
        stripe_customer_id: subscription.stripeCustomerId || null,
        stripe_subscription_id: subscription.stripeSubscriptionId || null,
        stripe_price_id: subscription.stripePriceId || null,
        current_period_end: subscription.currentPeriodEnd || null,
        cancel_at_period_end: subscription.cancelAtPeriodEnd || false,
        updated_at: updatedAt
      },
      { onConflict: "workspace_id" }
    );
    if (subscriptionError) throw subscriptionError;

    const { error: settingsError } = await supabase.from("workspaces").update({ settings, updated_at: updatedAt }).eq("id", workspaceId);
    if (settingsError) throw settingsError;
    await recordUsage(workspaceId, "billing.subscription.updated", { plan: subscription.plan, status: subscription.status });
    return readSupabaseState(workspaceId);
  }

  const state = mode === "demo-memory" ? await readDemoState(workspaceId) : await readLocalState();
  state.subscription = {
    ...subscription,
    updatedAt
  };
  state.settings = {
    ...state.settings,
    plan: subscription.status === "active" || subscription.status === "trialing" || subscription.status === "configuration_required" ? subscription.plan : "creator"
  };
  state.usageEvents.unshift({
    id: randomUUID(),
    event: "billing.subscription.updated",
    metadata: { plan: subscription.plan, status: subscription.status },
    createdAt: updatedAt
  });

  if (mode === "demo-memory") {
    await writeDemoState(state);
  } else {
    await writeLocalState(state);
  }
  return state;
}

export async function saveBrandDNA(workspaceId: string, brandDNA: BrandDNA): Promise<WorkspaceState> {
  const mode = getDataPersistenceMode();
  if (mode === "supabase") {
    await ensureSupabaseWorkspace(workspaceId);
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("workspaces").update({ brand_dna: brandDNA, updated_at: new Date().toISOString() }).eq("id", workspaceId);
    if (error) throw error;
    await recordUsage(workspaceId, "brand_dna.updated", { values: brandDNA.values.length });
    return readSupabaseState(workspaceId);
  }

  const state = mode === "demo-memory" ? await readDemoState(workspaceId) : await readLocalState();
  state.brandDNA = brandDNA;
  state.usageEvents.unshift({
    id: randomUUID(),
    event: "brand_dna.updated",
    metadata: { values: brandDNA.values.length },
    createdAt: new Date().toISOString()
  });
  if (mode === "demo-memory") {
    await writeDemoState(state);
  } else {
    await writeLocalState(state);
  }
  return state;
}

export async function saveWorkspaceSettings(workspaceId: string, settings: WorkspaceSettings): Promise<WorkspaceState> {
  const mode = getDataPersistenceMode();
  if (mode === "supabase") {
    await ensureSupabaseWorkspace(workspaceId);
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("workspaces").update({ settings, updated_at: new Date().toISOString() }).eq("id", workspaceId);
    if (error) throw error;
    await recordUsage(workspaceId, "workspace_settings.updated", { plan: settings.plan });
    return readSupabaseState(workspaceId);
  }

  const state = mode === "demo-memory" ? await readDemoState(workspaceId) : await readLocalState();
  state.settings = settings;
  state.workspaceName = settings.brandName;
  state.usageEvents.unshift({
    id: randomUUID(),
    event: "workspace_settings.updated",
    metadata: { plan: settings.plan },
    createdAt: new Date().toISOString()
  });
  if (mode === "demo-memory") {
    await writeDemoState(state);
  } else {
    await writeLocalState(state);
  }
  return state;
}

export async function updateApproval(workspaceId: string, approvalId: string, status: ApprovalStatus, note: string): Promise<WorkspaceState> {
  const mode = getDataPersistenceMode();
  const state = await getWorkspaceState(workspaceId);
  const updatedAt = new Date().toISOString();
  const campaigns: Campaign[] = state.campaigns.map((campaign) => ({
    ...campaign,
    approvals: campaign.approvals.map((approval) =>
      approval.id === approvalId
        ? {
            ...approval,
            status,
            note,
            updatedAt
          }
        : approval
    ),
    assets: campaign.assets.map((asset) =>
      campaign.approvals.some((approval) => approval.id === approvalId && approval.assetId === asset.id)
        ? {
            ...asset,
            status: status === "approved" ? "approved" : status === "changes_requested" ? "changes_requested" : "draft"
          }
        : asset
    )
  }));

  const nextState = { ...state, campaigns };

  if (mode === "supabase") {
    const supabase = getSupabaseAdmin();
    const changedCampaign = campaigns.find((campaign) => campaign.approvals.some((approval) => approval.id === approvalId));
    if (changedCampaign) {
      const { error: campaignError } = await supabase.from("campaigns").update({ campaign_payload: changedCampaign }).eq("id", changedCampaign.id);
      if (campaignError) throw campaignError;
      const changedApproval = changedCampaign.approvals.find((approval) => approval.id === approvalId);
      if (changedApproval) {
        const { error: assetStatusError } = await supabase
          .from("content_assets")
          .update({
            status: status === "approved" ? "approved" : status === "changes_requested" ? "changes_requested" : "draft",
            updated_at: updatedAt
          })
          .eq("workspace_id", workspaceId)
          .eq("id", changedApproval.assetId);
        if (assetStatusError) throw assetStatusError;
      }
    }
    const { error } = await supabase
      .from("approval_items")
      .update({ status, note, updated_at: updatedAt })
      .eq("workspace_id", workspaceId)
      .eq("id", approvalId);
    if (error) throw error;
    return readSupabaseState(workspaceId);
  }

  if (mode === "demo-memory") {
    await writeDemoState(nextState);
  } else {
    await writeLocalState(nextState);
  }
  return nextState;
}

export async function recordUsage(workspaceId: string, event: string, metadata: Record<string, unknown>): Promise<UsageEvent> {
  const usageEvent: UsageEvent = {
    id: randomUUID(),
    event,
    metadata,
    createdAt: new Date().toISOString()
  };

  const mode = getDataPersistenceMode();
  if (mode === "supabase") {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("usage_events").insert({
      id: usageEvent.id,
      workspace_id: workspaceId,
      event,
      metadata,
      created_at: usageEvent.createdAt
    });
    if (error) throw error;
    return usageEvent;
  }

  const state = mode === "demo-memory" ? await readDemoState(workspaceId) : await readLocalState();
  state.usageEvents.unshift(usageEvent);
  if (mode === "demo-memory") {
    await writeDemoState(state);
  } else {
    await writeLocalState(state);
  }
  return usageEvent;
}

export async function queueOutboxMessage(workspaceId: string, message: Omit<OutboxMessage, "id" | "createdAt">): Promise<OutboxMessage> {
  const outboxMessage: OutboxMessage = {
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    ...message
  };

  const mode = getDataPersistenceMode();
  if (mode === "supabase") {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("outbox_messages").insert({
      id: outboxMessage.id,
      workspace_id: workspaceId,
      recipient: outboxMessage.to,
      subject: outboxMessage.subject,
      body: outboxMessage.body,
      provider: outboxMessage.provider,
      status: outboxMessage.status,
      created_at: outboxMessage.createdAt
    });
    if (error) throw error;
    return outboxMessage;
  }

  const state = mode === "demo-memory" ? await readDemoState(workspaceId) : await readLocalState();
  state.outbox.unshift(outboxMessage);
  if (mode === "demo-memory") {
    await writeDemoState(state);
  } else {
    await writeLocalState(state);
  }
  return outboxMessage;
}

export async function createApiKey(workspaceId: string, name: string): Promise<{ record: ApiKeyRecord; secret: string }> {
  const secret = `ceos_${randomUUID().replaceAll("-", "")}`;
  const record: ApiKeyRecord = {
    id: randomUUID(),
    name,
    prefix: secret.slice(0, 12),
    createdAt: new Date().toISOString()
  };

  const mode = getDataPersistenceMode();
  if (mode === "supabase") {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("api_keys").insert({
      id: record.id,
      workspace_id: workspaceId,
      name: record.name,
      key_prefix: record.prefix,
      key_hash: createHash("sha256").update(secret).digest("hex"),
      created_at: record.createdAt
    });
    if (error) throw error;
    await recordUsage(workspaceId, "api_key.created", { keyId: record.id });
    return { record, secret };
  }

  const state = mode === "demo-memory" ? await readDemoState(workspaceId) : await readLocalState();
  state.apiKeys.unshift(record);
  state.usageEvents.unshift({
    id: randomUUID(),
    event: "api_key.created",
    metadata: { keyId: record.id },
    createdAt: new Date().toISOString()
  });
  if (mode === "demo-memory") {
    await writeDemoState(state);
  } else {
    await writeLocalState(state);
  }
  return { record, secret };
}

export async function hasProcessedStripeEvent(eventId: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  const { data, error } = await getSupabaseAdmin()
    .from("processed_stripe_events")
    .select("event_id")
    .eq("event_id", eventId)
    .maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

export async function markStripeEventProcessed(eventId: string, eventType: string, livemode: boolean): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const { error } = await getSupabaseAdmin().from("processed_stripe_events").insert({
    event_id: eventId,
    event_type: eventType,
    livemode,
    processed_at: new Date().toISOString()
  });
  if (error && error.code !== "23505") throw error;
}
