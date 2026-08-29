"""
SQLite data layer for PropPilot OS.

The app stays deliberately zero-infrastructure: one SQLite database, explicit
SQL, and small helper functions that keep routes readable.
"""

import json
import os
import sqlite3
from contextlib import contextmanager
from datetime import UTC, date, datetime, timedelta

from werkzeug.security import check_password_hash, generate_password_hash


DATABASE_PATH = os.getenv("DATABASE_PATH", "property_os.db")


def now_iso():
    return datetime.now(UTC).replace(microsecond=0).isoformat()


@contextmanager
def get_db():
    conn = sqlite3.connect(DATABASE_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def row_to_dict(row):
    return dict(row) if row else None


def rows_to_dicts(rows):
    return [dict(row) for row in rows]


def json_dumps(value):
    return json.dumps(value or {}, separators=(",", ":"), sort_keys=True)


def json_loads(value, fallback=None):
    if fallback is None:
        fallback = {}
    if not value:
        return fallback
    try:
        parsed = json.loads(value)
    except (TypeError, json.JSONDecodeError):
        return fallback
    return parsed


def init_db():
    """Create every application table and bootstrap the first account."""
    with get_db() as db:
        db.executescript(
            """
            CREATE TABLE IF NOT EXISTS organizations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                slug TEXT NOT NULL UNIQUE,
                plan TEXT NOT NULL DEFAULT 'starter',
                subscription_status TEXT NOT NULL DEFAULT 'trialing',
                stripe_customer_id TEXT,
                stripe_subscription_id TEXT,
                billing_email TEXT,
                white_label_domain TEXT,
                brand_name TEXT NOT NULL DEFAULT 'PropPilot OS',
                brand_color TEXT NOT NULL DEFAULT '#C7A35A',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organization_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
                username TEXT NOT NULL UNIQUE,
                email TEXT NOT NULL UNIQUE,
                name TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'owner',
                password_hash TEXT NOT NULL,
                last_login_at TEXT,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS properties (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organization_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
                name TEXT NOT NULL,
                address TEXT NOT NULL,
                city TEXT NOT NULL,
                state TEXT NOT NULL,
                postal_code TEXT NOT NULL,
                asset_type TEXT NOT NULL DEFAULT 'multifamily',
                manager_name TEXT,
                market_rent REAL NOT NULL DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'active',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS units (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organization_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
                property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
                unit_label TEXT NOT NULL,
                beds INTEGER NOT NULL DEFAULT 1,
                baths REAL NOT NULL DEFAULT 1,
                sqft INTEGER NOT NULL DEFAULT 0,
                target_rent REAL NOT NULL DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'vacant',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(property_id, unit_label)
            );

            CREATE TABLE IF NOT EXISTS tenants (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organization_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
                property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
                unit_id INTEGER REFERENCES units(id) ON DELETE SET NULL,
                name TEXT NOT NULL,
                email TEXT NOT NULL,
                phone TEXT,
                lease_start TEXT NOT NULL,
                lease_end TEXT NOT NULL,
                monthly_rent REAL NOT NULL DEFAULT 0,
                deposit_balance REAL NOT NULL DEFAULT 0,
                payment_status TEXT NOT NULL DEFAULT 'current',
                satisfaction_score INTEGER NOT NULL DEFAULT 86,
                renewal_probability INTEGER NOT NULL DEFAULT 78,
                risk_score INTEGER NOT NULL DEFAULT 22,
                status TEXT NOT NULL DEFAULT 'active',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS vendors (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organization_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
                name TEXT NOT NULL,
                category TEXT NOT NULL,
                contact_name TEXT,
                email TEXT,
                phone TEXT,
                service_area TEXT,
                rating REAL NOT NULL DEFAULT 4.5,
                sla_hours INTEGER NOT NULL DEFAULT 24,
                cost_tier TEXT NOT NULL DEFAULT 'standard',
                insurance_expires TEXT,
                active INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS maintenance_requests (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organization_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
                property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
                unit_id INTEGER REFERENCES units(id) ON DELETE SET NULL,
                tenant_id INTEGER REFERENCES tenants(id) ON DELETE SET NULL,
                vendor_id INTEGER REFERENCES vendors(id) ON DELETE SET NULL,
                work_order_number TEXT UNIQUE,
                title TEXT NOT NULL,
                description TEXT NOT NULL,
                category TEXT NOT NULL,
                urgency TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'open',
                priority_score INTEGER NOT NULL DEFAULT 50,
                estimated_cost REAL NOT NULL DEFAULT 0,
                ai_summary TEXT,
                ai_recommendation TEXT,
                scheduled_for TEXT,
                completed_at TEXT,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS maintenance_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                request_id INTEGER NOT NULL REFERENCES maintenance_requests(id) ON DELETE CASCADE,
                actor TEXT NOT NULL,
                event_type TEXT NOT NULL,
                message TEXT NOT NULL,
                metadata TEXT NOT NULL DEFAULT '{}',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS invoices (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organization_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
                tenant_id INTEGER REFERENCES tenants(id) ON DELETE SET NULL,
                vendor_id INTEGER REFERENCES vendors(id) ON DELETE SET NULL,
                invoice_number TEXT NOT NULL UNIQUE,
                invoice_type TEXT NOT NULL DEFAULT 'receivable',
                description TEXT NOT NULL,
                amount REAL NOT NULL,
                due_date TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'open',
                stripe_invoice_id TEXT,
                paid_at TEXT,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS payments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organization_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
                invoice_id INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
                tenant_id INTEGER REFERENCES tenants(id) ON DELETE SET NULL,
                amount REAL NOT NULL,
                method TEXT NOT NULL DEFAULT 'ach',
                status TEXT NOT NULL DEFAULT 'succeeded',
                stripe_payment_intent_id TEXT,
                paid_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS contracts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organization_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
                property_id INTEGER REFERENCES properties(id) ON DELETE SET NULL,
                tenant_id INTEGER REFERENCES tenants(id) ON DELETE SET NULL,
                vendor_id INTEGER REFERENCES vendors(id) ON DELETE SET NULL,
                title TEXT NOT NULL,
                counterparty TEXT NOT NULL,
                contract_type TEXT NOT NULL DEFAULT 'lease',
                value REAL NOT NULL DEFAULT 0,
                start_date TEXT NOT NULL,
                end_date TEXT NOT NULL,
                renewal_notice_date TEXT,
                status TEXT NOT NULL DEFAULT 'active',
                document_url TEXT,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS documents (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organization_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
                property_id INTEGER REFERENCES properties(id) ON DELETE SET NULL,
                tenant_id INTEGER REFERENCES tenants(id) ON DELETE SET NULL,
                contract_id INTEGER REFERENCES contracts(id) ON DELETE SET NULL,
                title TEXT NOT NULL,
                category TEXT NOT NULL,
                file_name TEXT NOT NULL,
                file_path TEXT NOT NULL,
                storage_policy TEXT NOT NULL DEFAULT 'local',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organization_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
                tenant_id INTEGER REFERENCES tenants(id) ON DELETE SET NULL,
                maintenance_request_id INTEGER REFERENCES maintenance_requests(id) ON DELETE SET NULL,
                channel TEXT NOT NULL DEFAULT 'email',
                direction TEXT NOT NULL DEFAULT 'outbound',
                subject TEXT NOT NULL,
                body TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'queued',
                sent_at TEXT,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS usage_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organization_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
                event_type TEXT NOT NULL,
                quantity INTEGER NOT NULL DEFAULT 1,
                metadata TEXT NOT NULL DEFAULT '{}',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS risk_alerts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organization_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
                tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
                alert_type TEXT NOT NULL,
                severity TEXT NOT NULL,
                score INTEGER NOT NULL,
                recommendation TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'open',
                drivers TEXT NOT NULL DEFAULT '[]',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS content_briefs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organization_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
                source_title TEXT NOT NULL,
                source_text TEXT NOT NULL,
                source_url TEXT,
                brand_family TEXT NOT NULL DEFAULT 'NirvanaWorld / TheDigitalPLR / StrayCat.Dog',
                audience TEXT NOT NULL DEFAULT 'creators, founders, and small teams',
                offer TEXT NOT NULL DEFAULT 'download the workflow kit',
                tone TEXT NOT NULL DEFAULT 'calm, practical, direct',
                goal TEXT NOT NULL DEFAULT 'turn attention into owned audience and CRM follow-up',
                status TEXT NOT NULL DEFAULT 'generated',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS content_assets (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                organization_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
                brief_id INTEGER NOT NULL REFERENCES content_briefs(id) ON DELETE CASCADE,
                channel TEXT NOT NULL,
                title TEXT NOT NULL,
                body TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'draft',
                word_count INTEGER NOT NULL DEFAULT 0,
                metadata TEXT NOT NULL DEFAULT '{}',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS settings (
                organization_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
                key TEXT NOT NULL,
                value TEXT NOT NULL,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (organization_id, key)
            );

            CREATE INDEX IF NOT EXISTS idx_tenants_org_status ON tenants(organization_id, status);
            CREATE INDEX IF NOT EXISTS idx_requests_org_status ON maintenance_requests(organization_id, status);
            CREATE INDEX IF NOT EXISTS idx_invoices_org_status ON invoices(organization_id, status);
            CREATE INDEX IF NOT EXISTS idx_messages_org_tenant ON messages(organization_id, tenant_id);
            CREATE INDEX IF NOT EXISTS idx_usage_org_type ON usage_events(organization_id, event_type);
            CREATE INDEX IF NOT EXISTS idx_content_briefs_org ON content_briefs(organization_id, created_at);
            CREATE INDEX IF NOT EXISTS idx_content_assets_brief ON content_assets(organization_id, brief_id);
            """
        )

        org_count = db.execute("SELECT COUNT(*) AS c FROM organizations").fetchone()["c"]
        if org_count == 0:
            admin_user = os.getenv("ADMIN_USER", "admin")
            admin_email = os.getenv("ADMIN_EMAIL")
            if not admin_email:
                admin_email = admin_user if "@" in admin_user else "admin@proppilot.local"
            admin_password = os.getenv("ADMIN_PASSWORD") or os.getenv("ADMIN_PASS") or "admin"
            cursor = db.execute(
                """
                INSERT INTO organizations
                    (name, slug, plan, billing_email, brand_name, brand_color)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    os.getenv("DEFAULT_ORG_NAME", "Summit Property Group"),
                    "summit-property-group",
                    "starter",
                    admin_email,
                    os.getenv("DEFAULT_BRAND_NAME", "PropPilot OS"),
                    os.getenv("DEFAULT_BRAND_COLOR", "#C7A35A"),
                ),
            )
            org_id = cursor.lastrowid
            db.execute(
                """
                INSERT INTO users
                    (organization_id, username, email, name, role, password_hash)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    org_id,
                    admin_user,
                    admin_email,
                    os.getenv("ADMIN_NAME", "Operations Owner"),
                    "owner",
                    generate_password_hash(admin_password),
                ),
            )


