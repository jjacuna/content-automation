"""
Operational intelligence for PropPilot OS.

These functions are deterministic by design. They give property teams reliable
automation even when no external LLM key is configured, and every decision is
explainable in the UI and tests.
"""

from datetime import date, datetime


CATEGORY_KEYWORDS = {
    "plumbing": [
        "leak",
        "water",
        "sink",
        "toilet",
        "pipe",
        "drain",
        "faucet",
        "shower",
        "flood",
    ],
    "electrical": [
        "power",
        "outlet",
        "breaker",
        "spark",
        "light",
        "electrical",
        "burning smell",
    ],
    "hvac": ["heat", "ac", "air conditioning", "hvac", "thermostat", "cold", "hot"],
    "appliance": ["fridge", "refrigerator", "oven", "stove", "dishwasher", "washer", "dryer"],
    "security": ["lock", "door", "window", "break in", "broken glass", "gate", "access"],
    "pest": ["pest", "bugs", "roach", "rodent", "mice", "ants"],
    "complaint": ["noise", "neighbor", "complaint", "parking", "trash", "smell"],
}

EMERGENCY_KEYWORDS = [
    "flood",
    "fire",
    "smoke",
    "no heat",
    "no ac",
    "gas",
    "sewage",
    "sparking",
    "burst",
    "break in",
    "cannot lock",
]

HIGH_KEYWORDS = [
    "leak",
    "water",
    "power out",
    "broken",
    "unsafe",
    "mold",
    "no hot water",
    "urgent",
]

CATEGORY_COSTS = {
    "plumbing": 375,
    "electrical": 425,
    "hvac": 650,
    "appliance": 340,
    "security": 290,
    "pest": 225,
    "complaint": 0,
    "general": 250,
}


def _contains_any(text, terms):
    return any(term in text for term in terms)


def classify_category(description):
    text = description.lower()
    scores = {}
    for category, terms in CATEGORY_KEYWORDS.items():
        scores[category] = sum(1 for term in terms if term in text)
    best = max(scores, key=scores.get)
    return best if scores[best] > 0 else "general"


def classify_urgency(description, category):
    text = description.lower()
    if _contains_any(text, EMERGENCY_KEYWORDS):
        return "emergency"
    if _contains_any(text, HIGH_KEYWORDS):
        return "high"
    if category in {"electrical", "security"}:
        return "high"
    if category in {"complaint", "pest"}:
        return "normal"
    return "normal"


def priority_score(description, category, urgency):
    base = {"emergency": 96, "high": 82, "normal": 55, "low": 30}.get(urgency, 55)
    text = description.lower()
    if category in {"plumbing", "electrical", "security"}:
        base += 4
    if "tenant upset" in text or "angry" in text or "second time" in text:
        base += 8
    if "child" in text or "elderly" in text or "medical" in text:
        base += 6
    return max(1, min(base, 100))


def suggest_vendor(category, vendors):
    matching = [
        vendor
        for vendor in vendors
        if vendor.get("active", 1)
        and (vendor.get("category") == category or vendor.get("category") == "general")
    ]
    if not matching:
        matching = [vendor for vendor in vendors if vendor.get("active", 1)]
    if not matching:
        return None
    return sorted(
        matching,
        key=lambda vendor: (
            -float(vendor.get("rating") or 0),
            int(vendor.get("sla_hours") or 999),
            0 if vendor.get("cost_tier") == "standard" else 1,
            vendor.get("name", ""),
        ),
    )[0]


def triage_maintenance(description, vendors):
    category = classify_category(description)
    urgency = classify_urgency(description, category)
    score = priority_score(description, category, urgency)
    vendor = suggest_vendor(category, vendors)
    estimated_cost = CATEGORY_COSTS.get(category, CATEGORY_COSTS["general"])
    if urgency == "emergency":
        estimated_cost *= 1.35
    elif urgency == "high":
        estimated_cost *= 1.15

    vendor_name = vendor["name"] if vendor else "No active vendor matched"
    summary = f"{category.title()} issue classified as {urgency} priority."
    recommendation = (
        f"Assign {vendor_name}, set tenant expectation, and monitor until completion."
        if vendor
        else "Create or activate a vendor for this category before dispatch."
    )
    tenant_update = (
        "We received your request, created a work order, and assigned it for review."
        if not vendor
        else f"We received your request, created a work order, and assigned {vendor_name}."
    )
    return {
        "category": category,
        "urgency": urgency,
        "priority_score": score,
        "estimated_cost": round(estimated_cost, 2),
        "vendor": vendor,
        "ai_summary": summary,
        "ai_recommendation": recommendation,
        "tenant_update": tenant_update,
        "tool_calls": [
            {"tool": "classify_issue", "result": category},
            {"tool": "estimate_urgency", "result": urgency},
            {"tool": "suggest_vendor", "result": vendor_name},
            {"tool": "estimate_cost", "result": round(estimated_cost, 2)},
        ],
    }


def _days_until(date_string):
    try:
        parsed = datetime.fromisoformat(date_string).date()
    except (TypeError, ValueError):
        return 999
    return (parsed - date.today()).days


def tenant_retention_alert(tenant, snapshot):
    score = 0
    drivers = []

    lease_days = _days_until(tenant.get("lease_end"))
    satisfaction = int(tenant.get("satisfaction_score") or 0)

    if lease_days <= 30:
        score += 22
        drivers.append("Lease expires within 30 days")
    elif lease_days <= 60:
        score += 14
        drivers.append("Lease expires within 60 days")

    if tenant.get("payment_status") in {"late", "delinquent"}:
        score += 20
        drivers.append(f"Payment status is {tenant.get('payment_status')}")

    if satisfaction < 65:
        score += 24
        drivers.append("Low satisfaction score")
    elif satisfaction < 78:
        score += 12
        drivers.append("Satisfaction below target")

    if snapshot.get("overdue_invoices", 0) > 0:
        score += 18
        drivers.append("Overdue invoice balance")

    if snapshot.get("urgent_requests", 0) > 0:
        score += 14
        drivers.append("Urgent maintenance history")

    if snapshot.get("open_requests", 0) >= 2:
        score += 12
        drivers.append("Multiple open work orders")

    if snapshot.get("complaints", 0) > 0:
        score += 16
        drivers.append("Complaint escalation signal")

    score = max(0, min(score, 100))
    renewal_probability = max(8, min(96, 100 - score + (satisfaction - 75) // 3))

    if score >= 75:
        severity = "critical"
        recommendation = "Owner or senior manager should call today, resolve open issues, and offer renewal terms after recovery."
    elif score >= 55:
        severity = "high"
        recommendation = "Property manager should contact within 24 hours, close maintenance loops, and prepare a save offer."
    elif score >= 35:
        severity = "medium"
        recommendation = "Send a satisfaction check-in and review lease renewal timing this week."
    else:
        severity = "low"
        recommendation = "Keep the tenant in the renewal nurture sequence and monitor for new issues."

    return {
        "alert_type": "renewal_risk",
        "severity": severity,
        "score": score,
        "renewal_probability": renewal_probability,
        "recommendation": recommendation,
        "drivers": drivers or ["Healthy operating profile"],
    }
