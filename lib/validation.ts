import { z } from "zod";
import { sourceTypes } from "@/lib/types";

const commaSeparated = z
  .union([z.string(), z.array(z.string())])
  .transform((value) =>
    Array.isArray(value)
      ? value.map((item) => item.trim()).filter(Boolean)
      : value
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean)
  );

export const generateInputSchema = z.object({
  workspaceId: z.string().min(1).optional().default("demo-workspace"),
  sourceType: z.enum(sourceTypes),
  source: z.string().min(8, "Give the engine at least one clear sentence."),
  sourceUrl: z.string().url().optional().or(z.literal("")),
  audience: z.string().optional(),
  offer: z.string().optional()
});

export const brandDNASchema = z.object({
  workspaceId: z.string().min(1).optional().default("demo-workspace"),
  voice: z.string().min(8),
  values: commaSeparated,
  audience: z.string().min(8),
  positioning: z.string().min(8),
  proofPoints: commaSeparated,
  contentRules: commaSeparated,
  bannedPhrases: commaSeparated,
  offers: commaSeparated
});

export const approvalSchema = z.object({
  workspaceId: z.string().min(1).default("demo-workspace"),
  approvalId: z.string().min(1),
  status: z.enum(["draft", "approved", "changes_requested"]),
  note: z.string().min(1).default("Reviewed.")
});

export const emailSchema = z.object({
  workspaceId: z.string().min(1).default("demo-workspace"),
  to: z.string().email(),
  subject: z.string().min(3),
  body: z.string().min(8)
});

export const workspaceSettingsSchema = z.object({
  workspaceId: z.string().min(1).default("demo-workspace"),
  brandName: z.string().min(2),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  whiteLabelDomain: z.string().optional().default(""),
  apiAccessEnabled: z.boolean().default(true),
  plan: z.enum(["creator", "studio", "growth", "enterprise"])
});