def get_default_org_id():
    with get_db() as db:
        row = db.execute("SELECT id FROM organizations ORDER BY id LIMIT 1").fetchone()
        return row["id"] if row else None


def get_organization(org_id):
    with get_db() as db:
        return row_to_dict(db.execute("SELECT * FROM organizations WHERE id = ?", (org_id,)).fetchone())


def update_organization(org_id, **fields):
    allowed = {
        "name",
        "plan",
        "subscription_status",
        "stripe_customer_id",
        "stripe_subscription_id",
        "billing_email",
        "white_label_domain",
        "brand_name",
        "brand_color",
    }
    clean = {k: v for k, v in fields.items() if k in allowed}
    if not clean:
        return
    clean["updated_at"] = now_iso()
    set_clause = ", ".join(f"{key} = ?" for key in clean)
    with get_db() as db:
        db.execute(
            f"UPDATE organizations SET {set_clause} WHERE id = ?",
            list(clean.values()) + [org_id],
        )


def authenticate_user(identifier, password):
    with get_db() as db:
        row = db.execute(
            """
            SELECT u.*, o.name AS organization_name, o.brand_name, o.brand_color
            FROM users u
            JOIN organizations o ON o.id = u.organization_id
            WHERE lower(u.email) = lower(?) OR lower(u.username) = lower(?)
            """,
            (identifier, identifier),
        ).fetchone()
        if not row or not check_password_hash(row["password_hash"], password):
            return None
        db.execute("UPDATE users SET last_login_at = ? WHERE id = ?", (now_iso(), row["id"]))
        return dict(row)


def get_user(user_id):
    with get_db() as db:
        return row_to_dict(db.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone())


