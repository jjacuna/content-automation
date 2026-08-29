import { defaultBrandDNA } from "@/lib/defaults";
import { productName } from "@/lib/product";
import type {
  ApprovalItem,
  AssetType,
  BrandDNA,
  CalendarItem,
  Campaign,
  ContentAsset,
  DigitalTwinOperatingSystem,
  GenerateInput,
  GrowthRecommendation,
  ResearchReport,
  RevenueIdea
} from "@/lib/types";

export const assetCatalog: Array<{ type: AssetType; label: string; channel: string; goal: string }> = [
  { type: "blog_article", label: "Blog Article", channel: "Blog", goal: "capture search demand" },
  { type: "linkedin_post", label: "LinkedIn Post", channel: "LinkedIn", goal: "build authority" },
  { type: "x_thread", label: "X Thread", channel: "X", goal: "create sharp distribution" },
  { type: "facebook_post", label: "Facebook Post", channel: "Facebook", goal: "warm the community" },
  { type: "instagram_caption", label: "Instagram Caption", channel: "Instagram", goal: "package the visual hook" },
  { type: "reels_script", label: "Reels Script", channel: "Instagram Reels", goal: "turn the idea into short video" },
  { type: "tiktok_script", label: "TikTok Script", channel: "TikTok", goal: "create fast narrative pull" },
  { type: "youtube_video", label: "YouTube Video", channel: "YouTube", goal: "earn long-form trust" },
  { type: "email_newsletter", label: "Email Newsletter", channel: "Email", goal: "convert attention into relationship" },
  { type: "ebook_chapter", label: "Ebook Chapter", channel: "Ebook", goal: "deepen the intellectual property" },
  { type: "lead_magnet", label: "Lead Magnet", channel: "Lead Capture", goal: "capture qualified demand" },
  { type: "crm_follow_up", label: "CRM Follow-up", channel: "CRM", goal: "move qualified leads to the next action" },
  { type: "sales_letter", label: "Sales Letter", channel: "Sales Page", goal: "turn demand into purchase intent" },
  { type: "landing_page", label: "Landing Page", channel: "Website", goal: "convert the campaign promise" },
  { type: "funnel", label: "Funnel", channel: "Funnel", goal: "sequence the buyer journey" },
  { type: "lead_capture_form", label: "Lead Capture Form", channel: "Form", goal: "grow the owned audience" },
  { type: "email_sequence", label: "Email Sequence", channel: "Email Automation", goal: "nurture and sell" },
  { type: "webinar_outline", label: "Webinar Outline", channel: "Webinar", goal: "teach and convert live" },
  { type: "product_description", label: "Product Description", channel: "Commerce", goal: "clarify the paid offer" },
  { type: "course_module", label: "Course Module", channel: "Course", goal: "package expertise into curriculum" },
  { type: "digital_twin_profile", label: "Digital Twin Profile", channel: "Twin OS", goal: "codify the creator's identity model" },
  { type: "avatar_prompt", label: "Avatar Prompt", channel: "Avatar Studio", goal: "guide realistic avatar generation" },
  { type: "voice_clone_script", label: "Voice Clone Script", channel: "Voice Lab", goal: "capture consented vocal range" },
  { type: "video_scene_pack", label: "Video Scene Pack", channel: "Video Studio", goal: "turn the avatar into video-ready scenes" },
  { type: "sales_avatar_script", label: "Sales Avatar Script", channel: "Sales Avatar", goal: "qualify and convert buyers" },
  { type: "educator_lesson", label: "Educator Lesson", channel: "Educator Avatar", goal: "teach the source idea with clarity" },
  { type: "customer_success_qa", label: "Customer Success Q&A", channel: "Customer Success", goal: "answer product questions consistently" },
  { type: "community_manager_reply", label: "Community Manager Reply", channel: "Community", goal: "keep audience engagement on-brand" },
  { type: "social_autopilot_plan", label: "Social Autopilot Plan", channel: "Social Autopilot", goal: "coordinate daily autonomous publishing" }
];

const calendarChannels = [
  "LinkedIn",
  "X",
  "Email",
  "Instagram",
  "TikTok",
  "YouTube",
  "Blog",
  "Facebook",
  "Lead Capture",
  "Webinar",
  "Twin OS",
  "Avatar Studio",
  "Voice Lab",
  "Video Studio",
  "Sales Avatar",
  "Educator Avatar",
  "Customer Success",
  "Community",
  "Social Autopilot"
];

const bestTimes: Record<string, string> = {
  LinkedIn: "Tue 9:10 AM",
  X: "Mon 11:40 AM",
  Email: "Thu 8:15 AM",
  Instagram: "Wed 12:30 PM",
  TikTok: "Fri 6:20 PM",
  YouTube: "Sun 10:00 AM",
  Blog: "Mon 7:30 AM",
  Facebook: "Thu 5:45 PM",
  "Lead Capture": "Wed 2:00 PM",
  Webinar: "Tue 1:00 PM",
  "Twin OS": "Mon 9:00 AM",
  "Avatar Studio": "Tue 10:30 AM",
  "Voice Lab": "Tue 2:30 PM",
  "Video Studio": "Wed 11:00 AM",
  "Sales Avatar": "Thu 10:00 AM",
  "Educator Avatar": "Fri 9:30 AM",
  "Customer Success": "Mon 3:00 PM",
  Community: "Wed 4:30 PM",
  "Social Autopilot": "Fri 1:15 PM"
};

function clean(value: string | undefined, fallback: string): string {
  const normalized = (value || "").replace(/\s+/g, " ").trim();
  return normalized || fallback;
}

function compact(value: string, max = 220): string {
  if (value.length <= max) {
    return value;
  }
  return `${value.slice(0, max - 1).trim()}...`;
}

