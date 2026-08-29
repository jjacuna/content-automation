import type { PlanId } from "@/lib/types";

export const plans: Record<PlanId, { name: string; price: number; env: string; seats: number; campaigns: number; features: string[] }> = {
  creator: {
    name: "Creator",
    price: 49,
    env: "STRIPE_PRICE_CREATOR",
    seats: 1,
    campaigns: 20,
    features: ["Brand DNA", "30-day campaigns", "Research engine", "Revenue ideas"]
  },
  studio: {
    name: "Studio",
    price: 149,
    env: "STRIPE_PRICE_STUDIO",
    seats: 5,
    campaigns: 100,
    features: ["Team approvals", "Shared workspaces", "Email sequences", "Lead magnets"]
  },
  growth: {
    name: "Growth",
    price: 399,
    env: "STRIPE_PRICE_GROWTH",
    seats: 15,
    campaigns: 500,
    features: ["API access", "White label", "Growth recommendations", "Priority generation"]
  },
  enterprise: {
    name: "Enterprise",
    price: 1200,
    env: "STRIPE_PRICE_ENTERPRISE",
    seats: 50,
    campaigns: 5000,
    features: ["Multi-tenancy", "SSO-ready auth", "Custom domains", "Dedicated success"]
  }
};