def create_property(org_id, data):
    with get_db() as db:
        cursor = db.execute(
            """
            INSERT INTO properties
                (organization_id, name, address, city, state, postal_code, asset_type,
                 manager_name, market_rent, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                org_id,
                data["name"],
                data["address"],
                data.get("city", ""),
                data.get("state", ""),
                data.get("postal_code", ""),
                data.get("asset_type", "multifamily"),
                data.get("manager_name", ""),
                float(data.get("market_rent") or 0),
                data.get("status", "active"),
            ),
        )
        return cursor.lastrowid


def list_properties(org_id):
    with get_db() as db:
        return rows_to_dicts(
            db.execute(
                """
                SELECT p.*,
                       COUNT(u.id) AS unit_count,
                       SUM(CASE WHEN u.status = 'occupied' THEN 1 ELSE 0 END) AS occupied_units
                FROM properties p
                LEFT JOIN units u ON u.property_id = p.id
                WHERE p.organization_id = ?
                GROUP BY p.id
                ORDER BY p.name
                """,
                (org_id,),
            ).fetchall()
        )


def get_property(org_id, property_id):
    with get_db() as db:
        return row_to_dict(
            db.execute(
                "SELECT * FROM properties WHERE organization_id = ? AND id = ?",
                (org_id, property_id),
            ).fetchone()
        )


def create_unit(org_id, data):
    with get_db() as db:
        cursor = db.execute(
            """
            INSERT INTO units
                (organization_id, property_id, unit_label, beds, baths, sqft, target_rent, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                org_id,
                int(data["property_id"]),
                data["unit_label"],
                int(data.get("beds") or 1),
                float(data.get("baths") or 1),
                int(data.get("sqft") or 0),
                float(data.get("target_rent") or 0),
                data.get("status", "vacant"),
            ),
        )
        return cursor.lastrowid


def list_units(org_id, property_id=None):
    query = """
        SELECT u.*, p.name AS property_name, t.name AS tenant_name
        FROM units u
        JOIN properties p ON p.id = u.property_id
        LEFT JOIN tenants t ON t.unit_id = u.id AND t.status = 'active'
        WHERE u.organization_id = ?
    """
    params = [org_id]
    if property_id:
        query += " AND u.property_id = ?"
        params.append(property_id)
    query += " ORDER BY p.name, u.unit_label"
    with get_db() as db:
        return rows_to_dicts(db.execute(query, params).fetchall())


def create_tenant(org_id, data):
    unit_id = int(data["unit_id"]) if data.get("unit_id") else None
    with get_db() as db:
        cursor = db.execute(
            """
            INSERT INTO tenants
                (organization_id, property_id, unit_id, name, email, phone, lease_start,
                 lease_end, monthly_rent, deposit_balance, payment_status,
                 satisfaction_score, renewal_probability, risk_score, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                org_id,
                int(data["property_id"]),
                unit_id,
                data["name"],
                data["email"],
                data.get("phone", ""),
                data["lease_start"],
                data["lease_end"],
                float(data.get("monthly_rent") or 0),
                float(data.get("deposit_balance") or 0),
                data.get("payment_status", "current"),
                int(data.get("satisfaction_score") or 86),
                int(data.get("renewal_probability") or 78),
                int(data.get("risk_score") or 22),
                data.get("status", "active"),
            ),
        )
        tenant_id = cursor.lastrowid
        if unit_id:
            db.execute("UPDATE units SET status = 'occupied', updated_at = ? WHERE id = ?", (now_iso(), unit_id))
        return tenant_id


def update_tenant(org_id, tenant_id, **fields):
    allowed = {
        "name",
        "email",
        "phone",
        "lease_start",
        "lease_end",
        "monthly_rent",
        "deposit_balance",
        "payment_status",
        "satisfaction_score",
        "renewal_probability",
        "risk_score",
        "status",
    }
    clean = {k: v for k, v in fields.items() if k in allowed}
    if not clean:
        return
    clean["updated_at"] = now_iso()
    set_clause = ", ".join(f"{key} = ?" for key in clean)
    with get_db() as db:
        db.execute(
            f"UPDATE tenants SET {set_clause} WHERE organization_id = ? AND id = ?",
            list(clean.values()) + [org_id, tenant_id],
        )


def list_tenants(org_id, status=None):
    query = """
        SELECT t.*, p.name AS property_name, u.unit_label
        FROM tenants t
        JOIN properties p ON p.id = t.property_id
        LEFT JOIN units u ON u.id = t.unit_id
        WHERE t.organization_id = ?
    """
    params = [org_id]
    if status:
        query += " AND t.status = ?"
        params.append(status)
    query += " ORDER BY t.risk_score DESC, t.lease_end ASC"
    with get_db() as db:
        return rows_to_dicts(db.execute(query, params).fetchall())


def get_tenant(org_id, tenant_id):
    with get_db() as db:
        return row_to_dict(
            db.execute(
                """
                SELECT t.*, p.name AS property_name, u.unit_label
                FROM tenants t
                JOIN properties p ON p.id = t.property_id
                LEFT JOIN units u ON u.id = t.unit_id
                WHERE t.organization_id = ? AND t.id = ?
                """,
                (org_id, tenant_id),
            ).fetchone()
        )


def create_vendor(org_id, data):
    with get_db() as db:
        cursor = db.execute(
            """
            INSERT INTO vendors
                (organization_id, name, category, contact_name, email, phone, service_area,
                 rating, sla_hours, cost_tier, insurance_expires, active)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                org_id,
                data["name"],
                data["category"],
                data.get("contact_name", ""),
                data.get("email", ""),
                data.get("phone", ""),
                data.get("service_area", ""),
                float(data.get("rating") or 4.5),
                int(data.get("sla_hours") or 24),
                data.get("cost_tier", "standard"),
                data.get("insurance_expires", ""),
                int(data.get("active", 1)),
            ),
        )
        return cursor.lastrowid


def list_vendors(org_id, category=None):
    query = "SELECT * FROM vendors WHERE organization_id = ?"
    params = [org_id]
    if category:
        query += " AND category = ?"
        params.append(category)
    query += " ORDER BY active DESC, rating DESC, sla_hours ASC, name ASC"
    with get_db() as db:
        return rows_to_dicts(db.execute(query, params).fetchall())


def get_vendor(org_id, vendor_id):
    with get_db() as db:
        return row_to_dict(
            db.execute(
                "SELECT * FROM vendors WHERE organization_id = ? AND id = ?",
                (org_id, vendor_id),
            ).fetchone()
        )