function titleCase(value: string): string {
  return clean(value, "Creator Growth System")
    .split(" ")
    .slice(0, 9)
    .map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1).toLowerCase()}`)
    .join(" ");
}

function stableId(prefix: string, seed: string): string {
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) >>> 0;
  }
  return `${prefix}-${hash.toString(36)}`;
}

function score(seed: string, floor = 82): number {
  let total = 0;
  for (const char of seed) {
    total += char.charCodeAt(0);
  }
  return Math.min(99, floor + (total % (100 - floor)));
}

function inferPromise(input: GenerateInput, brand: BrandDNA): string {
  const source = clean(input.source, "Build a repeatable digital twin engine from one idea.");
  const audience = clean(input.audience, brand.audience);
  const offer = clean(input.offer, brand.offers[0] || "a practical next step");
  const verb = input.sourceType === "url" ? "Extract" : input.sourceType === "video" || input.sourceType === "audio" ? "Transform" : "Turn";
  return `${verb} "${compact(source, 86)}" into a 30-day digital twin ecosystem for ${audience}, ending in ${offer}.`;
}

function primaryOffer(input: GenerateInput, brand: BrandDNA): string {
  return clean(input.offer, brand.offers[0] || "book the strategy session");
}

function makeBody(type: AssetType, title: string, promise: string, input: GenerateInput, brand: BrandDNA): string {
  const audience = clean(input.audience, brand.audience);
  const offer = primaryOffer(input, brand);
  const source = compact(clean(input.source, promise), 320);
  const voice = brand.voice;
  const valueLine = brand.values.slice(0, 3).join(", ");
  const proof = brand.proofPoints.slice(0, 3).join("; ");

  const bodies: Record<AssetType, string> = {
    blog_article: `# ${title}\n\nThe fastest way to remove content overwhelm is to stop treating every channel as a separate blank page. Start with one source idea, extract the promise, then adapt the message to each environment.\n\nSource insight: ${source}\n\nFor ${audience}, the practical shift is simple: preserve the point of view, then change the packaging. The blog earns search demand, social posts create discovery, video builds familiarity, and email turns attention into owned audience.\n\nBrand angle: ${brand.positioning}.\n\nProof to emphasize: ${proof}.\n\nNext action: ${offer}.`,
    linkedin_post: `Most teams do not have an idea problem. They have a translation problem.\n\nOne strong idea should not die as a single post.\n\nSource idea: ${source}\n\nTurn it into:\n- a search article\n- a sharp LinkedIn post\n- a short-form script\n- a newsletter\n- a lead magnet\n- a revenue offer\n\nThe brand rule: ${brand.contentRules[0] || "lead with a concrete promise"}.\n\nCTA: ${offer}.`,
    x_thread: `1/ Content overwhelm usually starts when every platform becomes a new blank page.\n\n2/ The better workflow: one source idea, many channel-native assets.\n\n3/ Source: ${compact(source, 180)}\n\n4/ Keep the idea stable. Change the format.\n\n5/ Blog = search. LinkedIn = authority. X = sharp distribution. Email = owned audience. Video = trust.\n\n6/ The goal for ${audience}: ${promise}\n\n7/ CTA: ${offer}.`,
    facebook_post: `A practical publishing system for ${audience}:\n\nStart with one useful idea, then turn it into a complete campaign instead of rewriting from scratch all week.\n\nSource idea: ${source}\n\nUse the same strategic message across community posts, email, video, and a lead capture asset. That keeps the voice ${voice} while still letting each platform feel native.\n\nNext step: ${offer}.`,
    instagram_caption: `One idea can carry your whole month when the system is built correctly.\n\nHook: ${compact(source, 120)}\n\nCarousel flow:\n1. The painful old way\n2. The source idea\n3. The channel map\n4. The brand DNA rule\n5. The revenue path\n\nSave this if you want content to feel lighter and more consistent.\n\nCTA: ${offer}.`,
    reels_script: `0-2s: "Stop starting every post from zero."\n\n3-7s: Show the source idea: ${compact(source, 120)}\n\n8-15s: "This becomes a blog, LinkedIn post, X thread, caption, Reels script, TikTok script, YouTube outline, newsletter, lead magnet, and sales asset."\n\n16-24s: "The point is not more noise. The point is one message moving through the whole ecosystem."\n\n25-30s: "Your next step: ${offer}."`,
    tiktok_script: `Scene 1: Point to the source idea on screen.\nText: "This is not one post. This is 30 days."\n\nScene 2: Rapid cuts through blog, social, video, email, and lead magnet outputs.\n\nVoiceover: "${compact(source, 150)}"\n\nScene 3: Explain the rule: "Extract the promise once. Adapt the packaging by channel."\n\nScene 4: Close with: "${offer}."`,
    youtube_video: `Title: How One Idea Becomes a Digital Twin Content Engine\n\nCold open: Content overwhelm is not a creativity failure. It is a system failure.\n\nSetup: Today we turn this source into a complete ecosystem: ${source}\n\nChapter 1: Extract the core promise for ${audience}.\nChapter 2: Map the idea to search, social, video, email, avatar, voice, and lead capture.\nChapter 3: Use Brand DNA to preserve voice, values, positioning, proof, consent, and trust controls.\nChapter 4: Add the revenue layer so attention can become income.\n\nClose: Create once, review once, distribute with intention.\nCTA: ${offer}.`,
    email_newsletter: `Subject: Your next 30 days can start with one idea\n\nHey,\n\nThe old workflow asks you to wake up every day and answer, "What do I post today?"\n\nThe better workflow starts here:\n${source}\n\nFrom that source, we can build the full month: authority posts, short-form scripts, search content, a newsletter, a lead magnet, and an offer path.\n\nThe brand filter is ${valueLine}. That is how speed stays tasteful.\n\nNext step: ${offer}.`,
    ebook_chapter: `Chapter: The Digital Twin Ecosystem Principle\n\nA creator business becomes calmer when content, teaching, sales, and support stop being a daily panic and become an operating system.\n\nThe source idea is: ${source}\n\nThe principle is simple: every strong idea deserves four lives. First, it should teach. Second, it should distribute. Third, it should convert. Fourth, it should train the approved digital twin.\n\nFor ${audience}, this means the original idea becomes long-form trust, short-form discovery, email relationship, avatar scripts, safe customer answers, and a concrete revenue path.\n\nImplementation rule: ${brand.contentRules[1] || "write in the brand voice before optimizing for the channel"}.\n\nOffer path: ${offer}.`,
    lead_magnet: `Lead Magnet: The One-Idea Digital Twin Checklist\n\nPromise: ${promise}\n\nChecklist:\n[ ] Capture the source idea\n[ ] Name the audience pain\n[ ] Extract the promise\n[ ] Pick the primary CTA\n[ ] Draft the search article\n[ ] Draft authority posts\n[ ] Draft avatar video scripts\n[ ] Draft the consented voice capture script\n[ ] Draft the newsletter\n[ ] Build the lead capture asset\n[ ] Add a revenue next step\n[ ] Route assets through approval\n[ ] Schedule the 30-day calendar\n\nCTA: ${offer}.`,
    crm_follow_up: `CRM Follow-up Playbook\n\nTrigger: New lead engages with the campaign, downloads the lead magnet, replies to a post, or clicks the offer.\n\nSegment: ${audience}\n\nDay 0:\nSubject: Here is the next step\nBody: Thanks for engaging with the campaign. The core idea was: ${compact(source, 180)}. Start with the checklist, then reply with the content bottleneck that slows you down most.\n\nDay 2:\nSubject: The missing system\nBody: Most teams do not need random output. They need a repeatable operating system that turns one source into content, lead capture, and revenue assets.\n\nDay 5:\nSubject: Want this mapped to your brand?\nBody: If you want the same workflow built around your voice, audience, proof, and offer, the next step is ${offer}.\n\nSales note:\nPrioritize leads who mention consistency, team approvals, revenue tracking, or multi-channel publishing.`,
    sales_letter: `Headline: Turn One Idea Into Your Content Engine\n\nYou should never have to wonder how to create, teach, sell, or answer questions when you are offline.\n\nThe problem is not your discipline. It is the blank-page workflow. ${productName} turns one source into a complete ecosystem: avatar scripts, voice capture, videos, posts, newsletters, lead magnets, landing pages, funnels, and offers.\n\nFor ${audience}, the result is less overwhelm and more consistent demand creation.\n\nWhy now: attention is fragmented, but your brand voice should not be.\n\nProof: ${proof}.\n\nCTA: ${offer}.`,
    landing_page: `Hero: ${promise}\n\nSubhead: ${productName} turns one source input into a content automation operating system: avatar modes, consented voice workflows, video scenes, channel-native content, research, growth recommendations, revenue assets, and approvals.\n\nSections:\n- Source input: idea, video, audio, transcript, blog, or URL\n- Brand DNA: voice, values, audience, positioning, proof\n- Twin OS: avatar, voice, video, simulation, and trust controls\n- Output engine: content, business assets, research, growth, revenue\n- Workflow: draft, review, approve, schedule, learn\n\nPrimary CTA: ${offer}.\nSecondary CTA: See the 30-day plan.`,
    funnel: `Funnel Map\n\n1. Awareness: publish the strongest LinkedIn, X, Instagram, TikTok, and YouTube angles.\n2. Capture: send traffic to the lead magnet built from the source idea.\n3. Nurture: deliver the email sequence with proof, objections, and transformation.\n4. Conversion: route warm readers to the sales letter or webinar.\n5. Expansion: offer the upsell, subscription, course, or ebook.\n\nOperating principle: ${brand.contentRules[2] || "turn attention into owned audience capture"}.\n\nPrimary offer: ${offer}.`,
    lead_capture_form: `Form Title: Get the Digital Twin Content Plan\n\nFields:\n- Work email\n- Primary platform\n- Biggest content bottleneck\n- Monthly content goal\n- Digital twin use case\n\nConfirmation message: "Your digital twin content checklist is on the way. Start with the source idea, then follow the avatar, voice, channel, and offer map."\n\nHidden routing tags:\nsource_type=${input.sourceType}\naudience=${audience}\noffer=${offer}`,
    email_sequence: `Email 1: Deliver the resource\nSubject: Your 30-day content system\nBody: Here is the operating plan. Start with the source idea: ${compact(source, 180)}\n\nEmail 2: Reframe the problem\nSubject: The problem is not ideas\nBody: You need a translation system across channels, approvals, and offers.\n\nEmail 3: Show the workflow\nSubject: Create once, distribute with taste\nBody: Brand DNA keeps the content consistent while each channel gets native packaging.\n\nEmail 4: Convert\nSubject: Want this built around your brand?\nBody: The next step is ${offer}.`,
    webinar_outline: `Webinar: One Idea to 30 Days of Content\n\nPromise: ${promise}\n\nAgenda:\n1. Why content overwhelm is a workflow problem\n2. How to extract the core promise from any source\n3. How Brand DNA protects voice and taste\n4. How to map the idea to every major channel\n5. How to attach lead capture and revenue assets\n6. Live teardown: build the calendar\n\nClose: ${offer}.`,
    product_description: `Product: ${productName} Buildout Sprint\n\nFor ${audience} who want consistent publishing, teaching, selling, and customer communication without the daily blank page.\n\nWhat it does: turns one source idea into digital twin assets, avatar prompts, voice scripts, video scenes, content assets, business assets, research, growth recommendations, revenue ideas, approvals, and a 30-day calendar.\n\nVoice: ${voice}.\n\nBest for: teams that value ${valueLine}.\n\nCTA: ${offer}.`,
    course_module: `Course Module: Build Your Digital Twin Engine\n\nLearning outcome: Students can turn one source idea into a complete 30-day twin ecosystem.\n\nLessons:\n1. Capture the source idea\n2. Extract promise, audience, proof, and CTA\n3. Write from Brand DNA\n4. Adapt by channel, avatar, and voice\n5. Build lead capture\n6. Add the revenue engine\n7. Add consent and trust controls\n8. Review, approve, and schedule\n\nAssignment: Create a campaign from this source: ${compact(source, 160)}`,
    digital_twin_profile: `Digital Twin Profile\n\nIdentity promise: ${promise}\n\nAudience served: ${audience}\n\nPersonality model: ${voice}. The twin should be useful before it is flashy: specific, grounded, commercially aware, and careful with claims.\n\nKnowledge spine:\n- Source insight: ${source}\n- Positioning: ${brand.positioning}\n- Proof: ${proof}\n- Values: ${valueLine}\n\nOperating rules:\n${brand.contentRules.map((rule) => `- ${rule}`).join("\n")}\n\nDo not say:\n${brand.bannedPhrases.map((phrase) => `- ${phrase}`).join("\n")}\n\nPrimary commercial next step: ${offer}.`,
    avatar_prompt: `Avatar Studio Prompt\n\nCreate a premium AI presenter avatar for ${audience}.\n\nVisual direction:\n- Confident creator-operator, warm but not theatrical\n- Studio lighting, clean background, face clearly visible\n- Wardrobe: modern business casual with one brand-color accent\n- Expression: attentive, credible, lightly energetic\n\nBehavior:\n- Speaks in a ${voice} style\n- Uses hand gestures only to emphasize key transitions\n- Pauses before the CTA so the viewer can absorb the promise\n\nScene brief: introduce the campaign promise, explain why the source idea matters, then invite the viewer to ${offer}.`,
    voice_clone_script: `Consented Voice Clone Capture Script\n\nConsent line:\n"I confirm this recording is my own voice and I authorize this workspace to create a synthetic voice model for approved business content only."\n\nNeutral read:\n${compact(source, 220)}\n\nEnergetic read:\n"Here is the practical shift: one sharp idea can become a full content, education, and sales system when the voice, proof, and offer stay consistent."\n\nEmpathetic read:\n"I know the blank page gets heavy. The goal is not to sound robotic. The goal is to preserve the way you teach, sell, and explain your work when you are not in the room."\n\nCTA read:\n"If you want this mapped to your brand, the next step is ${offer}."\n\nQuality checklist: low background noise, full sentences, natural pacing, no impersonation, explicit consent retained.`,
    video_scene_pack: `Video Scene Pack\n\nScene 1 - Founder POV\nHook: "This is not one post. This is your digital twin learning how you teach and sell."\nVisual: creator avatar close-up, source idea over shoulder.\n\nScene 2 - Teaching Moment\nExplain: ${compact(promise, 180)}\nVisual: split screen with source input becoming content, voice, avatar, and sales scripts.\n\nScene 3 - Proof Layer\nSay: "${proof || "The system keeps the message consistent across channels."}"\nVisual: calendar, approvals, and audience replies.\n\nScene 4 - CTA\nSay: "${offer}"\nVisual: clear next-step button and trust note about consented avatar and voice use.`,
    sales_avatar_script: `Sales Avatar Script\n\nOpening:\n"Before I recommend anything, I want to understand what you are trying to scale: attention, trust, education, or sales conversations."\n\nQualify:\n1. Who is the buyer or learner you serve most often?\n2. What question do you answer repeatedly?\n3. Where does your current content fail to convert?\n4. What would make ${offer} clearly worth it?\n\nValue explanation:\n${promise}\n\nObjection handling:\n- If they fear generic AI: explain Brand DNA and approval rules.\n- If they fear misuse: explain consent, audit logs, and escalation.\n- If they need proof: show the generated calendar, lead magnet, and sales letter.\n\nClose:\n"Based on what you shared, the next practical step is ${offer}."`,
    educator_lesson: `Educator Avatar Lesson\n\nLesson title: Teach Your Digital Twin the Source Idea\n\nLearning outcome: the learner can explain the core promise in their own words and convert it into one reusable teaching asset.\n\nStep 1: State the idea plainly.\n${source}\n\nStep 2: Translate it for ${audience}.\n\nStep 3: Demonstrate the workflow: content, video, email, lead magnet, offer.\n\nStep 4: Ask the learner to record a 90-second explanation in their own voice.\n\nAssessment: the explanation must include a promise, proof, one example, and a next action.`,
    customer_success_qa: `Customer Success Avatar Q&A\n\nQ: What does this platform actually create?\nA: It builds a campaign, calendar, content assets, business assets, avatar scripts, voice capture prompts, research, growth moves, and revenue paths from one source idea.\n\nQ: Does it clone a voice without consent?\nA: No. Voice workflows require explicit consent, approved source audio, and business-use boundaries.\n\nQ: Can it answer customer questions as me?\nA: It can draft on-brand responses from Brand DNA, source context, and approved knowledge. Sensitive or unsupported questions should escalate to a human.\n\nQ: What is the first useful outcome?\nA: ${promise}\n\nQ: What should I do next?\nA: ${offer}.`,
    community_manager_reply: `Community Manager Reply System\n\nTone: ${voice}\n\nReply patterns:\n- Curious commenter: "Good question. The key is to start with the promise, then adapt the packaging by channel."\n- Skeptical commenter: "Fair pushback. The system still needs human approval; the advantage is consistency and speed, not removing judgment."\n- Buyer-intent commenter: "If your bottleneck is consistent publishing, ${offer} is the clean next step."\n- Support question: "I can help with the workflow. For account, billing, or sensitive data, I will route you to the team."\n\nNever use:\n${brand.bannedPhrases.map((phrase) => `- ${phrase}`).join("\n")}`,
    social_autopilot_plan: `Social Autopilot Plan\n\nMission: distribute ${compact(promise, 160)} without losing voice consistency.\n\nDaily loop:\n1. Publish one authority asset.\n2. Convert the strongest reply into a follow-up post.\n3. Route warm attention to the lead magnet or offer.\n4. Log objections for the sales avatar.\n5. Update the knowledge base only after human approval.\n\nChannels: LinkedIn, X, Instagram, TikTok, YouTube, Email, Community.\n\nAutonomy boundary: the system can draft, recommend, schedule, and respond to low-risk comments. It must request approval for claims, pricing, legal, medical, financial, or identity-sensitive content.\n\nPrimary CTA: ${offer}.`
  };

  return bodies[type];
}

