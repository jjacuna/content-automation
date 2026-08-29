import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("Supabase schema", () => {
  it("declares every table used by the workspace data adapter", () => {
    const schema = readFileSync("supabase/schema.sql", "utf8");
    const requiredTables = [
      "workspaces",
      "workspace_members",
      "campaigns",
      "approval_items",
      "content_assets",
      "publication_calendar",
      "campaign_sections",
      "usage_events",
      "outbox_messages",
      "api_keys",
      "subscriptions"
    ];

    for (const table of requiredTables) {
      expect(schema).toContain(`create table if not exists public.${table}`);
    }
  });

  it("tracks section state, approval state, and Stripe subscription ownership", () => {
    const schema = readFileSync("supabase/schema.sql", "utf8");

    expect(schema).toContain("section text not null check (section in ('content', 'calendar', 'research', 'growth', 'revenue', 'twin'))");
    expect(schema).toContain("status text not null check (status in ('draft', 'pending', 'approved', 'changes_requested'))");
    expect(schema).toContain("stripe_price_id text");
    expect(schema).toContain("idx_subscriptions_workspace_unique");
  });
});