def create_maintenance_request(org_id, data):
    vendor_id = int(data["vendor_id"]) if data.get("vendor_id") else None
    tenant_id = int(data["tenant_id"]) if data.get("tenant_id") else None
    unit_id = int(data["unit_id"]) if data.get("unit_id") else None
    with get_db() as db:
        cursor = db.execute(
            """
            INSERT INTO maintenance_requests
                (organization_id, property_id, unit_id, tenant_id, vendor_id, title,
                 description, category, urgency, status, priority_score, estimated_cost,
                 ai_summary, ai_recommendation, scheduled_for)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                org_id,
                int(data["property_id"]),
                unit_id,
                tenant_id,
                vendor_id,
                data["title"],
                data["description"],
                data.get("category", "general"),
                data.get("urgency", "normal"),
                data.get("status", "open"),
                int(data.get("priority_score") or 50),
                float(data.get("estimated_cost") or 0),
                data.get("ai_summary", ""),
                data.get("ai_recommendation", ""),
                data.get("scheduled_for", ""),
            ),
        )
        request_id = cursor.lastrowid
        work_order = f"WO-{datetime.now(UTC).year}-{request_id:05d}"
        db.execute(
            "UPDATE maintenance_requests SET work_order_number = ? WHERE id = ?",
            (work_order, request_id),
        )
        return request_id


def list_maintenance_requests(org_id, status=None):
    query = """
        SELECT m.*, p.name AS property_name, u.unit_label, t.name AS tenant_name,
               v.name AS vendor_name
        FROM maintenance_requests m
        JOIN properties p ON p.id = m.property_id
        LEFT JOIN units u ON u.id = m.unit_id
        LEFT JOIN tenants t ON t.id = m.tenant_id
        LEFT JOIN vendors v ON v.id = m.vendor_id
        WHERE m.organization_id = ?
    """
    params = [org_id]
    if status:
        query += " AND m.status = ?"
        params.append(status)
    query += """
        ORDER BY
            CASE m.urgency
                WHEN 'emergency' THEN 1
                WHEN 'high' THEN 2
                WHEN 'normal' THEN 3
                ELSE 4
            END,
            m.created_at DESC
    """
    with get_db() as db:
        return rows_to_dicts(db.execute(query, params).fetchall())


def get_maintenance_request(org_id, request_id):
    with get_db() as db:
        return row_to_dict(
            db.execute(
                """
                SELECT m.*, p.name AS property_name, u.unit_label, t.name AS tenant_name,
                       t.email AS tenant_email, t.phone AS tenant_phone,
                       v.name AS vendor_name, v.email AS vendor_email, v.phone AS vendor_phone
                FROM maintenance_requests m
                JOIN properties p ON p.id = m.property_id
                LEFT JOIN units u ON u.id = m.unit_id
                LEFT JOIN tenants t ON t.id = m.tenant_id
                LEFT JOIN vendors v ON v.id = m.vendor_id
                WHERE m.organization_id = ? AND m.id = ?
                """,
                (org_id, request_id),
            ).fetchone()
        )


def update_maintenance_request(org_id, request_id, **fields):
    allowed = {"vendor_id", "status", "urgency", "scheduled_for", "completed_at", "estimated_cost"}
    clean = {k: v for k, v in fields.items() if k in allowed}
    if not clean:
        return
    clean["updated_at"] = now_iso()
    set_clause = ", ".join(f"{key} = ?" for key in clean)
    with get_db() as db:
        db.execute(
            f"UPDATE maintenance_requests SET {set_clause} WHERE organization_id = ? AND id = ?",
            list(clean.values()) + [org_id, request_id],
        )


def add_maintenance_event(request_id, actor, event_type, message, metadata=None):
    with get_db() as db:
        db.execute(
            """
            INSERT INTO maintenance_events (request_id, actor, event_type, message, metadata)
            VALUES (?, ?, ?, ?, ?)
            """,
            (request_id, actor, event_type, message, json_dumps(metadata)),
        )


def list_maintenance_events(request_id):
    with get_db() as db:
        rows = db.execute(
            "SELECT * FROM maintenance_events WHERE request_id = ? ORDER BY created_at ASC",
            (request_id,),
        ).fetchall()
        events = rows_to_dicts(rows)
        for event in events:
            event["metadata"] = json_loads(event.get("metadata"))
        return events


def create_invoice(org_id, data):
    with get_db() as db:
        next_id = db.execute("SELECT COALESCE(MAX(id), 0) + 1 AS n FROM invoices").fetchone()["n"]
        invoice_number = data.get("invoice_number") or f"INV-{datetime.now(UTC).year}-{next_id:05d}"
        cursor = db.execute(
            """
            INSERT INTO invoices
                (organization_id, tenant_id, vendor_id, invoice_number, invoice_type,
                 description, amount, due_date, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                org_id,
                int(data["tenant_id"]) if data.get("tenant_id") else None,
                int(data["vendor_id"]) if data.get("vendor_id") else None,
                invoice_number,
                data.get("invoice_type", "receivable"),
                data["description"],
                float(data["amount"]),
                data["due_date"],
                data.get("status", "open"),
            ),
        )
        return cursor.lastrowid


def list_invoices(org_id, status=None):
    query = """
        SELECT i.*, t.name AS tenant_name, v.name AS vendor_name
        FROM invoices i
        LEFT JOIN tenants t ON t.id = i.tenant_id
        LEFT JOIN vendors v ON v.id = i.vendor_id
        WHERE i.organization_id = ?
    """
    params = [org_id]
    if status:
        query += " AND i.status = ?"
        params.append(status)
    query += " ORDER BY i.due_date ASC, i.created_at DESC"
    with get_db() as db:
        return rows_to_dicts(db.execute(query, params).fetchall())


def get_invoice(org_id, invoice_id):
    with get_db() as db:
        return row_to_dict(
            db.execute(
                "SELECT * FROM invoices WHERE organization_id = ? AND id = ?",
                (org_id, invoice_id),
            ).fetchone()
        )


