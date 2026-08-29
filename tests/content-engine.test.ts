import { describe, expect, it } from "vitest";
import { assetCatalog, generateCampaign, normalizeBrandDNA } from "@/lib/content-engine";
import { defaultBrandDNA } from "@/lib/defaults";
import { regenerateCampaignSection } from "@/lib/section-generation";

describe("Content Engine OS generation", () => {
  it("generates the complete twin, content, business, research, calendar, approval, analytics, and revenue bundle", () => {
    const campaign = generateCampaign({
      sourceType: "idea",
      source: "Turn one source idea into a complete creator digital twin operating system.",
      audience: "creators and lean content teams",
      offer: "book a digital twin buildout sprint"
    });

    expect(campaign.assets).toHaveLength(assetCatalog.length);
    expect(campaign.calendar).toHaveLength(30);
    expect(campaign.approvals.length).toBeGreaterThan(0);
    expect(campaign.research.competitors.length).toBeGreaterThanOrEqual(8);
    expect(campaign.growth).toHaveLength(4);
    expect(campaign.revenue.length).toBeGreaterThanOrEqual(5);
    expect(campaign.digitalTwin.avatarModes.length).toBeGreaterThanOrEqual(6);
    expect(campaign.digitalTwin.voice.consentRequired).toBe(true);
    expect(campaign.digitalTwin.trustControls.length).toBeGreaterThanOrEqual(4);
    expect(campaign.digitalTwin.simulations.length).toBeGreaterThanOrEqual(3);
    expect(campaign.analytics.assetsGenerated).toBe(assetCatalog.length);
  });

  it("includes every requested content and digital twin generator as a first-class output", () => {
    const campaign = generateCampaign({
      sourceType: "transcript",
      source: "A founder explains how one idea can become avatar, voice, blog, social, video, email, lead magnet, ebook, and CRM follow-up assets."
    });

    const types = new Set(campaign.assets.map((asset) => asset.type));

    expect(types.has("blog_article")).toBe(true);
    expect(types.has("linkedin_post")).toBe(true);
    expect(types.has("x_thread")).toBe(true);
    expect(types.has("facebook_post")).toBe(true);
    expect(types.has("instagram_caption")).toBe(true);
    expect(types.has("tiktok_script")).toBe(true);
    expect(types.has("youtube_video")).toBe(true);
    expect(types.has("email_newsletter")).toBe(true);
    expect(types.has("ebook_chapter")).toBe(true);
    expect(types.has("lead_magnet")).toBe(true);
    expect(types.has("crm_follow_up")).toBe(true);
    expect(types.has("digital_twin_profile")).toBe(true);
    expect(types.has("avatar_prompt")).toBe(true);
    expect(types.has("voice_clone_script")).toBe(true);
    expect(types.has("video_scene_pack")).toBe(true);
    expect(types.has("sales_avatar_script")).toBe(true);
    expect(types.has("educator_lesson")).toBe(true);
    expect(types.has("customer_success_qa")).toBe(true);
    expect(types.has("community_manager_reply")).toBe(true);
    expect(types.has("social_autopilot_plan")).toBe(true);
  });

  it("normalizes incomplete Brand DNA without losing production defaults", () => {
    const brand = normalizeBrandDNA({
      voice: "specific, calm, premium",
      values: ["quality"],
      audience: "B2B founders",
      positioning: "AI content operations for growth teams"
    });

    expect(brand.voice).toBe("specific, calm, premium");
    expect(brand.values).toEqual(["quality"]);
    expect(brand.proofPoints.length).toBeGreaterThan(0);
    expect(brand.contentRules.length).toBeGreaterThan(0);
    expect(brand.offers.length).toBeGreaterThan(0);
  });

  it("regenerates one section without discarding approval decisions", () => {
    const campaign = generateCampaign({
      sourceType: "idea",
      source: "Build a route-based content engine where every section can refresh independently."
    });
    const approved = {
      ...campaign,
      approvals: campaign.approvals.map((approval, index) => (index === 0 ? { ...approval, status: "approved" as const, note: "Approved already." } : approval)),
      assets: campaign.assets.map((asset, index) => (index === 0 ? { ...asset, status: "approved" as const } : asset))
    };

    const regenerated = regenerateCampaignSection(approved, "content", defaultBrandDNA);

    expect(regenerated.research).toEqual(approved.research);
    expect(regenerated.revenue).toEqual(approved.revenue);
    expect(regenerated.approvals[0].status).toBe("approved");
    expect(regenerated.assets[0].status).toBe("approved");
    expect(regenerated.analytics.assetsGenerated).toBe(assetCatalog.length);
  });
});
