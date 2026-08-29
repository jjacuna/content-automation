import { afterEach, describe, expect, it } from "vitest";
import { generateCampaign } from "@/lib/content-engine";
import { getDataPersistenceMode, getWorkspaceState, migrateWorkspaceStateForCurrentProduct, saveCampaign, updateApproval } from "@/lib/data";
import { emptyWorkspaceState } from "@/lib/defaults";

const originalEnv = { ...process.env };

function restoreEnv(): void {
  for (const key of Object.keys(process.env)) {
    if (!(key in originalEnv)) {
      delete process.env[key];
    }
  }
  Object.assign(process.env, originalEnv);
}

function clearHostedEnv(): void {
  delete process.env.VERCEL;
  delete process.env.NETLIFY;
  delete process.env.AWS_LAMBDA_FUNCTION_NAME;
  delete process.env.AWS_EXECUTION_ENV;
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.CONTENT_ENGINE_DATA_MODE;
}

afterEach(() => {
  restoreEnv();
});

describe("workspace persistence mode", () => {
  it("keeps no-key localhost on the local file store", () => {
    clearHostedEnv();

    expect(getDataPersistenceMode()).toBe("local-file");
  });

  it("uses demo memory on hosted runtimes without Supabase", async () => {
    clearHostedEnv();
    process.env.NETLIFY = "true";

    expect(getDataPersistenceMode()).toBe("demo-memory");

    const first = await getWorkspaceState();
    const second = await getWorkspaceState();

    expect(first.workspaceId).toMatch(/^demo-session-/);
    expect(second.workspaceId).toMatch(/^demo-session-/);
    expect(second.workspaceId).not.toBe(first.workspaceId);
  });

  it("prefers Supabase when hosted persistence is configured", () => {
    clearHostedEnv();
    process.env.VERCEL = "1";
    process.env.CONTENT_ENGINE_DATA_MODE = "demo-memory";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key";

    expect(getDataPersistenceMode()).toBe("supabase");
  });

  it("keeps a hosted demo workspace usable across write routes", async () => {
    clearHostedEnv();
    process.env.NETLIFY = "true";

    const initialState = await getWorkspaceState();
    const campaign = generateCampaign({
      workspaceId: initialState.workspaceId,
      sourceType: "idea",
      source: "Turn one practical insight into a complete owned-audience content system."
    });

    const savedState = await saveCampaign(campaign);
    const approvalId = campaign.approvals[0].id;
    const updatedState = await updateApproval(initialState.workspaceId, approvalId, "approved", "Approved for demo.");
    const reloadedState = await getWorkspaceState(initialState.workspaceId);

    expect(savedState.campaigns[0].id).toBe(campaign.id);
    expect(updatedState.campaigns[0].approvals[0].status).toBe("approved");
    expect(reloadedState.campaigns[0].approvals[0].status).toBe("approved");
  });

  it("migrates old product strings out of persisted workspace state", () => {
    const migrated = migrateWorkspaceStateForCurrentProduct({
      ...emptyWorkspaceState,
      workspaceName: "NINJA AVATAR AI",
      settings: {
        ...emptyWorkspaceState.settings,
        brandName: "NINJA AVATAR AI",
        whiteLabelDomain: "ninjaavatar.local"
      },
      team: [
        {
          id: "tm-founder",
          name: "Founder",
          role: "owner",
          email: "founder@ninjaavatar.ai"
        }
      ],
      campaigns: [
        {
          ...generateCampaign({
            sourceType: "idea",
            source: "NINJA AVATAR AI should become ContentEngine OS."
          }),
          assets: [
            {
              ...generateCampaign({
                sourceType: "idea",
                source: "placeholder"
              }).assets[0],
              body: "NINJA AVATAR AI uses Ninja Avatar at ninjaavatar.ai."
            }
          ]
        }
      ]
    });

    const serialized = JSON.stringify(migrated);
    expect(migrated.workspaceName).toBe("Content Engine OS");
    expect(migrated.settings.whiteLabelDomain).toBe("contentengineos.local");
    expect(serialized).not.toContain("NINJA AVATAR AI");
    expect(serialized).not.toContain("Ninja Avatar");
    expect(serialized).not.toContain("ninjaavatar.ai");
    expect(serialized).not.toContain("ContentEngine OS");
  });
});
