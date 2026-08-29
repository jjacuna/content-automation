"use client";

import {
  BadgeDollarSign,
  Brain,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  CreditCard,
  Database,
  FileText,
  Globe2,
  LayoutDashboard,
  Link,
  Loader2,
  LogOut,
  Mic,
  PenLine,
  Radio,
  RefreshCw,
  Search,
  Send,
  Shield,
  Sparkles,
  TrendingUp,
  Users,
  Video,
  Workflow,
  Zap
} from "lucide-react";
import { useMemo, useState } from "react";
import { generateAutopilotBrief } from "@/lib/autopilot";
import { assetCatalog } from "@/lib/content-engine";
import { plans } from "@/lib/plans";
import { productName } from "@/lib/product";
import {
  sourceTypes,
  type ApprovalStatus,
  type BrandDNA,
  type Campaign,
  type ContentAsset,
  type DigitalTwinOperatingSystem,
  type GenerationSection,
  type PlanId,
  type SourceType,
  type WorkspaceView,
  type WorkspaceState
} from "@/lib/types";
import type { SessionUser } from "@/lib/auth";
import type { DataPersistenceMode } from "@/lib/data";

const sourceIcon: Record<SourceType, React.ReactNode> = {
  idea: <Sparkles size={16} />,
  video: <Video size={16} />,
  audio: <Mic size={16} />,
  transcript: <FileText size={16} />,
  blog: <PenLine size={16} />,
  url: <Link size={16} />
};

const navItems: Array<{ view: WorkspaceView; href: string; label: string; icon: React.ReactNode }> = [
  { view: "dashboard", href: "/dashboard", label: "Dashboard", icon: <LayoutDashboard size={17} /> },
  { view: "twin", href: "/twin", label: "Twin OS", icon: <Sparkles size={17} /> },
  { view: "content", href: "/content", label: "Content", icon: <FileText size={17} /> },
  { view: "calendar", href: "/calendar", label: "Calendar", icon: <CalendarDays size={17} /> },
  { view: "research", href: "/research", label: "Research", icon: <Search size={17} /> },
  { view: "growth", href: "/growth", label: "Growth", icon: <TrendingUp size={17} /> },
  { view: "revenue", href: "/revenue", label: "Revenue", icon: <BadgeDollarSign size={17} /> },
  { view: "approvals", href: "/approvals", label: "Approvals", icon: <ClipboardCheck size={17} /> }
];

const viewTitles: Record<WorkspaceView, { title: string; subtitle: string }> = {
  dashboard: {
    title: "Content Engine Mission Control",
    subtitle: "Input once. Generate content, avatar, voice, sales, education, and automation systems."
  },
  twin: {
    title: "Twin OS",
    subtitle: "Brand DNA, avatar modes, consented voice, simulations, and trust controls."
  },
  content: {
    title: "Content Assets",
    subtitle: "Channel-native assets with persisted draft, approved, and changes-requested states."
  },
  calendar: {
    title: "Calendar",
    subtitle: "The 30-day publishing plan for the current campaign."
  },
  research: {
    title: "Research",
    subtitle: "Competitors, trends, keywords, pains, and opportunity gaps."
  },
  growth: {
    title: "Growth",
    subtitle: "Daily recommendations for timing, distribution, lift, and next action."
  },
  revenue: {
    title: "Revenue",
    subtitle: "Offer ideas, paid tiers, Stripe Checkout, and workspace limits."
  },
  approvals: {
    title: "Approvals",
    subtitle: "Review assets and persist every draft, approval, and requested change."
  }
};

const sampleIdea =
  "Creators need a digital twin that can teach, sell, answer questions, create short-form videos, draft newsletters, clone their voice with consent, and stay consistent with their expertise while they are offline.";

type Notice = { tone: "success" | "warning" | "error"; text: string } | null;

function lines(value: string[] | undefined): string {
  return (value || []).join("\n");
}

function splitLines(value: string): string[] {
  return value
    .split(/\n|,/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function assetLabel(type: string): string {
  return assetCatalog.find((item) => item.type === type)?.label || type.replaceAll("_", " ");
}

function persistenceLabel(mode: DataPersistenceMode): string {
  if (mode === "supabase") return "Supabase";
  if (mode === "demo-memory") return "Hosted demo";
  return "Local file";
}

function priorityClass(priority: "now" | "next" | "later"): string {
  if (priority === "now") return "border-[#5f4b20] bg-[#241c0d] text-[#f4d487]";
  if (priority === "next") return "border-[#25543c] bg-[#10251b] text-[#a8f0c6]";
  return "border-[var(--line)] bg-[#0d0f12] text-[var(--muted)]";
}

function severityClass(severity: "high" | "medium" | "low"): string {
  if (severity === "high") return "border-[#61352f] text-[#ffb5a7]";
  if (severity === "medium") return "border-[#5f4b20] text-[#f4d487]";
  return "border-[#315a3f] text-[#9af0bd]";
}

function readinessAverage(twin?: DigitalTwinOperatingSystem): number {
  if (!twin?.readiness.length) return 0;
  return Math.round(twin.readiness.reduce((total, item) => total + item.score, 0) / twin.readiness.length);
}

function readinessClass(status: "strong" | "watch" | "blocked"): string {
  if (status === "strong") return "border-[#315a3f] text-[#9af0bd]";
  if (status === "watch") return "border-[#5f4b20] text-[#f4d487]";
  return "border-[#61352f] text-[#ffb5a7]";
}

async function apiPost<T>(url: string, payload: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error ? JSON.stringify(data.error) : "Request failed");
  }
  return data as T;
}