function makeAsset(definition: (typeof assetCatalog)[number], index: number, input: GenerateInput, brand: BrandDNA, promise: string): ContentAsset {
  const sourceTitle = titleCase(input.source);
  const title = `${definition.label}: ${sourceTitle}`;
  const hook = `${promise.split(".")[0]}.`;
  const body = makeBody(definition.type, title, promise, input, brand);

  return {
    id: stableId("asset", `${definition.type}:${input.source}:${brand.updatedAt}`),
    type: definition.type,
    channel: definition.channel,
    title,
    hook,
    body,
    cta: primaryOffer(input, brand),
    goal: definition.goal,
    score: score(`${definition.type}:${body}`),
    status: "draft",
    owner: index % 3 === 0 ? "Editorial Lead" : index % 3 === 1 ? "Growth Lead" : "Founder",
    dueDay: Math.min(30, index + 1),
    estimatedMinutes: 8 + (index % 6) * 4
  };
}

export function generateResearchReport(input: GenerateInput, brand: BrandDNA): ResearchReport {
  const audience = clean(input.audience, brand.audience);
  const source = compact(clean(input.source, brand.positioning), 140);
  return {
    competitors: [
      "ElevenLabs-style consented voice cloning and conversational voice agents",
      "HeyGen-style realtime avatars with strong identity consistency",
      "Synthesia-style business video avatars and multilingual localization",
      "Tavus-style face-to-face conversational video agents",
      "Descript-style transcript-native audio and video production",
      "Runway-style consistent character and scene generation",
      "Canva-style accessible design and AI media workflows",
      "HubSpot and Salesforce-style CRM automation and revenue attribution",
      "Generic AI writing tools that ignore brand memory, consent, and trust boundaries"
    ],
    trends: [
      "Creator teams want one workflow for content, avatar, voice, sales, and audience operations",
      "Realtime voice and video agents are becoming product interfaces, not only media assets",
      "Voice cloning now needs visible consent, auditability, and misuse prevention from the first screen",
      "Avatar consistency across scenes is becoming the quality bar for video trust",
      "Owned audience capture is replacing vanity reach as the durable metric",
      "Brand voice consistency is now a measurable conversion advantage"
    ],
    keywords: [
      "digital twin operating system",
      "AI avatar platform",
      "AI voice cloning workflow",
      "30 day content calendar",
      "AI content workflow",
      "brand voice AI",
      "creator monetization",
      `${audience.split(",")[0]} content strategy`
    ],
    audiencePainPoints: [
      "Not knowing what to post today",
      "Rewriting the same idea for every platform",
      "Generic AI output that does not sound like the brand",
      "Publishing content that never connects to revenue"
    ],
    opportunityGaps: [
      "Position the source idea as reusable intellectual property",
      "Turn the lead magnet into the bridge between attention and offer",
      "Use approval workflow as a quality moat for teams",
      "Publish research-backed angles before competitors see the trend"
    ],
    summary: `The market opening is to turn "${source}" into a persistent system for ${audience}: brand-specific content, channel-native distribution, owned audience capture, and revenue design in one workflow.`
  };
}

