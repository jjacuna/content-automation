import io
import os
import tempfile
import unittest
import zipfile


TEST_DATA_DIR = tempfile.TemporaryDirectory()
os.environ["DATABASE_PATH"] = os.path.join(TEST_DATA_DIR.name, "property-os-test.db")
os.environ["SECRET_KEY"] = "test-secret"
os.environ["ADMIN_USER"] = "admin"
os.environ["ADMIN_PASSWORD"] = "admin"
os.environ["STRIPE_SECRET_KEY"] = ""
os.environ["AUTO_SEED_DEMO"] = "0"
os.environ["UPLOAD_FOLDER"] = os.path.join(TEST_DATA_DIR.name, "uploads")

from app import app
from models import (
    create_invoice,
    get_db,
    get_invoice,
    list_content_assets,
    list_content_briefs,
    list_maintenance_events,
    list_messages,
    list_payments,
    list_properties,
    list_tenants,
    seed_demo_data,
)


class PropPilotAppTest(unittest.TestCase):
    def setUp(self):
        self.client = app.test_client()
        with get_db() as db:
            for table in [
                "risk_alerts",
                "usage_events",
                "messages",
                "content_assets",
                "content_briefs",
                "documents",
                "contracts",
                "payments",
                "invoices",
                "maintenance_events",
                "maintenance_requests",
                "vendors",
                "tenants",
                "units",
                "properties",
                "settings",
            ]:
                db.execute(f"DELETE FROM {table}")

    def login(self):
        return self.client.post(
            "/login",
            data={"username": "admin", "password": "admin"},
            follow_redirects=False,
        )

    def test_health_and_auth_flow(self):
        self.assertEqual(self.client.get("/api/health").status_code, 200)

        redirected = self.client.get("/")
        self.assertEqual(redirected.status_code, 302)
        self.assertIn("/login", redirected.location)

        bad_login = self.client.post("/login", data={"username": "admin", "password": "wrong"})
        self.assertEqual(bad_login.status_code, 401)
        self.assertIn(b"Invalid credentials", bad_login.data)

        good_login = self.login()
        self.assertEqual(good_login.status_code, 302)

    def test_authenticated_pages_render(self):
        seed_demo_data()
        self.login()

        for path, marker in [
            ("/", b"Operating snapshot"),
            ("/properties", b"Portfolio"),
            ("/tenants", b"Tenant book"),
            ("/maintenance", b"Work orders"),
            ("/vendors", b"Dispatch roster"),
            ("/finance", b"Invoices"),
            ("/contracts", b"Contract register"),
            ("/documents", b"Vault"),
            ("/communications", b"Message log"),
            ("/content", b"Content Engine"),
            ("/retention", b"Tenant predictions"),
            ("/billing", b"Subscription and usage"),
            ("/settings", b"Company, brand, and policies"),
        ]:
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertEqual(response.status_code, 200)
                self.assertIn(marker, response.data)

    def test_maintenance_ai_creates_work_order_and_message(self):
        org_id = seed_demo_data()
        self.login()
        tenant = list_tenants(org_id, "active")[0]

        response = self.client.post(
            "/api/maintenance/intake",
            json={
                "tenant_id": tenant["id"],
                "property_id": tenant["property_id"],
                "unit_id": tenant["unit_id"],
                "title": "Bathroom leak",
                "description": "There is water leaking under the bathroom sink and the cabinet is wet.",
            },
        )
        self.assertEqual(response.status_code, 200)
        payload = response.get_json()
        self.assertTrue(payload["success"])
        request_item = payload["request"]
        self.assertEqual(request_item["category"], "plumbing")
        self.assertIn(request_item["urgency"], {"high", "emergency"})
        self.assertTrue(request_item["work_order_number"].startswith("WO-"))
        self.assertIsNotNone(request_item["vendor_id"])

        events = list_maintenance_events(request_item["id"])
        self.assertTrue(any(event["event_type"] == "tool_call" for event in events))
        messages = list_messages(org_id)
        self.assertTrue(any(str(request_item["work_order_number"]) in message["subject"] for message in messages))

    def test_content_engine_generates_full_repurposing_bundle(self):
        org_id = seed_demo_data()
        self.login()

        response = self.client.post(
            "/api/content/generate",
            json={
                "source_title": "Create once, repurpose everywhere",
                "source_text": (
                    "NirvanaWorld, TheDigitalPLR, and StrayCat.Dog should turn one idea "
                    "into blog, social, video, email, lead magnet, ebook, CRM, and avatar scripts."
                ),
                "brand_family": "NirvanaWorld / TheDigitalPLR / StrayCat.Dog",
                "audience": "creators and digital product buyers",
                "offer": "download the workflow kit",
            },
        )
        self.assertEqual(response.status_code, 200)
        payload = response.get_json()
        self.assertTrue(payload["success"])
        self.assertEqual(payload["asset_count"], 12)

        channels = {asset["channel"] for asset in payload["assets"]}
        self.assertEqual(
            channels,
            {
                "blog",
                "x",
                "linkedin",
                "facebook",
                "instagram",
                "tiktok_script",
                "youtube_script",
                "email_newsletter",
                "lead_magnet",
                "ebook_chapter",
                "crm_follow_up",
                "ai_avatar_video_script",
            },
        )
        self.assertTrue(any("CRM Sequence" in asset["body"] for asset in payload["assets"]))
        self.assertTrue(any("Avatar Direction" in asset["body"] for asset in payload["assets"]))

        brief_id = payload["brief"]["id"]
        detail = self.client.get(f"/content/{brief_id}")
        self.assertEqual(detail.status_code, 200)
        self.assertIn(b"Generated assets", detail.data)
        self.assertEqual(len(list_content_assets(org_id, brief_id)), 12)
        self.assertTrue(list_content_briefs(org_id))

    def test_retention_engine_scores_high_risk_tenant(self):
        seed_demo_data()
        self.login()
        response = self.client.post("/api/retention/refresh")
        self.assertEqual(response.status_code, 200)
        payload = response.get_json()
        self.assertTrue(payload["success"])
        self.assertTrue(any(alert["severity"] in {"high", "critical"} for alert in payload["alerts"]))
        self.assertTrue(any("Payment status" in " ".join(alert["drivers"]) for alert in payload["alerts"]))

    def test_invoice_payment_records_payment(self):
        org_id = seed_demo_data()
        self.login()
        tenant = list_tenants(org_id, "active")[0]
        invoice_id = create_invoice(
            org_id,
            {
                "tenant_id": tenant["id"],
                "description": "Parking add-on",
                "amount": 125,
                "due_date": "2026-06-30",
            },
        )

        response = self.client.post(f"/finance/invoices/{invoice_id}/pay", follow_redirects=False)
        self.assertEqual(response.status_code, 302)
        self.assertEqual(get_invoice(org_id, invoice_id)["status"], "paid")
        self.assertTrue(any(payment["invoice_id"] == invoice_id for payment in list_payments(org_id)))

    def test_billing_checkout_requires_stripe_configuration(self):
        seed_demo_data()
        self.login()
        response = self.client.post("/api/billing/checkout", json={"plan": "operations"})
        self.assertEqual(response.status_code, 503)
        self.assertIn("Stripe is not configured", response.get_json()["error"])

    def test_project_files_zip_download(self):
        seed_demo_data()
        self.assertEqual(self.client.get("/download/project-files.zip").status_code, 302)
        self.login()
        response = self.client.get("/download/project-files.zip")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.mimetype, "application/zip")

        with zipfile.ZipFile(io.BytesIO(response.data)) as archive:
            names = set(archive.namelist())

        self.assertIn("proppilot-os/app.py", names)
        self.assertIn("proppilot-os/models.py", names)
        self.assertIn("proppilot-os/services/content_ai.py", names)
        self.assertIn("proppilot-os/services/property_ai.py", names)
        self.assertIn("proppilot-os/templates/base.html", names)
        self.assertIn("proppilot-os/templates/content.html", names)
        self.assertIn("proppilot-os/templates/content_detail.html", names)
        self.assertIn("proppilot-os/static/css/custom.css", names)
        self.assertIn("proppilot-os/tests/test_app.py", names)
        self.assertIn("proppilot-os/.env.example", names)
        self.assertNotIn("proppilot-os/.env", names)
        self.assertFalse(any("/.git/" in name for name in names))
        self.assertFalse(any("/.venv/" in name for name in names))
        self.assertFalse(any(name.endswith(".db") for name in names))


if __name__ == "__main__":
    unittest.main()