def mark_invoice_paid(org_id, invoice_id, amount=None, method="ach", stripe_payment_intent_id=None):
    with get_db() as db:
        invoice = db.execute(
            "SELECT * FROM invoices WHERE organization_id = ? AND id = ?",
            (org_id, invoice_id),
        ).fetchone()
        if not invoice:
            return None
        paid_at = now_iso()
        paid_amount = float(amount if amount is not None else invoice["amount"])
        cursor = db.execute(
            """
            INSERT INTO payments
                (organization_id, invoice_id, tenant_id, amount, method, status,
                 stripe_payment_intent_id, paid_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                org_id,
                invoice_id,
                invoice["tenant_id"],
                paid_amount,
                method,
                "succeeded",
                stripe_payment_intent_id,
                paid_at,
            ),
        )
        db.execute(
            "UPDATE invoices SET status = 'paid', paid_at = ?, updated_at = ? WHERE id = ?",
            (paid_at, paid_at, invoice_id),
        )
        return cursor.lastrowid


def list_payments(org_id):
    with get_db() as db:
        return rows_to_dicts(
            db.execute(
                """
                SELECT p.*, i.invoice_number, i.description, t.name AS tenant_name
                FROM payments p
                JOIN invoices i ON i.id = p.invoice_id
                LEFT JOIN tenants t ON t.id = p.tenant_id
                WHERE p.organization_id = ?
                ORDER BY p.paid_at DESC
                """,
                (org_id,),
            ).fetchall()
        )


def create_contract(org_id, data):
    with get_db() as db:
        cursor = db.execute(
            """
            INSERT INTO contracts
                (organization_id, property_id, tenant_id, vendor_id, title, counterparty,
                 contract_type, value, start_date, end_date, renewal_notice_date, status,
                 document_url)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                org_id,
                int(data["property_id"]) if data.get("property_id") else None,
                int(data["tenant_id"]) if data.get("tenant_id") else None,
                int(data["vendor_id"]) if data.get("vendor_id") else None,
                data["title"],
                data["counterparty"],
                data.get("contract_type", "lease"),
                float(data.get("value") or 0),
                data["start_date"],
                data["end_date"],
                data.get("renewal_notice_date", ""),
                data.get("status", "active"),
                data.get("document_url", ""),
            ),
        )
        return cursor.lastrowid


def list_contracts(org_id):
    with get_db() as db:
        return rows_to_dicts(
            db.execute(
                """
                SELECT c.*, p.name AS property_name, t.name AS tenant_name, v.name AS vendor_name
                FROM contracts c
                LEFT JOIN properties p ON p.id = c.property_id
                LEFT JOIN tenants t ON t.id = c.tenant_id
                LEFT JOIN vendors v ON v.id = c.vendor_id
                WHERE c.organization_id = ?
                ORDER BY c.end_date ASC
                """,
                (org_id,),
            ).fetchall()
        )


def create_document(org_id, data):
    with get_db() as db:
        cursor = db.execute(
            """
            INSERT INTO documents
                (organization_id, property_id, tenant_id, contract_id, title, category,
                 file_name, file_path, storage_policy)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                org_id,
                int(data["property_id"]) if data.get("property_id") else None,
                int(data["tenant_id"]) if data.get("tenant_id") else None,
                int(data["contract_id"]) if data.get("contract_id") else None,
                data["title"],
                data["category"],
                data["file_name"],
                data["file_path"],
                data.get("storage_policy", "local"),
            ),
        )
        return cursor.lastrowid


def list_documents(org_id):
    with get_db() as db:
        return rows_to_dicts(
            db.execute(
                """
                SELECT d.*, p.name AS property_name, t.name AS tenant_name, c.title AS contract_title
                FROM documents d
                LEFT JOIN properties p ON p.id = d.property_id
                LEFT JOIN tenants t ON t.id = d.tenant_id
                LEFT JOIN contracts c ON c.id = d.contract_id
                WHERE d.organization_id = ?
                ORDER BY d.created_at DESC
                """,
                (org_id,),
            ).fetchall()
        )


def create_message(org_id, data):
    with get_db() as db:
        cursor = db.execute(
            """
            INSERT INTO messages
                (organization_id, tenant_id, maintenance_request_id, channel, direction,
                 subject, body, status, sent_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                org_id,
                int(data["tenant_id"]) if data.get("tenant_id") else None,
                int(data["maintenance_request_id"]) if data.get("maintenance_request_id") else None,
                data.get("channel", "email"),
                data.get("direction", "outbound"),
                data["subject"],
                data["body"],
                data.get("status", "sent"),
                data.get("sent_at") or now_iso(),
            ),
        )
        return cursor.lastrowid


def list_messages(org_id):
    with get_db() as db:
        return rows_to_dicts(
            db.execute(
                """
                SELECT m.*, t.name AS tenant_name, r.work_order_number
                FROM messages m
                LEFT JOIN tenants t ON t.id = m.tenant_id
                LEFT JOIN maintenance_requests r ON r.id = m.maintenance_request_id
                WHERE m.organization_id = ?
                ORDER BY m.created_at DESC
                """,
                (org_id,),
            ).fetchall()
        )


def create_content_brief(org_id, data):
    source_text = (data.get("source_text") or "").strip()
    source_title = (data.get("source_title") or "").strip() or source_text[:72] or "Untitled content brief"
    with get_db() as db:
        cursor = db.execute(
            """
            INSERT INTO content_briefs
                (organization_id, source_title, source_text, source_url, brand_family,
                 audience, offer, tone, goal, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                org_id,
                source_title,
                source_text,
                data.get("source_url", ""),
                data.get("brand_family", "NirvanaWorld / TheDigitalPLR / StrayCat.Dog"),
                data.get("audience", "creators, founders, and small teams"),
                data.get("offer", "download the workflow kit"),
                data.get("tone", "calm, practical, direct"),
                data.get("goal", "turn attention into owned audience and CRM follow-up"),
                data.get("status", "generated"),
            ),
        )
        return cursor.lastrowid


def list_content_briefs(org_id, limit=50):
    query = """
        SELECT b.*,
               COUNT(a.id) AS asset_count,
               SUM(CASE WHEN a.status = 'approved' THEN 1 ELSE 0 END) AS approved_assets
        FROM content_briefs b
        LEFT JOIN content_assets a ON a.brief_id = b.id
        WHERE b.organization_id = ?
        GROUP BY b.id
        ORDER BY b.created_at DESC
    """
    params = [org_id]
    if limit:
        query += " LIMIT ?"
        params.append(int(limit))
    with get_db() as db:
        return rows_to_dicts(db.execute(query, params).fetchall())


def get_content_brief(org_id, brief_id):
    with get_db() as db:
        return row_to_dict(
            db.execute(
                """
                SELECT b.*,
                       COUNT(a.id) AS asset_count,
                       SUM(CASE WHEN a.status = 'approved' THEN 1 ELSE 0 END) AS approved_assets
                FROM content_briefs b
                LEFT JOIN content_assets a ON a.brief_id = b.id
                WHERE b.organization_id = ? AND b.id = ?
                GROUP BY b.id
                """,
                (org_id, brief_id),
            ).fetchone()
        )


def create_content_asset(org_id, brief_id, data):
    body = data.get("body", "")
    with get_db() as db:
        cursor = db.execute(
            """
            INSERT INTO content_assets
                (organization_id, brief_id, channel, title, body, status, word_count, metadata)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                org_id,
                int(brief_id),
                data["channel"],
                data["title"],
                body,
                data.get("status", "draft"),
                len(body.split()),
                json_dumps(data.get("metadata")),
            ),
        )
        return cursor.lastrowid