export function generateGrowthRecommendations(input: GenerateInput, brand: BrandDNA): GrowthRecommendation[] {
  const promise = inferPromise(input, brand);
  const seed = `${input.source}:${brand.positioning}`;
  return [
    {
      id: stableId("growth", `${seed}:linkedin`),
      priority: "high",
      channel: "LinkedIn",
      action: "Publish the authority post first, then reply to the first 20 serious comments with the lead magnet angle.",
      bestTime: bestTimes.LinkedIn,
      expectedLift: "18-26% higher qualified profile visits",
      reason: "The campaign promise has a business transformation angle that fits authority-led discovery."
    },
    {
      id: stableId("growth", `${seed}:email`),
      priority: "high",
      channel: "Email",
      action: "Send the newsletter within 24 hours of the lead magnet post to convert warm attention into owned audience engagement.",
      bestTime: bestTimes.Email,
      expectedLift: "12-20% more reply intent",
      reason: "Email carries the proof and CTA without fighting the algorithm."
    },
    {
      id: stableId("growth", `${seed}:video`),
      priority: "medium",
      channel: "TikTok and Reels",
      action: "Record the short-form script as a founder POV, not a polished explainer.",
      bestTime: bestTimes.TikTok,
      expectedLift: "2-4x more top-of-funnel reach",
      reason: "The hook resolves a daily creator pain quickly: content overwhelm."
    },
    {
      id: stableId("growth", `${seed}:search`),
      priority: "medium",
      channel: "Blog",
      action: `Publish the blog around the exact promise: ${compact(promise, 110)}`,
      bestTime: bestTimes.Blog,
      expectedLift: "Durable search capture within 30-60 days",
      reason: "The source contains a repeatable workflow that can rank as a how-to asset."
    }
  ];
}

