"""
Local content repurposing engine.

The product needs to work in a demo without API keys, so this module turns one
source brief into a complete creator distribution bundle with deterministic
templates. External LLMs can replace this later behind the same asset shape.
"""

from textwrap import shorten


CHANNELS = [
    ("blog", "Blog"),
    ("x", "X"),
    ("linkedin", "LinkedIn"),
    ("facebook", "Facebook"),
    ("instagram", "Instagram"),
    ("tiktok_script", "TikTok Script"),
    ("youtube_script", "YouTube Script"),
    ("email_newsletter", "Email Newsletter"),
    ("lead_magnet", "Lead Magnet"),
    ("ebook_chapter", "Ebook Chapter"),
    ("crm_follow_up", "CRM Follow-up"),
    ("ai_avatar_video_script", "AI Avatar Video Script"),
]


def _clean(value, fallback):
    value = (value or "").strip()
    return value if value else fallback


def _brief_context(brief):
    source_text = _clean(brief.get("source_text"), "Turn one useful idea into a full creator campaign.")
    title = _clean(brief.get("source_title"), shorten(source_text, width=72, placeholder="..."))
    audience = _clean(brief.get("audience"), "creators, founders, and small teams")
    offer = _clean(brief.get("offer"), "download the workflow kit")
    brand = _clean(brief.get("brand_family"), "NirvanaWorld / TheDigitalPLR / StrayCat.Dog")
    tone = _clean(brief.get("tone"), "calm, practical, direct")
    goal = _clean(brief.get("goal"), "turn attention into owned audience and CRM follow-up")
    insight = shorten(" ".join(source_text.split()), width=260, placeholder="...")
    return {
        "source_text": source_text,
        "title": title,
        "audience": audience,
        "offer": offer,
        "brand": brand,
        "tone": tone,
        "goal": goal,
        "insight": insight,
    }


