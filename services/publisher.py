"""
services/publisher.py — Social Media Publishing via Zernio API
================================================================
Publishes video/image content to connected social accounts via Zernio (zernio.com).
Each platform gets its OWN API call with its OWN caption.

Reference: CAM_LITE_STUDENT_GUIDE.md Section 2
"""

import os
import time
import logging

import httpx

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------
ZERNIO_BASE_URL = "https://zernio.com/api/v1"


def _get_credentials():
    """Return (api_key, profile_id) from env/settings, or (None, None)."""
    api_key = os.getenv("ZERNIO_API_KEY", "")
    profile_id = os.getenv("ZERNIO_PROFILE_ID", "")
    if not api_key:
        # Try loading from DB settings
        try:
            from models import get_setting
            api_key = get_setting("zernio_api_key", "")
            profile_id = profile_id or get_setting("zernio_profile_id", "")
        except Exception:
            pass
    return api_key or None, profile_id or None


def _headers(api_key):
    return {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }


def is_configured():
    """Check if Zernio credentials are available."""
    api_key, profile_id = _get_credentials()
    return bool(api_key and profile_id)


# ---------------------------------------------------------------------------
# get_accounts — Fetch connected social accounts
# ---------------------------------------------------------------------------
def get_accounts(api_key=None, profile_id=None):
    """
    Fetch connected social media accounts from Zernio.

    Returns:
        dict mapping platform name to account_id
        e.g. {"tiktok": "abc123", "instagram": "def456"}
    """
    if not api_key:
        api_key, profile_id = _get_credentials()
    if not api_key or not profile_id:
        return {}

    try:
        with httpx.Client(timeout=15) as client:
            resp = client.get(
                f"{ZERNIO_BASE_URL}/accounts",
                params={"profileId": profile_id},
                headers=_headers(api_key),
            )
            resp.raise_for_status()
            accounts = resp.json()

        # Map platform -> account_id
        result = {}
        if isinstance(accounts, list):
            for acct in accounts:
                platform = acct.get("platform", "")
                acct_id = acct.get("_id", "")
                if platform and acct_id:
                    result[platform] = acct_id
        return result

    except httpx.HTTPError as e:
        logger.error(f"Zernio get_accounts error: {e}")
        return {}


# ---------------------------------------------------------------------------
# publish_to_all — Publish to multiple platforms with per-platform captions
# ---------------------------------------------------------------------------
def publish_to_all(video_url, captions, api_key=None, profile_id=None,
                   scheduled_time=None, image_url=None, emit_event=None):
    """
    Publish content to all platforms with individual captions.

    Args:
        video_url: Public URL to the video file
        captions: dict of {platform: caption_text}
                  Special key "youtube_title" used for YouTube title
        api_key: Zernio API key (falls back to env)
        profile_id: Zernio profile ID (falls back to env)
        scheduled_time: ISO datetime string or None for immediate publish
        image_url: Optional image/thumbnail URL
        emit_event: SSE callback

    Returns:
        dict of {platform: post_id} for successful posts
    """
    emit = emit_event or (lambda *a, **kw: None)

    if not api_key:
        api_key, profile_id = _get_credentials()

    if not api_key or not profile_id:
        emit("publish", "progress", "No Zernio API key configured — simulating publish. Get your key from https://zernio.com/dashboard/api-keys")
        return {"demo": "demo_post_id"}

    # Fetch connected accounts
    emit("publish", "progress", "Fetching connected social accounts from Zernio...")
    accounts = get_accounts(api_key, profile_id)

    if not accounts:
        emit("publish", "warning", "No connected accounts found on Zernio. Connect your socials at zernio.com/dashboard first.")
        return {}

    emit("publish", "progress", f"Found {len(accounts)} connected account(s): {', '.join(accounts.keys())}")

    youtube_title = captions.pop("youtube_title", "Untitled Video")
    results = {}

    for platform, caption in captions.items():
        if platform not in accounts:
            emit("publish", "progress", f"Skipping {platform} — not connected on Zernio")
            continue

        account_id = accounts[platform]
        post_id = _publish_single(
            platform=platform,
            account_id=account_id,
            caption=caption,
            video_url=video_url,
            image_url=image_url,
            youtube_title=youtube_title,
            scheduled_time=scheduled_time,
            api_key=api_key,
            emit_event=emit,
        )
        if post_id:
            results[platform] = post_id

    emit("publish", "progress", f"Published to {len(results)}/{len(captions)} platform(s)")
    return results


