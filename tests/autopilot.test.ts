import { describe, expect, it } from "vitest";
import { generateAutopilotBrief } from "@/lib/autopilot";
import { generateCampaign } from "@/lib/content-engine";
import { emptyWorkspaceState } from "@/lib/defaults";

describe("Autopilot strategy brief", () => {
  it("produces a useful no-key brief before the first campaign", () => {
    const brief = generateAutopilotBrief(emptyWorkspaceState, "demo-memory");

    expect(brief.stage).toBe("Source ready");
    expect(brief.demoMode).toBe("Public-safe ephemeral demo");
    expect(brief.nextMoves).toHaveLength(3);
    expect(brief.risks.some((risk) => risk.id === "risk-empty")).toBe(true);
  });

  it("scores a generated campaign and exposes channel mix", () => {
    const campaign = generateCampaign({
      workspaceId: emptyWorkspaceState.workspaceId,
      sourceType: "idea",
      source: "Turn one customer insight into a complete content and revenue operating system."
    });
    const brief = generateAutopilotBrief(
      {
        ...emptyWorkspaceState,
        campaigns: [campaign]
      },
      "local-file"
    );

    expect(brief.score).toBeGreaterThan(70);
    expect(brief.stage).toBe("Review sprint");
    expect(brief.channelMix.length).toBeGreaterThan(0);
    expect(brief.revenueLever).toContain("$1,500-$5,000");
  });
});