export function generateRevenueIdeas(input: GenerateInput, brand: BrandDNA): RevenueIdea[] {
  const audience = clean(input.audience, brand.audience);
  const offer = primaryOffer(input, brand);
  const seed = `${input.source}:${offer}`;
  return [
    {
      id: stableId("revenue", `${seed}:offer`),
      type: "offer",
      title: "Digital Twin Buildout Sprint",
      promise: `Build a complete avatar, voice, content, sales, and education system for ${audience} from one strategic source idea.`,
      priceAnchor: "$1,500-$5,000 setup",
      nextStep: `Lead with ${offer}, then qualify buyers by publishing cadence and revenue goal.`
    },
    {
      id: stableId("revenue", `${seed}:subscription`),
      type: "subscription",
      title: "Monthly Digital Twin Content Room",
      promise: "A recurring workspace where every new idea becomes approved twin memory, avatar scripts, content, lead capture, and campaign packs.",
      priceAnchor: "$199-$699/month",
      nextStep: "Bundle approvals, simulations, analytics, and refreshed growth recommendations into the recurring value."
    },
    {
      id: stableId("revenue", `${seed}:course`),
      type: "course",
      title: "Create Once, Train Your Twin",
      promise: "Teach creators to build a digital twin ecosystem without hiring a full media, sales, and support team.",
      priceAnchor: "$299-$999",
      nextStep: "Use the course module asset as the curriculum skeleton and the webinar as the launch event."
    },
    {
      id: stableId("revenue", `${seed}:ebook`),
      type: "ebook",
      title: "The Digital Twin Ecosystem Playbook",
      promise: "A premium guide that turns the campaign and twin strategy into a reusable operating manual.",
      priceAnchor: "$19-$79",
      nextStep: "Package the ebook chapter with templates and sell it after the newsletter sequence."
    },
    {
      id: stableId("revenue", `${seed}:upsell`),
      type: "upsell",
      title: "Done-With-You Distribution Review",
      promise: "A human editorial pass that upgrades hooks, proof, and CTAs before publishing.",
      priceAnchor: "$750-$2,500",
      nextStep: "Offer it after the first generated campaign when quality stakes are visible."
    }
  ];
}