export default function ContentEngineApp({
  initialState,
  persistenceMode,
  user,
  view
}: {
  initialState: WorkspaceState;
  persistenceMode: DataPersistenceMode;
  user: SessionUser | null;
  view: WorkspaceView;
}) {
  const [state, setState] = useState(initialState);
  const [sourceType, setSourceType] = useState<SourceType>("idea");
  const [source, setSource] = useState(sampleIdea);
  const [audience, setAudience] = useState(initialState.brandDNA.audience);
  const [offer, setOffer] = useState(initialState.brandDNA.offers[0] || "book a digital twin buildout sprint");
  const [loading, setLoading] = useState(false);
  const [sectionLoading, setSectionLoading] = useState<GenerationSection | null>(null);
  const [sectionProgress, setSectionProgress] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(initialState.campaigns[0]?.assets[0]?.id || null);
  const [emailRecipient, setEmailRecipient] = useState("founder@example.com");
  const [brandDraft, setBrandDraft] = useState({
    ...initialState.brandDNA,
    valuesText: lines(initialState.brandDNA.values),
    proofText: lines(initialState.brandDNA.proofPoints),
    rulesText: lines(initialState.brandDNA.contentRules),
    bannedText: lines(initialState.brandDNA.bannedPhrases),
    offersText: lines(initialState.brandDNA.offers)
  });

  const latestCampaign = state.campaigns[0] || null;
  const currentView = viewTitles[view];
  const digitalTwin = latestCampaign?.digitalTwin;
  const twinScore = readinessAverage(digitalTwin);
  const autopilot = useMemo(() => generateAutopilotBrief(state, persistenceMode), [state, persistenceMode]);
  const selectedAsset = useMemo(() => {
    if (!latestCampaign) return null;
    return latestCampaign.assets.find((asset) => asset.id === selectedAssetId) || latestCampaign.assets[0] || null;
  }, [latestCampaign, selectedAssetId]);

  async function generate() {
    setLoading(true);
    setNotice(null);
    try {
      const data = await apiPost<{ campaign: Campaign; state: WorkspaceState; generatedBy: string }>("/api/content/generate", {
        workspaceId: state.workspaceId,
        sourceType,
        source,
        audience,
        offer
      });
      setState(data.state);
      setSelectedAssetId(data.campaign.assets[0]?.id || null);
      setNotice({
        tone: "success",
        text: `Generated ${data.campaign.assets.length} assets, ${data.campaign.calendar.length} calendar days, and a ${readinessAverage(data.campaign.digitalTwin)}-score Twin OS with ${data.generatedBy}.`
      });
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Generation failed." });
    } finally {
      setLoading(false);
    }
  }

  function handleSectionEvent(event: string, payload: { message?: string; state?: WorkspaceState; campaign?: Campaign; section?: GenerationSection }) {
    if (payload.message) {
      setSectionProgress(payload.message);
    }

    if (event === "complete" && payload.state && payload.campaign && payload.section) {
      setState(payload.state);
      if (payload.section === "content") {
        setSelectedAssetId(payload.campaign.assets[0]?.id || null);
      }
      setNotice({ tone: "success", text: `${payload.section.charAt(0).toUpperCase()}${payload.section.slice(1)} regenerated and saved.` });
    }

    if (event === "error") {
      setNotice({ tone: "error", text: payload.message || "Section regeneration failed." });
    }
  }

  async function regenerateSection(section: GenerationSection) {
    if (!latestCampaign) {
      setNotice({ tone: "warning", text: "Generate a campaign before regenerating a section." });
      return;
    }

    setSectionLoading(section);
    setSectionProgress("Starting section generation");
    setNotice(null);

    try {
      const response = await fetch(`/api/content/sections/${section}/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId: state.workspaceId,
          campaignId: latestCampaign.id,
          campaign: latestCampaign
        })
      });

      if (!response.ok || !response.body) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Section generation failed.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() || "";

        for (const rawEvent of events) {
          const lines = rawEvent.split("\n");
          const event = lines.find((line) => line.startsWith("event: "))?.slice(7) || "message";
          const dataLine = lines.find((line) => line.startsWith("data: "));
          if (!dataLine) continue;
          handleSectionEvent(event, JSON.parse(dataLine.slice(6)));
        }
      }
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Section generation failed." });
    } finally {
      setSectionLoading(null);
      setSectionProgress(null);
    }
  }

  async function saveBrand() {
    setLoading(true);
    setNotice(null);
    const payload: BrandDNA & { workspaceId: string } = {
      workspaceId: state.workspaceId,
      voice: brandDraft.voice,
      values: splitLines(brandDraft.valuesText),
      audience: brandDraft.audience,
      positioning: brandDraft.positioning,
      proofPoints: splitLines(brandDraft.proofText),
      contentRules: splitLines(brandDraft.rulesText),
      bannedPhrases: splitLines(brandDraft.bannedText),
      offers: splitLines(brandDraft.offersText),
      updatedAt: new Date().toISOString()
    };
    try {
      const data = await apiPost<{ brandDNA: BrandDNA; state: WorkspaceState }>("/api/brand", payload);
      setState(data.state);
      setAudience(data.brandDNA.audience);
      setOffer(data.brandDNA.offers[0] || offer);
      setNotice({ tone: "success", text: "Brand DNA saved. Future outputs now use this voice and positioning." });
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Brand update failed." });
    } finally {
      setLoading(false);
    }
  }

  async function updateApproval(approvalId: string, status: ApprovalStatus) {
    const note = status === "approved" ? "Approved for scheduling." : "Needs a stronger hook, clearer proof, or sharper CTA.";
    const data = await apiPost<{ state: WorkspaceState }>("/api/approvals", {
      workspaceId: state.workspaceId,
      approvalId,
      status,
      note
    });
    setState(data.state);
    setNotice({ tone: "success", text: status === "approved" ? "Asset approved." : "Revision requested." });
  }

  async function checkout(plan: PlanId) {
    const data = await apiPost<{ status: "ready" | "configuration_required"; url?: string; message?: string; missing?: string[] }>("/api/billing/checkout", {
      plan,
      workspaceId: state.workspaceId
    });
    if (data.status === "ready" && data.url) {
      window.location.href = data.url;
      return;
    }
    setNotice({
      tone: "warning",
      text: `${data.message || "Stripe is not configured."} Missing: ${(data.missing || []).join(", ")}`
    });
  }

  async function sendNewsletter() {
    const asset = latestCampaign?.assets.find((item) => item.type === "email_newsletter") || selectedAsset;
    if (!asset) return;
    const data = await apiPost<{ message: { provider: string; status: string } }>("/api/email/send", {
      workspaceId: state.workspaceId,
      to: emailRecipient,
      subject: asset.title,
      body: asset.body
    });
    setNotice({ tone: "success", text: `Email ${data.message.status} through ${data.message.provider}.` });
  }

  async function copyAsset(asset: ContentAsset) {
    await navigator.clipboard.writeText(`${asset.title}\n\n${asset.body}`);
    setNotice({ tone: "success", text: `${assetLabel(asset.type)} copied.` });
  }

  return (
    <main className="min-h-screen bg-[var(--background)] text-[var(--ink)]">
      <div className="grid min-h-screen grid-cols-1 lg:grid-cols-[248px_1fr]">
        <aside className="border-b border-[var(--line)] bg-[#0b0d10] px-4 py-4 lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r">
          <div className="mb-6 flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-md border border-[var(--line)] bg-[#171a20] text-[var(--gold)]">
              <Zap size={19} />
            </div>
            <div>
              <p className="text-sm font-semibold">{productName}</p>
              <p className="text-xs text-[var(--muted)]">Content, twin, voice, growth.</p>
            </div>
          </div>

          <nav className="grid gap-1">
            {navItems.map((item) => (
              <a
                key={item.view}
                href={item.href}
                className={`flex h-10 items-center gap-3 rounded-md px-3 text-sm hover:bg-[#15181d] hover:text-[var(--ink)] ${
                  view === item.view ? "bg-[#15181d] text-[var(--ink)]" : "text-[var(--muted)]"
                }`}
              >
                {item.icon}
                {item.label}
              </a>
            ))}
          </nav>

          <div className="mt-6 surface p-3">
            <div className="mb-3 flex items-center justify-between text-xs text-[var(--muted)]">
              <span>Workspace</span>
              <Database size={14} />
            </div>
            <p className="text-sm font-medium">{state.workspaceName}</p>
            <p className="mt-1 text-xs text-[var(--muted)]">{user?.email || "Local workspace"}</p>
            <a href="/auth/logout" className="mt-3 inline-flex h-8 items-center gap-2 rounded-md border border-[var(--line)] px-2 text-xs text-[var(--muted)]">
              <LogOut size={14} />
              Sign out
            </a>
          </div>
        </aside>

        <section className="min-w-0">
          <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-[rgba(8,9,10,0.88)] px-4 py-3 backdrop-blur md:px-6">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <h1 className="text-xl font-semibold tracking-normal md:text-2xl">{currentView.title}</h1>
                <p className="text-sm text-[var(--muted)]">{currentView.subtitle}</p>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center sm:flex sm:text-left">
                <Metric label="Assets" value={latestCampaign?.analytics.assetsGenerated || 0} />
                <Metric label="Days" value={latestCampaign?.analytics.calendarDays || 0} />
                <Metric label="Twin Score" value={twinScore || 0} />
              </div>
            </div>
          </header>

          {notice || sectionProgress ? (
            <div className="px-4 pt-4 md:px-6">
              <div
                className={`rounded-md border px-3 py-2 text-sm ${
                  notice?.tone === "error"
                    ? "border-[#61352f] bg-[#281714] text-[#ffb5a7]"
                    : notice?.tone === "warning"
                      ? "border-[#5f4b20] bg-[#241c0d] text-[#f4d487]"
                      : "border-[#25543c] bg-[#10251b] text-[#a8f0c6]"
                }`}
              >
                {sectionProgress || notice?.text}
              </div>
            </div>
          ) : null}

          {view === "dashboard" ? (
          <div className="grid gap-5 px-4 py-5 md:px-6 xl:grid-cols-[minmax(0,1.08fr)_minmax(360px,0.92fr)]">
            <section id="mission" className="surface p-4 md:p-5">
              <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-lg font-semibold">1-Minute Source Input</h2>
                  <p className="text-sm text-[var(--muted)]">Idea, video, audio, transcript, blog, or URL becomes the full digital twin operating plan.</p>
                </div>
                <button
                  type="button"
                  onClick={generate}
                  disabled={loading}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-[var(--gold)] px-4 text-sm font-semibold text-[#15110a] disabled:cursor-not-allowed disabled:opacity-70"
                  title="Generate campaign"
                >
                  {loading ? <Loader2 size={17} className="animate-spin" /> : <Sparkles size={17} />}
                  Build Twin OS
                </button>
              </div>

              <div className="mb-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
                {sourceTypes.map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setSourceType(type)}
                    className={`flex h-10 items-center justify-center gap-2 rounded-md border px-2 text-xs capitalize ${
                      sourceType === type ? "border-[var(--gold)] bg-[#2a2418] text-[var(--gold)]" : "border-[var(--line)] bg-[#0d0f12] text-[var(--muted)]"
                    }`}
                    title={`Use ${type} source`}
                  >
                    {sourceIcon[type]}
                    {type}
                  </button>
                ))}
              </div>

              <textarea
                value={source}
                onChange={(event) => setSource(event.target.value)}
                className="min-h-[178px] w-full resize-y rounded-md border border-[var(--line)] bg-[#0d0f12] p-3 text-sm leading-6 text-[var(--ink)]"
                placeholder="Paste the idea, transcript, blog, notes, or URL context..."
              />

              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <label className="block">
                  <span className="mb-2 block text-xs uppercase tracking-[0.18em] text-[var(--muted)]">Audience</span>
                  <input
                    value={audience}
                    onChange={(event) => setAudience(event.target.value)}
                    className="h-10 w-full rounded-md border border-[var(--line)] bg-[#0d0f12] px-3 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="mb-2 block text-xs uppercase tracking-[0.18em] text-[var(--muted)]">Primary Offer</span>
                  <input
                    value={offer}
                    onChange={(event) => setOffer(event.target.value)}
                    className="h-10 w-full rounded-md border border-[var(--line)] bg-[#0d0f12] px-3 text-sm"
                  />
                </label>
              </div>

              {notice ? (
                <div
                  className={`mt-4 rounded-md border px-3 py-2 text-sm ${
                    notice.tone === "success"
                      ? "border-[#25543c] bg-[#10251b] text-[#a8f0c6]"
                      : notice.tone === "warning"
                        ? "border-[#5f4b20] bg-[#241c0d] text-[#f4d487]"
                        : "border-[#61352f] bg-[#281714] text-[#ffb5a7]"
                  }`}
                >
                  {notice.text}
                </div>
              ) : null}
            </section>

            <section className="surface p-4 md:p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold">Campaign Output</h2>
                  <p className="text-sm text-[var(--muted)]">{latestCampaign?.campaignName || "Ready to generate the first campaign."}</p>
                </div>
                <Workflow className="text-[var(--cyan)]" size={22} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Stat label="Repurpose Ratio" value={latestCampaign?.analytics.repurposeRatio || "1:0"}/>
                <Stat label="Approvals" value={latestCampaign?.approvals.length || 0}/>
                <Stat label="Revenue Ideas" value={latestCampaign?.revenue.length || 0}/>
                <Stat label="Twin Readiness" value={twinScore ? `${twinScore}%` : "0%"}/>
              </div>
              <div className="mt-4 rounded-md border border-[var(--line)] bg-[#0d0f12] p-3">
                <p className="mb-2 text-xs uppercase tracking-[0.18em] text-[var(--muted)]">Core Promise</p>
                <p className="text-sm leading-6 text-[#e9dfca]">{latestCampaign?.corePromise || "The next generation will appear here with a concrete campaign promise."}</p>
              </div>
            </section>
          </div>
          ) : null}

          {view === "dashboard" ? (
          <section id="autopilot" className="px-4 pb-5 md:px-6">
            <div className="surface p-4 md:p-5">
              <PanelHeader
                title="Autopilot Command Brief"
                subtitle={autopilot.demoMode}
                icon={<Workflow className="text-[var(--cyan)]" size={22} />}
              />

              <div className="grid gap-4 xl:grid-cols-[300px_minmax(0,1fr)_360px]">
                <div className="rounded-md border border-[var(--line)] bg-[#0d0f12] p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-xs uppercase text-[var(--muted)]">Command Score</p>
                    <span className="rounded-md border border-[var(--line)] px-2 py-1 text-xs text-[var(--gold)]">{autopilot.stage}</span>
                  </div>
                  <p className="mono-number text-5xl font-semibold text-[var(--gold)]">{autopilot.score}</p>
                  <p className="mt-3 text-sm leading-6 text-[#e9edf2]">{autopilot.launchReadiness}</p>
                  <div className="mt-4 rounded-md border border-[var(--line)] bg-[#090b0e] p-3">
                    <p className="mb-1 text-xs uppercase text-[var(--muted)]">Bottleneck</p>
                    <p className="text-sm leading-6 text-[#f1dec0]">{autopilot.bottleneck}</p>
                  </div>
                </div>

                <div className="grid gap-3">
                  <div className="rounded-md border border-[var(--line)] bg-[#0d0f12] p-4">
                    <p className="mb-2 text-xs uppercase text-[var(--muted)]">Executive Summary</p>
                    <p className="text-sm leading-6 text-[#e9edf2]">{autopilot.executiveSummary}</p>
                    <p className="mt-3 text-sm leading-6 text-[var(--mint)]">{autopilot.revenueLever}</p>
                  </div>

                  <div className="grid gap-3 md:grid-cols-3">
                    {autopilot.nextMoves.map((move) => (
                      <div key={move.id} className="rounded-md border border-[var(--line)] bg-[#0d0f12] p-3">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className={`rounded-md border px-2 py-1 text-xs uppercase ${priorityClass(move.priority)}`}>{move.priority}</span>
                          <span className="text-xs text-[var(--muted)]">{move.owner}</span>
                        </div>
                        <p className="text-sm font-medium leading-5">{move.title}</p>
                        <p className="mt-2 text-xs leading-5 text-[var(--muted)]">{move.impact}</p>
                        <p className="mt-2 text-xs leading-5 text-[#e9edf2]">{move.action}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid gap-3">
                  <div className="rounded-md border border-[var(--line)] bg-[#0d0f12] p-3">
                    <p className="mb-2 text-xs uppercase text-[var(--muted)]">Risk Radar</p>
                    <div className="space-y-2">
                      {autopilot.risks.map((risk) => (
                        <div key={risk.id} className="rounded-md border border-[var(--line)] bg-[#090b0e] p-3">
                          <div className="mb-1 flex items-center justify-between gap-2">
                            <p className="text-sm font-medium">{risk.title}</p>
                            <span className={`rounded-md border px-2 py-1 text-xs uppercase ${severityClass(risk.severity)}`}>{risk.severity}</span>
                          </div>
                          <p className="text-xs leading-5 text-[var(--muted)]">{risk.mitigation}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-md border border-[var(--line)] bg-[#0d0f12] p-3">
                    <p className="mb-2 text-xs uppercase text-[var(--muted)]">Channel Mix</p>
                    <div className="space-y-2">
                      {autopilot.channelMix.map((item) => (
                        <div key={item.channel} className="grid grid-cols-[90px_1fr_44px] items-center gap-2 text-xs">
                          <span className="truncate text-[var(--muted)]">{item.channel}</span>
                          <span className="h-2 overflow-hidden rounded-full bg-[#20242b]">
                            <span className="block h-full rounded-full bg-[var(--gold)]" style={{ width: `${item.share}%` }} />
                          </span>
                          <span className="mono-number text-right text-[#e9edf2]">{item.count}</span>
                        </div>
                      ))}
                      {!autopilot.channelMix.length ? <p className="text-sm text-[var(--muted)]">Generate a campaign to map distribution weight.</p> : null}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
          ) : null}

          {view === "twin" ? (
          <section id="twin" className="px-4 py-5 md:px-6">
            <div className="surface p-4 md:p-5">
              <PanelHeader
                title="Digital Twin OS"
                subtitle={digitalTwin?.promise || "Generate once to create the avatar, voice, video, agent, and trust operating layer."}
                icon={<Sparkles className="text-[var(--gold)]" size={22} />}
                action={<SectionButton section="twin" loading={sectionLoading} disabled={!latestCampaign} onClick={regenerateSection} />}
              />

              {digitalTwin ? (
                <div className="grid gap-4 xl:grid-cols-[minmax(320px,0.82fr)_minmax(0,1.18fr)]">
                  <div className="grid gap-3">
                    <div className="rounded-md border border-[var(--line)] bg-[#0d0f12] p-4">
                      <div className="mb-3 flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs uppercase tracking-[0.18em] text-[var(--muted)]">{digitalTwin.avatarName}</p>
                          <h3 className="mt-1 text-xl font-semibold">{digitalTwin.profileName}</h3>
                        </div>
                        <span className="mono-number rounded-md border border-[var(--line)] px-2 py-1 text-sm text-[var(--gold)]">{twinScore}%</span>
                      </div>
                      <p className="text-sm leading-6 text-[#e9edf2]">{digitalTwin.personality}</p>
                      <div className="mt-4 rounded-md border border-[var(--line)] bg-[#090b0e] p-3">
                        <p className="mb-1 text-xs uppercase text-[var(--muted)]">Memory Model</p>
                        <p className="text-sm leading-6 text-[#f1dec0]">{digitalTwin.memoryModel}</p>
                      </div>
                    </div>

                    <div className="rounded-md border border-[var(--line)] bg-[#0d0f12] p-4">
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <p className="text-sm font-medium">Voice Lab</p>
                        <Mic className="text-[var(--cyan)]" size={18} />
                      </div>
                      <p className="text-xs uppercase tracking-[0.18em] text-[var(--muted)]">{digitalTwin.voice.status.replace("_", " ")}</p>
                      <p className="mt-2 text-sm leading-6 text-[#e9edf2]">{digitalTwin.voice.voiceSignature}</p>
                      <p className="mt-3 rounded-md border border-[#315a3f] bg-[#111d15] p-3 text-xs leading-5 text-[#bdf1cd]">{digitalTwin.voice.sampleScript}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {digitalTwin.voice.emotionControls.map((emotion) => (
                          <span key={emotion} className="rounded-md border border-[var(--line)] px-2 py-1 text-xs text-[var(--muted)]">
                            {emotion}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-md border border-[var(--line)] bg-[#0d0f12] p-4">
                      <p className="mb-3 text-sm font-medium">Readiness</p>
                      <div className="space-y-2">
                        {digitalTwin.readiness.map((item) => (
                          <div key={item.label} className="rounded-md border border-[var(--line)] bg-[#090b0e] p-3">
                            <div className="mb-2 grid grid-cols-[1fr_54px_72px] items-center gap-2">
                              <p className="truncate text-sm">{item.label}</p>
                              <span className="mono-number text-right text-sm text-[var(--gold)]">{item.score}</span>
                              <span className={`rounded-md border px-2 py-1 text-center text-xs uppercase ${readinessClass(item.status)}`}>{item.status}</span>
                            </div>
                            <p className="text-xs leading-5 text-[var(--muted)]">{item.evidence}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-4">
                    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                      {digitalTwin.avatarModes.map((mode) => (
                        <div key={mode.id} className="rounded-md border border-[var(--line)] bg-[#0d0f12] p-3">
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <p className="text-sm font-medium">{mode.title}</p>
                            <span className="rounded-md border border-[var(--line)] px-2 py-1 text-xs text-[var(--gold)]">{mode.mode}</span>
                          </div>
                          <p className="text-xs leading-5 text-[#e9edf2]">{mode.useCase}</p>
                          <p className="mt-2 text-xs leading-5 text-[var(--muted)]">{mode.visualDirection}</p>
                          <p className="mt-2 text-xs leading-5 text-[var(--cyan)]">{mode.deliveryNotes}</p>
                        </div>
                      ))}
                    </div>

                    <div className="grid gap-4 xl:grid-cols-2">
                      <div className="rounded-md border border-[var(--line)] bg-[#0d0f12] p-4">
                        <div className="mb-3 flex items-center justify-between">
                          <p className="text-sm font-medium">Video Scene Pack</p>
                          <Video className="text-[var(--violet)]" size={18} />
                        </div>
                        <div className="space-y-2">
                          {digitalTwin.videoScenes.map((scene) => (
                            <div key={scene.id} className="rounded-md border border-[var(--line)] bg-[#090b0e] p-3">
                              <div className="mb-1 flex items-center justify-between gap-2">
                                <p className="text-sm font-medium">{scene.title}</p>
                                <span className="text-xs text-[var(--gold)]">{scene.channel}</span>
                              </div>
                              <p className="text-xs leading-5 text-[var(--muted)]">{scene.objective}</p>
                              <p className="mt-2 text-xs leading-5 text-[#e9edf2]">{scene.prompt}</p>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="rounded-md border border-[var(--line)] bg-[#0d0f12] p-4">
                        <div className="mb-3 flex items-center justify-between">
                          <p className="text-sm font-medium">Agent Roles</p>
                          <Users className="text-[var(--mint)]" size={18} />
                        </div>
                        <div className="space-y-2">
                          {digitalTwin.rolePlans.map((role) => (
                            <div key={role.role} className="rounded-md border border-[var(--line)] bg-[#090b0e] p-3">
                              <div className="mb-1 flex items-center justify-between gap-2">
                                <p className="text-sm font-medium capitalize">{role.role.replace("_", " ")}</p>
                                <span className="text-xs text-[var(--mint)]">{role.successMetric}</span>
                              </div>
                              <p className="text-xs leading-5 text-[#e9edf2]">{role.openingLine}</p>
                              <p className="mt-2 text-xs leading-5 text-[var(--muted)]">{role.mission}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="grid gap-4 xl:grid-cols-[1fr_0.78fr]">
                      <div className="rounded-md border border-[var(--line)] bg-[#0d0f12] p-4">
                        <p className="mb-3 text-sm font-medium">Conversation Simulations</p>
                        <div className="space-y-2">
                          {digitalTwin.simulations.map((simulation) => (
                            <div key={simulation.id} className="rounded-md border border-[var(--line)] bg-[#090b0e] p-3">
                              <div className="mb-2 flex items-center justify-between gap-2">
                                <p className="text-sm font-medium">{simulation.persona}</p>
                                <span className="mono-number text-sm text-[var(--gold)]">{simulation.score}</span>
                              </div>
                              <p className="text-xs leading-5 text-[var(--muted)]">{simulation.userPrompt}</p>
                              <p className="mt-2 text-sm leading-6 text-[#e9edf2]">{simulation.twinResponse}</p>
                              <p className="mt-2 text-xs leading-5 text-[var(--coral)]">{simulation.escalationRule}</p>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="rounded-md border border-[var(--line)] bg-[#0d0f12] p-4">
                        <div className="mb-3 flex items-center justify-between">
                          <p className="text-sm font-medium">Trust Controls</p>
                          <Shield className="text-[var(--coral)]" size={18} />
                        </div>
                        <div className="space-y-2">
                          {digitalTwin.trustControls.map((control) => (
                            <div key={control.area} className="rounded-md border border-[var(--line)] bg-[#090b0e] p-3">
                              <p className="text-sm font-medium">{control.area}</p>
                              <p className="mt-1 text-xs leading-5 text-[#e9edf2]">{control.control}</p>
                              <p className="mt-2 text-xs leading-5 text-[var(--muted)]">{control.reason}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-md border border-[var(--line)] bg-[#0d0f12] p-4 text-sm leading-6 text-[var(--muted)]">
                  No digital twin has been generated yet. The next generation will create avatar modes, a consented voice workflow, video scene prompts, role agents, simulations, and trust controls.
                </div>
              )}
            </div>
          </section>
          ) : null}

          {view === "content" || view === "calendar" ? (
          <div className="grid gap-5 px-4 py-5 md:px-6">
            {view === "content" ? (
            <section className="surface p-4 md:p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold">Twin Content Ecosystem</h2>
                  <p className="text-sm text-[var(--muted)]">All required content and business assets are generated as approval-ready drafts.</p>
                </div>
                <button
                  type="button"
                  disabled={!selectedAsset}
                  onClick={() => selectedAsset && copyAsset(selectedAsset)}
                  className="inline-flex h-9 items-center gap-2 rounded-md border border-[var(--line)] px-3 text-sm text-[var(--muted)] disabled:opacity-50"
                  title="Copy selected asset"
                >
                  <Copy size={16} />
                  Copy
                </button>
                <SectionButton section="content" loading={sectionLoading} disabled={!latestCampaign} onClick={regenerateSection} />
              </div>

              <div className="grid gap-3 lg:grid-cols-[260px_1fr]">
                <div className="scrollbar-soft max-h-[560px] overflow-auto pr-1">
                  <div className="grid gap-2">
                    {(latestCampaign?.assets || []).map((asset) => (
                      <button
                        key={asset.id}
                        type="button"
                        onClick={() => setSelectedAssetId(asset.id)}
                        className={`rounded-md border p-3 text-left ${
                          selectedAsset?.id === asset.id ? "border-[var(--gold)] bg-[#211d15]" : "border-[var(--line)] bg-[#0d0f12] hover:bg-[#15181d]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-medium">{assetLabel(asset.type)}</p>
                          <span className="mono-number text-xs text-[var(--mint)]">{asset.score}</span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs leading-5 text-[var(--muted)]">{asset.title}</p>
                      </button>
                    ))}
                    {!latestCampaign ? <p className="rounded-md border border-[var(--line)] bg-[#0d0f12] p-3 text-sm text-[var(--muted)]">Generate a campaign to fill every channel.</p> : null}
                  </div>
                </div>

                <article className="min-h-[520px] rounded-md border border-[var(--line)] bg-[#0d0f12] p-4">
                  {selectedAsset ? (
                    <>
                      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <p className="text-xs uppercase tracking-[0.18em] text-[var(--muted)]">{selectedAsset.channel}</p>
                          <h3 className="mt-1 text-xl font-semibold">{selectedAsset.title}</h3>
                        </div>
                        <span className="rounded-md border border-[var(--line)] px-2 py-1 text-xs capitalize text-[var(--muted)]">{selectedAsset.status.replace("_", " ")}</span>
                      </div>
                      <p className="mb-4 rounded-md border border-[#314333] bg-[#111d15] p-3 text-sm leading-6 text-[#bdf1cd]">{selectedAsset.hook}</p>
                      <pre className="scrollbar-soft max-h-[360px] whitespace-pre-wrap overflow-auto text-sm leading-6 text-[#e9edf2]">{selectedAsset.body}</pre>
                      <div className="mt-4 flex flex-wrap gap-2 text-xs text-[var(--muted)]">
                        <span className="rounded-md border border-[var(--line)] px-2 py-1">Goal: {selectedAsset.goal}</span>
                        <span className="rounded-md border border-[var(--line)] px-2 py-1">Owner: {selectedAsset.owner}</span>
                        <span className="rounded-md border border-[var(--line)] px-2 py-1">ETA: {selectedAsset.estimatedMinutes} min</span>
                      </div>
                    </>
                  ) : (
                    <div className="grid h-full place-items-center text-center text-sm text-[var(--muted)]">
                      <p>Generated assets will render here with hooks, body copy, CTAs, owners, scores, and approval states.</p>
                    </div>
                  )}
                </article>
              </div>
            </section>
            ) : null}

            {view === "calendar" ? (
            <section className="surface p-4 md:p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold">30-Day Calendar</h2>
                  <p className="text-sm text-[var(--muted)]">What to publish, where, and when.</p>
                </div>
                <div className="flex items-center gap-2">
                  <SectionButton section="calendar" loading={sectionLoading} disabled={!latestCampaign} onClick={regenerateSection} />
                  <CalendarDays className="text-[var(--violet)]" size={22} />
                </div>
              </div>
              <div className="scrollbar-soft max-h-[690px] space-y-2 overflow-auto pr-1">
                {(latestCampaign?.calendar || []).map((item) => (
                  <div key={`${item.day}-${item.assetId}`} className="rounded-md border border-[var(--line)] bg-[#0d0f12] p-3">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <p className="text-sm font-medium">{item.dateLabel} · {item.channel}</p>
                      <span className="text-xs text-[var(--gold)]">{item.bestTime}</span>
                    </div>
                    <p className="line-clamp-2 text-xs leading-5 text-[var(--muted)]">{item.title}</p>
                    <p className="mt-2 text-xs text-[var(--cyan)]">{item.objective}</p>
                  </div>
                ))}
                {!latestCampaign ? <p className="text-sm text-[var(--muted)]">Generate once to create a full 30-day calendar.</p> : null}
              </div>
            </section>
            ) : null}
          </div>
          ) : null}

          {view === "twin" || view === "research" ? (
          <div className="grid gap-5 px-4 pb-5 md:px-6">
            {view === "twin" ? (
            <section id="brand" className="surface p-4 md:p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold">Brand DNA Engine</h2>
                  <p className="text-sm text-[var(--muted)]">Voice, values, audience, positioning, proof, rules, and offers persist across outputs.</p>
                </div>
                <Brain className="text-[var(--gold)]" size={22} />
              </div>
              <div className="grid gap-3">
                <Field label="Voice" value={brandDraft.voice} onChange={(value) => setBrandDraft((draft) => ({ ...draft, voice: value }))} />
                <Field label="Audience" value={brandDraft.audience} onChange={(value) => setBrandDraft((draft) => ({ ...draft, audience: value }))} />
                <Field label="Positioning" value={brandDraft.positioning} onChange={(value) => setBrandDraft((draft) => ({ ...draft, positioning: value }))} />
                <TextField label="Values" value={brandDraft.valuesText} onChange={(value) => setBrandDraft((draft) => ({ ...draft, valuesText: value }))} />
                <TextField label="Proof Points" value={brandDraft.proofText} onChange={(value) => setBrandDraft((draft) => ({ ...draft, proofText: value }))} />
                <TextField label="Content Rules" value={brandDraft.rulesText} onChange={(value) => setBrandDraft((draft) => ({ ...draft, rulesText: value }))} />
                <TextField label="Banned Phrases" value={brandDraft.bannedText} onChange={(value) => setBrandDraft((draft) => ({ ...draft, bannedText: value }))} />
                <TextField label="Offers" value={brandDraft.offersText} onChange={(value) => setBrandDraft((draft) => ({ ...draft, offersText: value }))} />
                <button
                  type="button"
                  onClick={saveBrand}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-[var(--gold)] px-4 text-sm font-semibold text-[#15110a]"
                >
                  <CheckCircle2 size={17} />
                  Save Brand DNA
                </button>
              </div>
            </section>
            ) : null}

            {view === "research" ? (
            <section id="research" className="surface p-4 md:p-5">
              <PanelHeader
                title="AI Research Engine"
                subtitle="Competitors, trends, keywords, pains, and opportunity gaps."
                icon={<Search className="text-[var(--cyan)]" size={22} />}
                action={<SectionButton section="research" loading={sectionLoading} disabled={!latestCampaign} onClick={regenerateSection} />}
              />
              <IntelligenceList title="Competitors" items={latestCampaign?.research.competitors} />
              <IntelligenceList title="Trends" items={latestCampaign?.research.trends} />
              <IntelligenceList title="Keywords" items={latestCampaign?.research.keywords} compact />
              <IntelligenceList title="Audience Pains" items={latestCampaign?.research.audiencePainPoints} />
              <IntelligenceList title="Opportunity Gaps" items={latestCampaign?.research.opportunityGaps} />
            </section>
            ) : null}
          </div>
          ) : null}

          {view === "growth" || view === "revenue" ? (
          <div className="grid gap-5 px-4 py-5 md:px-6">
            {view === "growth" ? (
            <section id="growth" className="surface p-4 md:p-5">
              <PanelHeader
                title="AI Growth Engine"
                subtitle="Daily recommendations for what to publish, when, where, and why."
                icon={<TrendingUp className="text-[var(--mint)]" size={22} />}
                action={<SectionButton section="growth" loading={sectionLoading} disabled={!latestCampaign} onClick={regenerateSection} />}
              />
              <div className="space-y-3">
                {(latestCampaign?.growth || []).map((item) => (
                  <div key={item.id} className="rounded-md border border-[var(--line)] bg-[#0d0f12] p-3">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <p className="text-sm font-medium">{item.channel}</p>
                      <span className="rounded-md border border-[var(--line)] px-2 py-1 text-xs capitalize text-[var(--mint)]">{item.priority}</span>
                    </div>
                    <p className="text-sm leading-6 text-[#e9edf2]">{item.action}</p>
                    <div className="mt-2 grid gap-2 text-xs text-[var(--muted)] sm:grid-cols-2">
                      <span>{item.bestTime}</span>
                      <span>{item.expectedLift}</span>
                    </div>
                    <p className="mt-2 text-xs leading-5 text-[var(--muted)]">{item.reason}</p>
                  </div>
                ))}
              </div>
            </section>
            ) : null}

            {view === "revenue" ? (
            <section id="revenue" className="surface p-4 md:p-5">
              <PanelHeader
                title="Revenue Engine"
                subtitle="Offer, upsell, subscription, course, ebook, and launch ideas."
                icon={<BadgeDollarSign className="text-[var(--gold)]" size={22} />}
                action={<SectionButton section="revenue" loading={sectionLoading} disabled={!latestCampaign} onClick={regenerateSection} />}
              />
              <div className="space-y-3">
                {(latestCampaign?.revenue || []).map((item) => (
                  <div key={item.id} className="rounded-md border border-[var(--line)] bg-[#0d0f12] p-3">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <p className="text-sm font-medium">{item.title}</p>
                      <span className="rounded-md border border-[var(--line)] px-2 py-1 text-xs capitalize text-[var(--gold)]">{item.type}</span>
                    </div>
                    <p className="text-sm leading-6 text-[#e9edf2]">{item.promise}</p>
                    <p className="mt-2 text-xs text-[var(--muted)]">{item.priceAnchor}</p>
                    <p className="mt-2 text-xs leading-5 text-[var(--muted)]">{item.nextStep}</p>
                  </div>
                ))}
              </div>
            </section>
            ) : null}
          </div>
          ) : null}

          {view === "approvals" || view === "revenue" ? (
          <div className="grid gap-5 px-4 pb-8 md:px-6">
            {view === "approvals" ? (
            <section id="approvals" className="surface p-4 md:p-5">
              <PanelHeader title="Team Approval Workflow" subtitle="Review, approve, request changes, and keep every campaign auditable." icon={<Users className="text-[var(--violet)]" size={22} />} />
              <div className="space-y-2">
                {(latestCampaign?.approvals || []).map((approval) => (
                  <div key={approval.id} className="rounded-md border border-[var(--line)] bg-[#0d0f12] p-3">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-sm font-medium">{approval.title}</p>
                        <p className="mt-1 text-xs text-[var(--muted)]">Reviewer: {approval.reviewer} · {approval.note}</p>
                      </div>
                      <div className="flex gap-2">
                        <span className="inline-flex h-9 items-center rounded-md border border-[var(--line)] px-2 text-xs capitalize text-[var(--muted)]">
                          {approval.status.replace("_", " ")}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateApproval(approval.id, "approved")}
                          className="inline-flex size-9 items-center justify-center rounded-md border border-[#315a3f] text-[#9af0bd]"
                          aria-label={`Approve ${approval.title}`}
                          title="Approve"
                        >
                          <CheckCircle2 size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => updateApproval(approval.id, "changes_requested")}
                          className="inline-flex size-9 items-center justify-center rounded-md border border-[#674138] text-[#ffb5a7]"
                          aria-label={`Request changes for ${approval.title}`}
                          title="Request changes"
                        >
                          <PenLine size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
            ) : null}

            {view === "revenue" ? (
            <section id="enterprise" className="surface p-4 md:p-5">
              <PanelHeader title="Enterprise, Billing, and API" subtitle="Multi-tenant workspace controls, white label settings, API readiness, email, and subscriptions." icon={<Shield className="text-[var(--coral)]" size={22} />} />
              <div className="mb-4 grid gap-3 md:grid-cols-2">
                {state.team.map((member) => (
                  <div key={member.id} className="rounded-md border border-[var(--line)] bg-[#0d0f12] p-3">
                    <p className="text-sm font-medium">{member.name}</p>
                    <p className="mt-1 text-xs text-[var(--muted)]">{member.email}</p>
                    <p className="mt-2 text-xs capitalize text-[var(--gold)]">{member.role}</p>
                  </div>
                ))}
              </div>

              <div className="mb-4 grid gap-3 md:grid-cols-4">
                <EnterpriseFlag icon={<Globe2 size={16} />} label="White label" value={state.settings.whiteLabelDomain || "Domain ready"} />
                <EnterpriseFlag icon={<Radio size={16} />} label="API access" value={state.settings.apiAccessEnabled ? "Enabled" : "Disabled"} />
                <EnterpriseFlag icon={<Database size={16} />} label="Persistence" value={persistenceLabel(persistenceMode)} />
                <EnterpriseFlag icon={<CreditCard size={16} />} label="Plan" value={`${plans[state.subscription.plan].name} · ${state.subscription.status.replace("_", " ")}`} />
              </div>

              <div className="mb-4 rounded-md border border-[var(--line)] bg-[#0d0f12] p-3">
                <p className="mb-2 text-sm font-medium">Send Newsletter Draft</p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    value={emailRecipient}
                    onChange={(event) => setEmailRecipient(event.target.value)}
                    className="h-10 min-w-0 flex-1 rounded-md border border-[var(--line)] bg-[#090b0e] px-3 text-sm"
                  />
                  <button
                    type="button"
                    onClick={sendNewsletter}
                    disabled={!latestCampaign}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-[var(--line)] px-3 text-sm text-[var(--ink)] disabled:opacity-50"
                    title="Send newsletter draft"
                  >
                    <Send size={16} />
                    Send
                  </button>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                {(Object.keys(plans) as PlanId[]).map((planId) => (
                  <div key={planId} className="rounded-md border border-[var(--line)] bg-[#0d0f12] p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <p className="text-sm font-medium">{plans[planId].name}</p>
                      <p className="mono-number text-sm text-[var(--gold)]">${plans[planId].price}/mo</p>
                    </div>
                    <p className="text-xs text-[var(--muted)]">{plans[planId].seats} seats · {plans[planId].campaigns} campaigns</p>
                    <button
                      type="button"
                      onClick={() => checkout(planId)}
                      className="mt-3 inline-flex h-9 w-full items-center justify-center gap-2 rounded-md border border-[var(--line)] px-3 text-sm"
                    >
                      <CreditCard size={15} />
                      Checkout
                    </button>
                  </div>
                ))}
              </div>
            </section>
            ) : null}
          </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-md border border-[var(--line)] bg-[#101216] px-3 py-2">
      <p className="mono-number text-base font-semibold">{value}</p>
      <p className="text-xs text-[var(--muted)]">{label}</p>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-md border border-[var(--line)] bg-[#0d0f12] p-3">
      <p className="mono-number text-lg font-semibold">{value}</p>
      <p className="mt-1 text-xs text-[var(--muted)]">{label}</p>
    </div>
  );
}

function SectionButton({
  section,
  loading,
  disabled,
  onClick
}: {
  section: GenerationSection;
  loading: GenerationSection | null;
  disabled?: boolean;
  onClick: (section: GenerationSection) => void;
}) {
  const isLoading = loading === section;
  return (
    <button
      type="button"
      onClick={() => onClick(section)}
      disabled={disabled || Boolean(loading)}
      className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-[var(--line)] px-3 text-sm text-[var(--muted)] disabled:cursor-not-allowed disabled:opacity-50"
      title={`Regenerate ${section}`}
    >
      {isLoading ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />}
      Regenerate
    </button>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs uppercase tracking-[0.18em] text-[var(--muted)]">{label}</span>
      <input value={value} onChange={(event) => onChange(event.target.value)} className="h-10 w-full rounded-md border border-[var(--line)] bg-[#0d0f12] px-3 text-sm" />
    </label>
  );
}

function TextField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs uppercase tracking-[0.18em] text-[var(--muted)]">{label}</span>
      <textarea value={value} onChange={(event) => onChange(event.target.value)} className="min-h-[84px] w-full rounded-md border border-[var(--line)] bg-[#0d0f12] p-3 text-sm leading-6" />
    </label>
  );
}

function PanelHeader({ title, subtitle, icon, action }: { title: string; subtitle: string; icon: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="text-sm text-[var(--muted)]">{subtitle}</p>
      </div>
      <div className="flex items-center gap-2">
        {action}
        {icon}
      </div>
    </div>
  );
}

function IntelligenceList({ title, items, compact = false }: { title: string; items?: string[]; compact?: boolean }) {
  return (
    <div className="mb-4">
      <p className="mb-2 text-xs uppercase tracking-[0.18em] text-[var(--muted)]">{title}</p>
      <div className={compact ? "flex flex-wrap gap-2" : "space-y-2"}>
        {(items || []).map((item) => (
          <p key={item} className="rounded-md border border-[var(--line)] bg-[#0d0f12] px-3 py-2 text-sm leading-5 text-[#e9edf2]">
            {item}
          </p>
        ))}
        {!items?.length ? <p className="rounded-md border border-[var(--line)] bg-[#0d0f12] px-3 py-2 text-sm text-[var(--muted)]">Generate a campaign to populate this engine.</p> : null}
      </div>
    </div>
  );
}

function EnterpriseFlag({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-md border border-[var(--line)] bg-[#0d0f12] p-3">
      <div className="mb-2 flex items-center gap-2 text-[var(--gold)]">{icon}<span className="text-xs uppercase tracking-[0.18em] text-[var(--muted)]">{label}</span></div>
      <p className="text-sm">{value}</p>
    </div>
  );
}