def replace_content_assets(org_id, brief_id, assets):
    with get_db() as db:
        db.execute(
            "DELETE FROM content_assets WHERE organization_id = ? AND brief_id = ?",
            (org_id, brief_id),
        )
        for asset in assets:
            body = asset.get("body", "")
            db.execute(
                """
                INSERT INTO content_assets
                    (organization_id, brief_id, channel, title, body, status, word_count, metadata)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    org_id,
                    int(brief_id),
                    asset["channel"],
                    asset["title"],
                    body,
                    asset.get("status", "draft"),
                    len(body.split()),
                    json_dumps(asset.get("metadata")),
                ),
            )
        db.execute(
            "UPDATE content_briefs SET status = 'generated', updated_at = ? WHERE organization_id = ? AND id = ?",
            (now_iso(), org_id, brief_id),
        )


def list_content_assets(org_id, brief_id=None):
    query = """
        SELECT a.*, b.source_title
        FROM content_assets a
        JOIN content_briefs b ON b.id = a.brief_id
        WHERE a.organization_id = ?
    """
    params = [org_id]
    if brief_id:
        query += " AND a.brief_id = ?"
        params.append(int(brief_id))
    query += """
        ORDER BY
            CASE a.channel
                WHEN 'blog' THEN 1
                WHEN 'x' THEN 2
                WHEN 'linkedin' THEN 3
                WHEN 'facebook' THEN 4
                WHEN 'instagram' THEN 5
                WHEN 'tiktok_script' THEN 6
                WHEN 'youtube_script' THEN 7
                WHEN 'email_newsletter' THEN 8
                WHEN 'lead_magnet' THEN 9
                WHEN 'ebook_chapter' THEN 10
                WHEN 'crm_follow_up' THEN 11
                WHEN 'ai_avatar_video_script' THEN 12
                ELSE 99
            END,
            a.created_at ASC
    """
    with get_db() as db:
        assets = rows_to_dicts(db.execute(query, params).fetchall())
        for asset in assets:
            asset["metadata"] = json_loads(asset.get("metadata"))
        return assets


def update_content_asset_status(org_id, asset_id, status):
    with get_db() as db:
        db.execute(
            """
            UPDATE content_assets
            SET status = ?, updated_at = ?
            WHERE organization_id = ? AND id = ?
            """,
            (status, now_iso(), org_id, asset_id),
        )


def content_metrics(org_id):
    with get_db() as db:
        row = db.execute(
            """
            SELECT
                COUNT(DISTINCT b.id) AS briefs,
                COUNT(a.id) AS assets,
                SUM(CASE WHEN a.status = 'approved' THEN 1 ELSE 0 END) AS approved_assets,
                COUNT(DISTINCT a.channel) AS channels
            FROM content_briefs b
            LEFT JOIN content_assets a ON a.brief_id = b.id
            WHERE b.organization_id = ?
            """,
            (org_id,),
        ).fetchone()
    return {
        "briefs": int((row and row["briefs"]) or 0),
        "assets": int((row and row["assets"]) or 0),
        "approved_assets": int((row and row["approved_assets"]) or 0),
        "channels": int((row and row["channels"]) or 0),
    }


def record_usage(org_id, event_type, quantity=1, metadata=None):
    with get_db() as db:
        db.execute(
            """
            INSERT INTO usage_events (organization_id, event_type, quantity, metadata)
            VALUES (?, ?, ?, ?)
            """,
            (org_id, event_type, int(quantity), json_dumps(metadata)),
        )


def usage_summary(org_id):
    month_start = date.today().replace(day=1).isoformat()
    with get_db() as db:
        rows = db.execute(
            """
            SELECT event_type, SUM(quantity) AS total
            FROM usage_events
            WHERE organization_id = ? AND date(created_at) >= date(?)
            GROUP BY event_type
            ORDER BY event_type
            """,
            (org_id, month_start),
        ).fetchall()
        return {row["event_type"]: row["total"] for row in rows}


def replace_tenant_risk_alert(org_id, tenant_id, alert):
    with get_db() as db:
        db.execute(
            """
            UPDATE risk_alerts
            SET status = 'superseded', updated_at = ?
            WHERE organization_id = ? AND tenant_id = ? AND status = 'open'
            """,
            (now_iso(), org_id, tenant_id),
        )
        db.execute(
            """
            INSERT INTO risk_alerts
                (organization_id, tenant_id, alert_type, severity, score, recommendation, drivers)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                org_id,
                tenant_id,
                alert["alert_type"],
                alert["severity"],
                int(alert["score"]),
                alert["recommendation"],
                json.dumps(alert.get("drivers", [])),
            ),
        )
        db.execute(
            """
            UPDATE tenants
            SET risk_score = ?, renewal_probability = ?, updated_at = ?
            WHERE organization_id = ? AND id = ?
            """,
            (
                int(alert["score"]),
                int(alert.get("renewal_probability", 100 - int(alert["score"]))),
                now_iso(),
                org_id,
                tenant_id,
            ),
        )


def list_risk_alerts(org_id, status="open"):
    query = """
        SELECT r.*, t.name AS tenant_name, t.email, t.lease_end, p.name AS property_name,
               u.unit_label
        FROM risk_alerts r
        JOIN tenants t ON t.id = r.tenant_id
        JOIN properties p ON p.id = t.property_id
        LEFT JOIN units u ON u.id = t.unit_id
        WHERE r.organization_id = ?
    """
    params = [org_id]
    if status:
        query += " AND r.status = ?"
        params.append(status)
    query += " ORDER BY r.score DESC, r.created_at DESC"
    with get_db() as db:
        alerts = rows_to_dicts(db.execute(query, params).fetchall())
        for alert in alerts:
            alert["drivers"] = json_loads(alert.get("drivers"), [])
        return alerts


def tenant_operational_snapshot(org_id, tenant_id):
    with get_db() as db:
        row = db.execute(
            """
            SELECT
                SUM(CASE WHEN m.status NOT IN ('completed', 'cancelled') THEN 1 ELSE 0 END) AS open_requests,
                SUM(CASE WHEN m.urgency IN ('high', 'emergency') THEN 1 ELSE 0 END) AS urgent_requests,
                SUM(CASE WHEN m.category = 'complaint' THEN 1 ELSE 0 END) AS complaints
            FROM maintenance_requests m
            WHERE m.organization_id = ? AND m.tenant_id = ?
            """,
            (org_id, tenant_id),
        ).fetchone()
        invoice_row = db.execute(
            """
            SELECT
                SUM(CASE WHEN status != 'paid' AND date(due_date) < date('now') THEN 1 ELSE 0 END) AS overdue_invoices,
                COALESCE(SUM(CASE WHEN status != 'paid' THEN amount ELSE 0 END), 0) AS balance
            FROM invoices
            WHERE organization_id = ? AND tenant_id = ?
            """,
            (org_id, tenant_id),
        ).fetchone()
        return {
            "open_requests": int((row and row["open_requests"]) or 0),
            "urgent_requests": int((row and row["urgent_requests"]) or 0),
            "complaints": int((row and row["complaints"]) or 0),
            "overdue_invoices": int((invoice_row and invoice_row["overdue_invoices"]) or 0),
            "balance": float((invoice_row and invoice_row["balance"]) or 0),
        }