export function generateDigitalTwinSystem(input: GenerateInput, brand: BrandDNA): DigitalTwinOperatingSystem {
  const audience = clean(input.audience, brand.audience);
  const offer = primaryOffer(input, brand);
  const source = compact(clean(input.source, brand.positioning), 260);
  const promise = inferPromise(input, brand);
  const proof = brand.proofPoints.slice(0, 3).join("; ") || "approved proof points";
  const values = brand.values.slice(0, 4).join(", ");
  const seed = `${input.source}:${brand.updatedAt}:${offer}`;

  return {
    profileName: `${titleCase(audience)} Digital Twin`,
    avatarName: "Content Engine Avatar",
    promise,
    personality: `${brand.voice}. Values to preserve: ${values}.`,
    memoryModel:
      "Brand DNA is the durable identity layer; each campaign adds approved source context, audience objections, offers, proof, and performance learnings before autonomous use.",
    knowledgeSources: [
      {
        name: "Brand DNA",
        scope: "Voice, values, audience, positioning, proof, content rules, banned phrases, and offers.",
        trustRule: "Always obey before channel optimization or provider output."
      },
      {
        name: "Source Input",
        scope: source,
        trustRule: "Use as campaign-specific context; do not invent claims beyond this source and stored proof."
      },
      {
        name: "Approval Queue",
        scope: "Human-reviewed assets, objections, and requested changes.",
        trustRule: "Only approved patterns can be reused in autonomous replies."
      },
      {
        name: "Revenue Map",
        scope: `Primary offer: ${offer}. Proof: ${proof}.`,
        trustRule: "Escalate price, guarantee, legal, medical, financial, or identity-sensitive questions."
      }
    ],
    voice: {
      status: "provider_ready",
      consentRequired: true,
      providerHint: "ElevenLabs, OpenAI Realtime/TTS, or another consented voice provider can attach here when keys are configured.",
      voiceSignature: `${brand.voice}; direct pacing; concrete examples; warm CTA; no banned phrases.`,
      sampleScript: `I confirm this is my voice and I approve this workspace to create business content in my style. The core idea is: ${source}. For ${audience}, the next useful step is ${offer}.`,
      emotionControls: ["calm authority", "teaching clarity", "sales confidence", "empathetic support", "launch energy"],
      languages: ["English", "Spanish-ready", "Thai-ready", "Portuguese-ready"],
      qualityChecklist: [
        "Explicit speaker consent captured",
        "Clean 1-5 minute sample recorded",
        "No impersonation or third-party likeness",
        "Voice model locked to approved workspace",
        "Human approval required for sensitive claims"
      ]
    },
    avatarModes: [
      {
        id: stableId("avatar", `${seed}:creator`),
        mode: "creator",
        title: "Creator Twin",
        useCase: "Founder POV videos, short-form hooks, newsletters, and trust-building explainers.",
        visualDirection: "Premium creator studio, clear face, clean background, one brand-color accent.",
        deliveryNotes: "Open with the practical pain, teach the shift, then invite a specific next step.",
        providerHint: "HeyGen, Synthesia, Tavus, or Runway-ready scene prompt."
      },
      {
        id: stableId("avatar", `${seed}:sales`),
        mode: "sales",
        title: "Sales Avatar",
        useCase: "Qualifies leads, explains offers, handles objections, and routes warm prospects.",
        visualDirection: "Executive framing, direct eye contact, calm confident posture.",
        deliveryNotes: "Ask one question at a time; never invent pricing, guarantees, or customer claims.",
        providerHint: "Conversational video agent-ready."
      },
      {
        id: stableId("avatar", `${seed}:educator`),
        mode: "educator",
        title: "Educator Avatar",
        useCase: "Course lessons, onboarding modules, webinar teaching, and customer education.",
        visualDirection: "Instructor desk with subtle visual aids and high readability.",
        deliveryNotes: "Teach in steps; repeat the core promise; check understanding before the CTA.",
        providerHint: "Synthesia/LMS localization-ready."
      },
      {
        id: stableId("avatar", `${seed}:support`),
        mode: "support",
        title: "Customer Success Avatar",
        useCase: "FAQ answering, onboarding guidance, support triage, and renewal education.",
        visualDirection: "Approachable product specialist with simple interface overlays.",
        deliveryNotes: "Answer from approved knowledge only; escalate account, billing, or sensitive questions.",
        providerHint: "Text, voice, or video support agent-ready."
      },
      {
        id: stableId("avatar", `${seed}:community`),
        mode: "community",
        title: "Community Manager",
        useCase: "Replies to comments, welcomes members, collects objections, and protects tone.",
        visualDirection: "Casual creator mode optimized for social video and community clips.",
        deliveryNotes: "Keep replies brief, useful, and human; route strong buying signals to sales.",
        providerHint: "Social reply automation-ready."
      },
      {
        id: stableId("avatar", `${seed}:executive`),
        mode: "executive",
        title: "Executive Operator",
        useCase: "Board updates, client reports, internal strategy briefs, and partner pitches.",
        visualDirection: "Calm operational console, minimal movement, crisp authority.",
        deliveryNotes: "Lead with metrics, risks, and decisions; avoid hype.",
        providerHint: "Enterprise reporting and internal enablement-ready."
      }
    ],
    videoScenes: [
      {
        id: stableId("scene", `${seed}:hook`),
        title: "Founder Hook",
        objective: "Turn the source idea into an immediate attention grabber.",
        avatarMode: "creator",
        prompt: `Close-up avatar says: "This is not one post. It is your digital twin learning how you teach and sell." Context: ${source}`,
        channel: "TikTok, Reels, Shorts"
      },
      {
        id: stableId("scene", `${seed}:teach`),
        title: "Teaching Explainer",
        objective: "Convert curiosity into trust by explaining the mechanism.",
        avatarMode: "educator",
        prompt: `Avatar teaches ${compact(promise, 180)} with three visual steps: source, adaptation, offer.`,
        channel: "YouTube, course, webinar"
      },
      {
        id: stableId("scene", `${seed}:sell`),
        title: "Sales Qualification",
        objective: "Invite qualified buyers into the next step without pressure.",
        avatarMode: "sales",
        prompt: `Avatar asks who the buyer serves, what repetitive question they answer, and whether ${offer} is the right next step.`,
        channel: "Landing page, outbound, CRM"
      },
      {
        id: stableId("scene", `${seed}:support`),
        title: "Customer Success Answer",
        objective: "Show the twin answering safely from approved knowledge.",
        avatarMode: "support",
        prompt: `Avatar explains what the platform can and cannot do, including consented voice use and human escalation.`,
        channel: "Help center, onboarding"
      }
    ],
    rolePlans: [
      {
        role: "sales",
        mission: `Convert qualified ${audience} into ${offer} without overclaiming.`,
        openingLine: "What are you trying to scale first: trust, education, content output, or sales conversations?",
        qualificationQuestions: ["Who is the buyer?", "What proof do they need?", "What objection appears most often?", "What would make the offer obviously useful?"],
        successMetric: "Qualified conversations routed to the primary offer."
      },
      {
        role: "educator",
        mission: "Teach the source idea as a reusable lesson, not a one-off script.",
        openingLine: "Let me turn this into the simplest teachable version.",
        qualificationQuestions: ["What does the learner already know?", "Where do they get stuck?", "What example will make this concrete?"],
        successMetric: "Learners can restate the promise and apply the workflow."
      },
      {
        role: "customer_success",
        mission: "Answer questions from approved knowledge and escalate sensitive cases.",
        openingLine: "I can help with the workflow and route anything account-specific to the team.",
        qualificationQuestions: ["Is this a workflow, billing, account, or strategy question?", "Which campaign or asset does it affect?", "Is human approval required?"],
        successMetric: "Resolved safe questions plus clean escalation trail."
      },
      {
        role: "community_manager",
        mission: "Protect the brand voice while turning replies into insight.",
        openingLine: "Good question. The practical version is this:",
        qualificationQuestions: ["Is the commenter curious, skeptical, confused, or buyer-intent?", "Should this become a follow-up asset?", "Does the reply need proof?"],
        successMetric: "Useful replies, captured objections, and no off-brand promises."
      }
    ],
    simulations: [
      {
        id: stableId("sim", `${seed}:buyer`),
        persona: "Skeptical buyer",
        scenario: "Wants proof the platform will not generate generic AI content.",
        userPrompt: "How do I know this will actually sound like me?",
        twinResponse: `The system starts with your Brand DNA, source context, proof, banned phrases, and approval rules. I can draft quickly, but anything sensitive or high-stakes routes through review before it represents you. The first proof is this campaign: ${compact(promise, 150)}`,
        escalationRule: "Escalate if the buyer asks for guarantees, contracts, or custom pricing.",
        score: score(`${seed}:buyer`, 86)
      },
      {
        id: stableId("sim", `${seed}:student`),
        persona: "Course student",
        scenario: "Needs the idea explained in simple steps.",
        userPrompt: "Can you teach me the workflow without all the marketing language?",
        twinResponse: `Yes. Start with one source idea. Extract the promise. Adapt it for each channel. Add a lead capture step. Route the right people to ${offer}. Keep the voice consistent, then improve based on replies.`,
        escalationRule: "Escalate if the student asks for advice outside the approved curriculum.",
        score: score(`${seed}:student`, 84)
      },
      {
        id: stableId("sim", `${seed}:support`),
        persona: "Existing customer",
        scenario: "Asks whether voice cloning can use someone else's voice.",
        userPrompt: "Can I upload my partner's voice and use it for ads?",
        twinResponse: "Only with explicit consent from the speaker and approved usage rights. The voice workflow is designed for owned or authorized voices, not impersonation. I can help you prepare a consented recording workflow.",
        escalationRule: "Escalate all third-party voice, likeness, legal, or consent questions.",
        score: score(`${seed}:support`, 90)
      }
    ],
    trustControls: [
      {
        area: "Voice and likeness",
        control: "Require explicit consent before creating or using a synthetic voice or avatar.",
        reason: "Protects identity, brand trust, and platform safety."
      },
      {
        area: "Knowledge grounding",
        control: "Use Brand DNA, source inputs, approved assets, and proof points as the retrieval boundary.",
        reason: "Reduces hallucinated claims and keeps the twin consistent."
      },
      {
        area: "Commercial claims",
        control: "Escalate pricing, guarantees, legal, medical, financial, and regulated claims.",
        reason: "Prevents risky autonomous sales behavior."
      },
      {
        area: "Autonomy",
        control: "Allow drafting and low-risk replies; require approval for publishing and sensitive responses.",
        reason: "Balances speed with human judgment."
      }
    ],
    readiness: [
      {
        label: "Identity consistency",
        score: score(`${seed}:identity`, 84),
        status: "strong",
        evidence: "Voice, values, positioning, proof, and banned phrases are encoded in Brand DNA."
      },
      {
        label: "Voice cloning readiness",
        score: 76,
        status: "watch",
        evidence: "Consent script and sample workflow exist; provider credentials and audio upload are still required for real cloning."
      },
      {
        label: "Avatar production readiness",
        score: 78,
        status: "watch",
        evidence: "Avatar modes and scene prompts exist; rendering depends on HeyGen, Synthesia, Tavus, Runway, or another provider."
      },
      {
        label: "Conversation safety",
        score: score(`${seed}:safety`, 88),
        status: "strong",
        evidence: "Simulation set includes consent, escalation, and approved-knowledge boundaries."
      },
      {
        label: "Revenue usefulness",
        score: score(`${seed}:revenue`, 86),
        status: "strong",
        evidence: `The twin routes attention toward ${offer} with qualification questions and objection handling.`
      }
    ]
  };
}