def _publish_single(platform, account_id, caption, video_url, image_url=None,
                    youtube_title="Untitled", scheduled_time=None,
                    api_key=None, emit_event=None, max_retries=3):
    """
    Publish to a single platform. Retries on 429/502/503/504.

    Returns:
        post_id string on success, None on failure
    """
    emit = emit_event or (lambda *a, **kw: None)

    # Build payload
    payload = {
        "content": caption,
        "platforms": [{
            "platform": platform,
            "accountId": account_id,
        }],
        "mediaItems": [],
    }

    # Add video
    if video_url:
        media_item = {"type": "video", "url": video_url}
        # Instagram thumbnail
        if platform == "instagram" and image_url:
            media_item["instagramThumbnail"] = image_url
        payload["mediaItems"].append(media_item)
    elif image_url:
        payload["mediaItems"].append({"type": "image", "url": image_url})

    # Scheduling
    if scheduled_time:
        payload["scheduledFor"] = scheduled_time
    else:
        payload["publishNow"] = True

    # Platform-specific settings
    if platform == "youtube":
        payload["platforms"][0]["platformSpecificData"] = {
            "title": youtube_title,
            "visibility": "public",
            "madeForKids": False,
            "categoryId": 28,
        }

    if platform == "tiktok":
        payload["tiktokSettings"] = {
            "video_made_with_ai": True,
            "privacy_level": "PUBLIC_TO_EVERYONE",
            "content_preview_confirmed": True,
            "express_consent_given": True,
            "allow_comment": True,
            "allow_duet": True,
            "allow_stitch": True,
        }

    # Retry loop with exponential backoff
    retryable_codes = {429, 502, 503, 504}

    for attempt in range(1, max_retries + 1):
        try:
            with httpx.Client(timeout=30) as client:
                resp = client.post(
                    f"{ZERNIO_BASE_URL}/posts",
                    headers=_headers(api_key),
                    json=payload,
                )

            if resp.status_code in retryable_codes and attempt < max_retries:
                wait = 2 ** attempt
                emit("publish", "progress", f"{platform}: got {resp.status_code}, retrying in {wait}s (attempt {attempt}/{max_retries})")
                time.sleep(wait)
                continue

            resp.raise_for_status()
            data = resp.json()
            post_id = data.get("_id") or data.get("id") or data.get("postId", "unknown")
            emit("publish", "progress", f"{platform}: published (post_id: {post_id})")
            logger.info(f"Zernio published to {platform}: {post_id}")
            return post_id

        except httpx.HTTPError as e:
            if attempt < max_retries:
                wait = 2 ** attempt
                emit("publish", "progress", f"{platform}: error ({e}), retrying in {wait}s")
                time.sleep(wait)
            else:
                emit("publish", "warning", f"{platform}: failed after {max_retries} attempts — {e}")
                logger.error(f"Zernio publish to {platform} failed: {e}")
                return None

    return None


# ---------------------------------------------------------------------------
# check_status — Verify a post's publish status
# ---------------------------------------------------------------------------
def check_status(post_id, api_key=None):
    """
    Check the status of a published post.

    Returns:
        dict with post details or {"error": "..."} on failure
    """
    if not api_key:
        api_key, _ = _get_credentials()
    if not api_key:
        return {"error": "No API key configured"}

    try:
        with httpx.Client(timeout=15) as client:
            resp = client.get(
                f"{ZERNIO_BASE_URL}/posts/{post_id}",
                headers=_headers(api_key),
            )
            resp.raise_for_status()
            return resp.json()
    except httpx.HTTPError as e:
        return {"error": str(e)}