def dashboard_metrics(org_id):
    with get_db() as db:
        unit_row = db.execute(
            """
            SELECT COUNT(*) AS total_units,
                   SUM(CASE WHEN status = 'occupied' THEN 1 ELSE 0 END) AS occupied_units
            FROM units
            WHERE organization_id = ?
            """,
            (org_id,),
        ).fetchone()
        revenue_row = db.execute(
            """
            SELECT COALESCE(SUM(monthly_rent), 0) AS monthly_revenue,
                   COALESCE(AVG(satisfaction_score), 0) AS satisfaction
            FROM tenants
            WHERE organization_id = ? AND status = 'active'
            """,
            (org_id,),
        ).fetchone()
        request_row = db.execute(
            """
            SELECT COUNT(*) AS open_requests,
                   SUM(CASE WHEN urgency IN ('high', 'emergency') THEN 1 ELSE 0 END) AS urgent_requests
            FROM maintenance_requests
            WHERE organization_id = ? AND status NOT IN ('completed', 'cancelled')
            """,
            (org_id,),
        ).fetchone()
        invoice_row = db.execute(
            """
            SELECT
                COALESCE(SUM(CASE WHEN status != 'paid' THEN amount ELSE 0 END), 0) AS outstanding,
                COALESCE(SUM(CASE WHEN status = 'paid'
                    AND strftime('%Y-%m', paid_at) = strftime('%Y-%m', 'now')
                    THEN amount ELSE 0 END), 0) AS collected_month
            FROM invoices
            WHERE organization_id = ?
            """,
            (org_id,),
        ).fetchone()
        risk_row = db.execute(
            """
            SELECT COUNT(*) AS open_alerts,
                   SUM(CASE WHEN severity IN ('high', 'critical') THEN 1 ELSE 0 END) AS high_alerts
            FROM risk_alerts
            WHERE organization_id = ? AND status = 'open'
            """,
            (org_id,),
        ).fetchone()
        category_rows = db.execute(
            """
            SELECT category, COUNT(*) AS total
            FROM maintenance_requests
            WHERE organization_id = ?
            GROUP BY category
            ORDER BY total DESC
            LIMIT 6
            """,
            (org_id,),
        ).fetchall()

    total_units = int(unit_row["total_units"] or 0)
    occupied_units = int(unit_row["occupied_units"] or 0)
    occupancy = round((occupied_units / total_units) * 100, 1) if total_units else 0
    return {
        "total_units": total_units,
        "occupied_units": occupied_units,
        "vacant_units": max(total_units - occupied_units, 0),
        "occupancy": occupancy,
        "monthly_revenue": float(revenue_row["monthly_revenue"] or 0),
        "tenant_satisfaction": round(float(revenue_row["satisfaction"] or 0), 1),
        "open_maintenance": int(request_row["open_requests"] or 0),
        "urgent_maintenance": int(request_row["urgent_requests"] or 0),
        "outstanding_invoices": float(invoice_row["outstanding"] or 0),
        "collected_month": float(invoice_row["collected_month"] or 0),
        "risk_alerts": int(risk_row["open_alerts"] or 0),
        "high_risk_alerts": int(risk_row["high_alerts"] or 0),
        "maintenance_categories": rows_to_dicts(category_rows),
    }


def get_setting(org_id, key, default=""):
    with get_db() as db:
        row = db.execute(
            "SELECT value FROM settings WHERE organization_id = ? AND key = ?",
            (org_id, key),
        ).fetchone()
        return row["value"] if row else default


def set_setting(org_id, key, value):
    with get_db() as db:
        db.execute(
            """
            INSERT INTO settings (organization_id, key, value, updated_at)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(organization_id, key)
            DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
            """,
            (org_id, key, value, now_iso()),
        )