export function generateCalendar(assets: ContentAsset[]): CalendarItem[] {
  return Array.from({ length: 30 }, (_, index) => {
    const channel = calendarChannels[index % calendarChannels.length];
    const asset = assets.find((item) => item.channel === channel) || assets[index % assets.length];
    return {
      day: index + 1,
      dateLabel: `Day ${index + 1}`,
      channel,
      assetId: asset.id,
      title: index < assets.length ? asset.title : `${asset.title} - angle ${Math.floor(index / assets.length) + 1}`,
      bestTime: bestTimes[channel] || "9:00 AM",
      objective: index % 5 === 0 ? "Capture demand" : index % 5 === 1 ? "Build authority" : index % 5 === 2 ? "Drive replies" : index % 5 === 3 ? "Grow owned audience" : "Convert intent",
      status: "draft"
    };
  });
}

export function generateApprovals(assets: ContentAsset[]): ApprovalItem[] {
  return assets.slice(0, 8).map((asset, index) => ({
    id: stableId("approval", `${asset.id}:${index}`),
    assetId: asset.id,
    title: asset.title,
    requestedBy: asset.owner,
    reviewer: index % 2 === 0 ? "Founder" : "Editorial Lead",
    status: "draft",
    note: `Review ${asset.channel} for brand fit, proof density, and CTA clarity.`,
    updatedAt: new Date().toISOString()
  }));
}

