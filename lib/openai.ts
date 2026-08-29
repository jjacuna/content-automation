import OpenAI from "openai";
import { generateCampaign } from "@/lib/content-engine";
import { productName } from "@/lib/product";
import type { BrandDNA, Campaign, ContentAsset, GenerateInput } from "@/lib/types";

const campaignUpgradeSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    corePromise: { type: "string" },
    assets: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          title: { type: "string" },
          hook: { type: "string" },
          body: { type: "string" },
          cta: { type: "string" },
          score: { type: "number" }
        }
      }
    }
  }
};

function mergeAiAssets(base: Campaign, aiAssets: Array<Partial<ContentAsset>> | undefined): Campaign {
  if (!aiAssets?.length) {
    return base;
  }

  const assets = base.assets.map((asset, index) => {
    const aiAsset = aiAssets[index];
    if (!aiAsset) return asset;
    return {
      ...asset,
      title: aiAsset.title || asset.title,
      hook: aiAsset.hook || asset.hook,
      body: aiAsset.body || asset.body,
      cta: aiAsset.cta || asset.cta,
      score: Math.max(asset.score, aiAsset.score || asset.score)
    };
  });

  return {
    ...base,
    assets
  };
}

export async function generateOpenAICampaign(input: GenerateInput, brand: BrandDNA): Promise<Campaign | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!isOpenAIEnabled() || !apiKey) {
    return null;
  }

  const base = generateCampaign(input, brand);
  const client = new OpenAI({ apiKey });
  const model = process.env.OPENAI_MODEL || "gpt-5.4-mini";

  const response = await client.responses.create({
    model,
    temperature: 0.55,
    store: false,
    instructions:
      `You are ${productName}. Improve the provided campaign assets with premium, channel-native, conversion-focused copy for a content automation, digital twin, avatar, voice, and revenue operating system. Return only the requested JSON shape. Do not omit any required asset body.`,
    input: JSON.stringify({
      brand,
      input,
      requiredAssetOrder: base.assets.map((asset) => ({ type: asset.type, channel: asset.channel, title: asset.title })),
      baseCampaign: {
        corePromise: base.corePromise,
        assets: base.assets.map((asset) => ({
          type: asset.type,
          title: asset.title,
          hook: asset.hook,
          body: asset.body,
          cta: asset.cta
        }))
      }
    }),
    text: {
      format: {
        type: "json_schema",
        name: "content_engine_campaign_upgrade",
        schema: campaignUpgradeSchema
      }
    }
  });

  const content = response.output_text;
  if (!content) {
    return base;
  }

  try {
    const parsed = JSON.parse(content) as { corePromise?: string; assets?: Array<Partial<ContentAsset>> };
    return {
      ...mergeAiAssets(base, parsed.assets),
      corePromise: parsed.corePromise || base.corePromise
    };
  } catch {
    return base;
  }
}

export function isOpenAIEnabled(): boolean {
  return process.env.OPENAI_DISABLED !== "true" && Boolean(process.env.OPENAI_API_KEY);
}