def seed_demo_data(force=False):
    """Create a realistic operating portfolio for local demos and tests."""
    init_db()
    org_id = get_default_org_id()
    with get_db() as db:
        existing = db.execute(
            "SELECT COUNT(*) AS c FROM properties WHERE organization_id = ?",
            (org_id,),
        ).fetchone()["c"]
    if existing and not force:
        return org_id

    today = date.today()
    property_a = create_property(
        org_id,
        {
            "name": "Harbor Heights",
            "address": "1200 Harbor Way",
            "city": "Austin",
            "state": "TX",
            "postal_code": "78701",
            "asset_type": "multifamily",
            "manager_name": "Maya Chen",
            "market_rent": 2450,
        },
    )
    property_b = create_property(
        org_id,
        {
            "name": "Cedar Row",
            "address": "88 Cedar Street",
            "city": "Denver",
            "state": "CO",
            "postal_code": "80202",
            "asset_type": "mixed-use",
            "manager_name": "Jordan Ellis",
            "market_rent": 3100,
        },
    )
    units = []
    for property_id, labels, rent in [
        (property_a, ["101", "102", "201", "202"], 2450),
        (property_b, ["A", "B", "C"], 3100),
    ]:
        for label in labels:
            units.append(
                create_unit(
                    org_id,
                    {
                        "property_id": property_id,
                        "unit_label": label,
                        "beds": 2,
                        "baths": 2,
                        "sqft": 980,
                        "target_rent": rent,
                    },
                )
            )

    tenant_1 = create_tenant(
        org_id,
        {
            "property_id": property_a,
            "unit_id": units[0],
            "name": "Avery Brooks",
            "email": "avery@example.com",
            "phone": "+1 512 555 0101",
            "lease_start": (today - timedelta(days=220)).isoformat(),
            "lease_end": (today + timedelta(days=44)).isoformat(),
            "monthly_rent": 2450,
            "deposit_balance": 2450,
            "payment_status": "current",
            "satisfaction_score": 91,
        },
    )
    tenant_2 = create_tenant(
        org_id,
        {
            "property_id": property_a,
            "unit_id": units[1],
            "name": "Sam Rivera",
            "email": "sam@example.com",
            "phone": "+1 512 555 0144",
            "lease_start": (today - timedelta(days=300)).isoformat(),
            "lease_end": (today + timedelta(days=31)).isoformat(),
            "monthly_rent": 2395,
            "deposit_balance": 2395,
            "payment_status": "late",
            "satisfaction_score": 58,
        },
    )
    tenant_3 = create_tenant(
        org_id,
        {
            "property_id": property_b,
            "unit_id": units[4],
            "name": "Lena Patel",
            "email": "lena@example.com",
            "phone": "+1 303 555 0188",
            "lease_start": (today - timedelta(days=120)).isoformat(),
            "lease_end": (today + timedelta(days=245)).isoformat(),
            "monthly_rent": 3180,
            "deposit_balance": 3180,
            "payment_status": "current",
            "satisfaction_score": 84,
        },
    )

    plumbing = create_vendor(
        org_id,
        {
            "name": "BlueLine Plumbing",
            "category": "plumbing",
            "contact_name": "Nora Kim",
            "email": "dispatch@blueline.example",
            "phone": "+1 512 555 0199",
            "service_area": "Austin metro",
            "rating": 4.9,
            "sla_hours": 4,
            "cost_tier": "standard",
            "insurance_expires": (today + timedelta(days=120)).isoformat(),
        },
    )
    create_vendor(
        org_id,
        {
            "name": "BrightSpark Electric",
            "category": "electrical",
            "contact_name": "Dana Fox",
            "email": "ops@brightspark.example",
            "phone": "+1 303 555 0195",
            "service_area": "Denver",
            "rating": 4.7,
            "sla_hours": 8,
            "cost_tier": "premium",
            "insurance_expires": (today + timedelta(days=240)).isoformat(),
        },
    )
    create_vendor(
        org_id,
        {
            "name": "Northstar HVAC",
            "category": "hvac",
            "contact_name": "Miles Hart",
            "email": "service@northstar.example",
            "phone": "+1 512 555 0166",
            "service_area": "Austin and Denver",
            "rating": 4.6,
            "sla_hours": 12,
            "cost_tier": "standard",
            "insurance_expires": (today + timedelta(days=90)).isoformat(),
        },
    )

    request_id = create_maintenance_request(
        org_id,
        {
            "property_id": property_a,
            "unit_id": units[1],
            "tenant_id": tenant_2,
            "vendor_id": plumbing,
            "title": "Kitchen sink leak",
            "description": "Water is pooling under the kitchen sink and cabinet floor is wet.",
            "category": "plumbing",
            "urgency": "high",
            "priority_score": 88,
            "estimated_cost": 375,
            "ai_summary": "Likely active plumbing leak under sink with cabinet water exposure.",
            "ai_recommendation": "Dispatch plumbing vendor within 4 hours and update tenant after assignment.",
        },
    )
    add_maintenance_event(request_id, "Maintenance AI", "triaged", "Classified as high urgency plumbing.")
    create_message(
        org_id,
        {
            "tenant_id": tenant_2,
            "maintenance_request_id": request_id,
            "subject": "Work order created: kitchen sink leak",
            "body": "We created a high-priority work order and assigned BlueLine Plumbing.",
            "status": "sent",
        },
    )

    create_invoice(
        org_id,
        {
            "tenant_id": tenant_2,
            "invoice_type": "receivable",
            "description": "June rent balance",
            "amount": 2395,
            "due_date": (today - timedelta(days=7)).isoformat(),
            "status": "open",
        },
    )
    invoice_id = create_invoice(
        org_id,
        {
            "tenant_id": tenant_1,
            "invoice_type": "receivable",
            "description": "June rent",
            "amount": 2450,
            "due_date": today.isoformat(),
            "status": "open",
        },
    )
    mark_invoice_paid(org_id, invoice_id, method="ach")
    create_contract(
        org_id,
        {
            "property_id": property_a,
            "tenant_id": tenant_1,
            "title": "Avery Brooks Lease",
            "counterparty": "Avery Brooks",
            "contract_type": "lease",
            "value": 29400,
            "start_date": (today - timedelta(days=220)).isoformat(),
            "end_date": (today + timedelta(days=44)).isoformat(),
            "renewal_notice_date": (today + timedelta(days=14)).isoformat(),
        },
    )
    create_contract(
        org_id,
        {
            "property_id": property_b,
            "vendor_id": plumbing,
            "title": "Preferred Plumbing MSA",
            "counterparty": "BlueLine Plumbing",
            "contract_type": "vendor",
            "value": 18000,
            "start_date": (today - timedelta(days=40)).isoformat(),
            "end_date": (today + timedelta(days=325)).isoformat(),
            "renewal_notice_date": (today + timedelta(days=270)).isoformat(),
        },
    )
    from services.content_ai import generate_content_bundle

    brief_id = create_content_brief(
        org_id,
        {
            "source_title": "Create once, repurpose everywhere",
            "source_text": (
                "NirvanaWorld, TheDigitalPLR, and StrayCat.Dog need a creator workflow "
                "that turns one useful content idea into blog, social, video, email, "
                "lead magnet, ebook, CRM, and AI avatar assets without starting from scratch."
            ),
            "brand_family": "NirvanaWorld / TheDigitalPLR / StrayCat.Dog",
            "audience": "solo creators, PLR buyers, wellness builders, and rescue community supporters",
            "offer": "download the repurposing workflow kit",
            "goal": "capture leads and keep every subscriber moving through CRM follow-up",
        },
    )
    replace_content_assets(
        org_id,
        brief_id,
        generate_content_bundle(
            {
                "source_title": "Create once, repurpose everywhere",
                "source_text": (
                    "NirvanaWorld, TheDigitalPLR, and StrayCat.Dog need a creator workflow "
                    "that turns one useful content idea into blog, social, video, email, "
                    "lead magnet, ebook, CRM, and AI avatar assets without starting from scratch."
                ),
                "brand_family": "NirvanaWorld / TheDigitalPLR / StrayCat.Dog",
                "audience": "solo creators, PLR buyers, wellness builders, and rescue community supporters",
                "offer": "download the repurposing workflow kit",
                "goal": "capture leads and keep every subscriber moving through CRM follow-up",
            }
        ),
    )
    record_usage(org_id, "maintenance_ai_triage", 1, {"request_id": request_id})
    record_usage(org_id, "tenant_messages", 1, {"tenant_id": tenant_2})
    record_usage(org_id, "retention_scores", 3)
    record_usage(org_id, "content_assets_generated", 12, {"brief_id": brief_id})
    return org_id