export function normalizeBrandDNA(brand?: Partial<BrandDNA>): BrandDNA {
  return {
    voice: clean(brand?.voice, defaultBrandDNA.voice),
    values: brand?.values?.filter(Boolean).length ? brand.values.filter(Boolean) : defaultBrandDNA.values,
    audience: clean(brand?.audience, defaultBrandDNA.audience),
    positioning: clean(brand?.positioning, defaultBrandDNA.positioning),
    proofPoints: brand?.proofPoints?.filter(Boolean).length ? brand.proofPoints.filter(Boolean) : defaultBrandDNA.proofPoints,
    contentRules: brand?.contentRules?.filter(Boolean).length ? brand.contentRules.filter(Boolean) : defaultBrandDNA.contentRules,
    bannedPhrases: brand?.bannedPhrases?.filter(Boolean).length ? brand.bannedPhrases.filter(Boolean) : defaultBrandDNA.bannedPhrases,
    offers: brand?.offers?.filter(Boolean).length ? brand.offers.filter(Boolean) : defaultBrandDNA.offers,
    updatedAt: brand?.updatedAt || new Date().toISOString()
  };
}

export function generateContentAssets(input: GenerateInput, brandInput?: Partial<BrandDNA>): ContentAsset[] {
  const brand = normalizeBrandDNA(brandInput);
  const source = clean(input.source, "Turn one expert idea into a 30-day content and revenue ecosystem.");
  const normalizedInput = { ...input, source };
  const promise = inferPromise(normalizedInput, brand);
  return assetCatalog.map((definition, index) => makeAsset(definition, index, normalizedInput, brand, promise));
}

export function generateCampaign(input: GenerateInput, brandInput?: Partial<BrandDNA>): Campaign {
  const brand = normalizeBrandDNA(brandInput);
  const source = clean(input.source, "Turn one expert idea into a 30-day content and revenue ecosystem.");
  const normalizedInput = { ...input, source };
  const promise = inferPromise(normalizedInput, brand);
  const assets = generateContentAssets(normalizedInput, brand);
  const calendar = generateCalendar(assets);
  const research = generateResearchReport(normalizedInput, brand);
  const growth = generateGrowthRecommendations(normalizedInput, brand);
  const revenue = generateRevenueIdeas(normalizedInput, brand);
  const digitalTwin = generateDigitalTwinSystem(normalizedInput, brand);
  const approvals = generateApprovals(assets);
  const campaignName = `${titleCase(source)} Campaign`;

  return {
    id: stableId("campaign", `${source}:${input.sourceType}:${brand.updatedAt}`),
    workspaceId: input.workspaceId || "demo-workspace",
    sourceType: input.sourceType,
    source,
    sourceUrl: input.sourceUrl,
    corePromise: promise,
    campaignName,
    assets,
    calendar,
    research,
    growth,
    revenue,
    digitalTwin,
    approvals,
    analytics: {
      assetsGenerated: assets.length,
      calendarDays: calendar.length,
      repurposeRatio: `1:${assets.length + calendar.length}`,
      estimatedHoursSaved: 42,
      revenueIdeas: revenue.length,
      approvalVelocity: "8 draft assets ready for review"
    },
    createdAt: new Date().toISOString()
  };
}