def generate_content_bundle(brief):
    """Return the 12-channel asset bundle for one content brief."""
    ctx = _brief_context(brief)
    title = ctx["title"]
    brand = ctx["brand"]
    audience = ctx["audience"]
    offer = ctx["offer"]
    goal = ctx["goal"]
    tone = ctx["tone"]
    insight = ctx["insight"]

    bodies = {
        "blog": f"""# {title}

Most teams do not need more content. They need one clear idea turned into every format their audience already consumes.

Core idea: {insight}

For {brand}, this becomes a simple operating loop:
1. Capture the original idea in one clean source brief.
2. Extract the promise, audience, proof, and next action.
3. Repurpose it into search, social, email, long-form, and CRM assets.
4. Review the bundle once, then publish by channel priority.

For {audience}, the win is speed without sounding generic. The same strategic point shows up as a blog post, a short social hook, a practical email, and a follow-up sequence that keeps the conversation alive.

Recommended CTA: {offer}.
""",
        "x": f"""{title}

Create once. Repurpose everywhere.

The useful workflow:
- one source brief
- one clear promise
- one CTA
- channel-specific outputs
- CRM follow-up after the click

Built for {audience}.

CTA: {offer}""",
        "linkedin": f"""Most content systems fail because every channel starts from zero.

The better version: start with one source brief, then adapt the message for each context.

For {brand}, the source idea is:
{insight}

That becomes a blog for search, short posts for reach, scripts for video, email for owned audience, a lead magnet for capture, and CRM follow-up for conversion.

The point is not to post more. It is to make every strong idea travel farther.

CTA: {offer}""",
        "facebook": f"""A practical content workflow for {audience}:

Take one strong idea and turn it into a complete campaign.

Source idea: {insight}

From there, create the blog, short posts, video scripts, email, lead magnet, ebook chapter, and CRM follow-up in one review cycle.

This is how {brand} keeps content consistent without making the team rewrite the same idea all week.

Next step: {offer}.""",
        "instagram": f"""Hook: One idea can become your whole content week.

Frame:
Create the source once.
Pull out the promise.
Adapt it by channel.
Send every click into a CRM follow-up.

Carousel slides:
1. Create once
2. Turn it into blog + social
3. Add video scripts
4. Capture leads
5. Follow up automatically

Caption CTA: {offer}""",
        "tiktok_script": f"""Scene 1, 0-3s:
"Stop rewriting the same content for every platform."

Scene 2, 3-8s:
Show the source brief: {title}

Scene 3, 8-18s:
"This one idea becomes a blog, X post, LinkedIn post, Facebook post, Instagram caption, TikTok script, YouTube script, email, lead magnet, ebook chapter, CRM follow-up, and AI avatar script."

Scene 4, 18-26s:
"The trick is separating the idea from the format. The idea stays stable. The format changes."

Scene 5, 26-32s:
"For {brand}, that means less content chaos and more consistent follow-up."

On-screen CTA:
{offer}""",
        "youtube_script": f"""Title: How to Turn One Idea Into a Full Content Engine

Intro:
Today we are taking one source idea and turning it into a complete creator workflow for {brand}.

Setup:
The source idea is: {insight}

Section 1:
Start with the core promise. Who is this for? {audience}. What do they get? {goal}.

Section 2:
Map the idea to each channel. Blog captures search intent. X creates sharp distribution. LinkedIn builds authority. Facebook keeps community warm. Instagram packages the visual hook. TikTok and YouTube turn it into video.

Section 3:
Do not stop at content. Add a lead magnet, an ebook chapter, and CRM follow-up so attention has somewhere to go.

Close:
Create once, review once, distribute everywhere.

CTA:
{offer}""",
        "email_newsletter": f"""Subject: One idea, twelve useful assets

Hey,

The fastest creator workflow is not "make more content." It is "make one idea work harder."

This week, the source idea is:
{insight}

The operating system is simple:
- one brief for the original thought
- one promise for {audience}
- channel-specific drafts for social, search, email, and video
- a lead magnet and CRM follow-up so interest turns into a relationship

For {brand}, this keeps the voice {tone} while still moving fast.

CTA: {offer}
""",
        "lead_magnet": f"""Lead Magnet: The Create Once Repurposing Checklist

Audience: {audience}

Promise:
Turn one content idea into a complete distribution bundle without starting from scratch on every platform.

Checklist:
[ ] Source brief written
[ ] Core promise clarified
[ ] Audience pain named
[ ] Blog angle drafted
[ ] X post tightened
[ ] LinkedIn authority post drafted
[ ] Facebook community version drafted
[ ] Instagram carousel/caption drafted
[ ] TikTok script drafted
[ ] YouTube script drafted
[ ] Newsletter drafted
[ ] Ebook chapter outline drafted
[ ] CRM follow-up sequence drafted
[ ] AI avatar script drafted

CTA placement:
{offer}""",
        "ebook_chapter": f"""Chapter: Create Once, Repurpose Everywhere

The old creator workflow treats every platform as a separate blank page. That creates volume, but it also creates drift. The message gets softer each time someone rewrites it.

The stronger workflow starts with one source brief. The brief captures the core idea, target audience, offer, proof, objections, and call to action. From there, each platform receives an adapted version of the same strategic message.

For {brand}, the source idea is:
{insight}

The chapter principle:
Do not automate taste away. Automate the mechanical repurposing, then spend human attention on judgment, proof, and final approval.

Application:
Use the blog for search, X for sharp ideas, LinkedIn for authority, Facebook for community, Instagram for visual packaging, TikTok and YouTube for scripts, email for owned audience, lead magnets for capture, CRM for follow-up, and AI avatar scripts for scalable video presence.

Closing action:
{offer}""",
        "crm_follow_up": f"""CRM Sequence: {title}

Day 0, after opt-in:
Subject: Here is the workflow
Body: Thanks for grabbing the resource. The big idea is simple: {insight} Start with the checklist, then reply with the channel that takes you the longest.

Day 2:
Subject: The bottleneck is usually not ideas
Body: Most teams have enough ideas. They lose time translating each idea for every platform. The fix is a source brief plus channel-specific drafts.

Day 5:
Subject: Want the whole bundle?
Body: If you want the full {brand} workflow for {audience}, the next step is {offer}.
""",
        "ai_avatar_video_script": f"""Avatar Direction:
Calm, direct delivery. Neutral studio background. Medium close-up. Confident but not salesy.

Script:
"Here is the content workflow I would use for {brand}.

Start with one source idea: {insight}

Then turn it into the assets your audience already expects: blog, X, LinkedIn, Facebook, Instagram, TikTok, YouTube, email, lead magnet, ebook chapter, CRM follow-up, and an avatar video script like this one.

The goal is not more noise. The goal is one consistent message moving across every channel.

If you want the workflow, {offer}."

Lower-third:
Create once. Repurpose everywhere.
""",
    }

    assets = []
    for channel_key, channel_label in CHANNELS:
        body = bodies[channel_key].strip()
        assets.append(
            {
                "channel": channel_key,
                "title": f"{channel_label}: {title}",
                "body": body,
                "metadata": {
                    "channel_label": channel_label,
                    "brand_family": brand,
                    "audience": audience,
                    "goal": goal,
                    "tone": tone,
                },
            }
        )
    return assets
