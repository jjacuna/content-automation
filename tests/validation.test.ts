import { describe, expect, it } from "vitest";
import { approvalSchema, brandDNASchema, generateInputSchema, workspaceSettingsSchema } from "@/lib/validation";

describe("API validation schemas", () => {
  it("accepts a valid generation request and defaults the workspace", () => {
    const parsed = generateInputSchema.parse({
      sourceType: "idea",
      source: "Create a full content operating system from one source input."
    });

    expect(parsed.workspaceId).toBe("demo-workspace");
    expect(parsed.sourceType).toBe("idea");
  });

  it("rejects weak generation input", () => {
    expect(() => generateInputSchema.parse({ sourceType: "idea", source: "short" })).toThrow();
  });

  it("normalizes comma-separated Brand DNA fields", () => {
    const parsed = brandDNASchema.parse({
      voice: "premium, direct, useful",
      values: "speed, taste, trust",
      audience: "creators and content teams",
      positioning: "AI operating system for content teams",
      proofPoints: "calendar, approvals, analytics",
      contentRules: "be specific, show proof",
      bannedPhrases: "game changer, unlock potential",
      offers: "growth sprint, audit"
    });

    expect(parsed.values).toEqual(["speed", "taste", "trust"]);
    expect(parsed.offers).toEqual(["growth sprint", "audit"]);
  });

  it("validates approval and white-label settings updates", () => {
    expect(approvalSchema.parse({ approvalId: "approval-1", status: "approved", note: "Ready" }).status).toBe("approved");
    expect(
      workspaceSettingsSchema.parse({
        brandName: "Studio OS",
        accentColor: "#D7B56D",
        whiteLabelDomain: "app.studio.test",
        apiAccessEnabled: true,
        plan: "growth"
      }).whiteLabelDomain
    ).toBe("app.studio.test");
  });
});
