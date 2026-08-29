"""
PropPilot OS — property management operating system.

Flask keeps the deployment simple while the product surface covers the work
property managers actually live in: tenants, properties, maintenance, vendors,
finance, documents, communication, retention, billing, and executive reporting.
"""

import io
import json
import os
import zipfile
from datetime import UTC, date, datetime
from functools import wraps
from pathlib import Path

from dotenv import load_dotenv
from flask import (
    Flask,
    Response,
    flash,
    jsonify,
    redirect,
    render_template,
    request,
    send_file,
    session,
    url_for,
)
from werkzeug.utils import secure_filename

load_dotenv()

from models import (
    add_maintenance_event,
    authenticate_user,
    create_contract,
    create_content_brief,
    create_document,
    create_invoice,
    create_maintenance_request,
    create_message,
    create_property,
    create_tenant,
    create_unit,
    create_vendor,
    dashboard_metrics,
    content_metrics,
    get_default_org_id,
    get_content_brief,
    get_invoice,
    get_maintenance_request,
    get_organization,
    get_property,
    get_setting,
    get_tenant,
    get_user,
    get_vendor,
    init_db,
    list_contracts,
    list_content_assets,
    list_content_briefs,
    list_documents,
    list_invoices,
    list_maintenance_events,
    list_maintenance_requests,
    list_messages,
    list_payments,
    list_properties,
    list_risk_alerts,
    list_tenants,
    list_units,
    list_vendors,
    mark_invoice_paid,
    record_usage,
    replace_tenant_risk_alert,
    replace_content_assets,
    seed_demo_data,
    set_setting,
    tenant_operational_snapshot,
    update_content_asset_status,
    update_maintenance_request,
    update_organization,
    update_tenant,
    usage_summary,
)
from services.content_ai import CHANNELS, generate_content_bundle
from services.property_ai import tenant_retention_alert, triage_maintenance


ARCHIVE_EXCLUDED_DIRS = {
    ".git",
    ".gstack",
    ".pytest_cache",
    ".venv",
    "__pycache__",
    "instance",
    "node_modules",
    "uploads",
}
ARCHIVE_EXCLUDED_FILES = {".DS_Store", ".env"}
ARCHIVE_EXCLUDED_SUFFIXES = {".db", ".pyc", ".pyo", ".sqlite", ".sqlite3", ".zip"}


PLANS = {
    "starter": {
        "name": "Starter",
        "price": 149,
        "stripe_env": "STRIPE_PRICE_STARTER",
        "unit_limit": 75,
        "ai_triage_limit": 250,
        "features": ["Tenant CRM", "Maintenance AI", "Executive dashboard", "Invoices"],
    },
    "operations": {
        "name": "Operations",
        "price": 399,
        "stripe_env": "STRIPE_PRICE_OPERATIONS",
        "unit_limit": 350,
        "ai_triage_limit": 1500,
        "features": ["Vendor routing", "Retention engine", "Contracts", "Usage analytics"],
    },
    "portfolio": {
        "name": "Portfolio",
        "price": 899,
        "stripe_env": "STRIPE_PRICE_PORTFOLIO",
        "unit_limit": 1500,
        "ai_triage_limit": 7500,
        "features": ["Multi-market ops", "White label", "Priority routing", "Executive exports"],
    },
    "white_label": {
        "name": "White Label",
        "price": 2499,
        "stripe_env": "STRIPE_PRICE_WHITE_LABEL",
        "unit_limit": 10000,
        "ai_triage_limit": 50000,
        "features": ["Custom brand", "Custom domain", "Dedicated onboarding", "Premium support"],
    },
}


def currency(value):
    return "${:,.0f}".format(float(value or 0))


def short_date(value):
    if not value:
        return ""
    try:
        return datetime.fromisoformat(str(value).replace("Z", "+00:00")).strftime("%b %-d, %Y")
    except ValueError:
        return str(value)[:10]


def required_form(*fields):
    missing = [field for field in fields if not (request.form.get(field) or "").strip()]
    if missing:
        flash(f"Missing required field: {', '.join(missing)}", "error")
        return False
    return True


def should_include_archive_file(project_root, file_path):
    if file_path.is_symlink() or not file_path.is_file():
        return False
    relative_path = file_path.relative_to(project_root)
    if any(part in ARCHIVE_EXCLUDED_DIRS for part in relative_path.parts):
        return False
    if file_path.name in ARCHIVE_EXCLUDED_FILES:
        return False
    if file_path.name.startswith(".env.") and file_path.name != ".env.example":
        return False
    return file_path.suffix.lower() not in ARCHIVE_EXCLUDED_SUFFIXES


def build_project_archive(project_root):
    archive_buffer = io.BytesIO()
    with zipfile.ZipFile(archive_buffer, "w", zipfile.ZIP_DEFLATED) as archive:
        for file_path in sorted(project_root.rglob("*")):
            if not should_include_archive_file(project_root, file_path):
                continue
            archive_name = Path("proppilot-os") / file_path.relative_to(project_root)
            archive.write(file_path, archive_name.as_posix())
    archive_buffer.seek(0)
    return archive_buffer


def create_app():
    app = Flask(__name__)
    app.secret_key = os.getenv("SECRET_KEY", "dev-secret-change-in-production")
    app.config["UPLOAD_FOLDER"] = os.getenv("UPLOAD_FOLDER", str(Path(app.root_path) / "uploads"))
    app.config["MAX_CONTENT_LENGTH"] = int(os.getenv("MAX_UPLOAD_MB", "16")) * 1024 * 1024
    Path(app.config["UPLOAD_FOLDER"]).mkdir(parents=True, exist_ok=True)

    init_db()
    if os.getenv("AUTO_SEED_DEMO", "0") == "1":
        seed_demo_data()

    app.jinja_env.filters["currency"] = currency
    app.jinja_env.filters["short_date"] = short_date

    def current_org_id():
        return session.get("organization_id") or get_default_org_id()

    def current_org():
        org_id = current_org_id()
        return get_organization(org_id) if org_id else None

    def login_required(f):
        @wraps(f)
        def decorated(*args, **kwargs):
            if not session.get("user_id"):
                return redirect(url_for("login_page", next=request.path))
            return f(*args, **kwargs)

        return decorated

    @app.context_processor
    def inject_globals():
        org = current_org()
        user = get_user(session["user_id"]) if session.get("user_id") else None
        return {
            "app_name": (org or {}).get("brand_name", "PropPilot OS"),
            "organization": org,
            "current_user": user,
            "plans": PLANS,
            "today": date.today().isoformat(),
            "current_year": datetime.now().year,
        }

    @app.route("/login", methods=["GET"])
    def login_page():
        if session.get("user_id"):
            return redirect(url_for("dashboard"))
        return render_template("login.html", current_page="login")

    @app.route("/login", methods=["POST"])
    def login():
        identifier = request.form.get("username", "").strip()
        password = request.form.get("password", "")
        user = authenticate_user(identifier, password)
        if not user:
            return render_template("login.html", current_page="login", error="Invalid credentials"), 401
        session.clear()
        session["user_id"] = user["id"]
        session["organization_id"] = user["organization_id"]
        session["role"] = user["role"]
        return redirect(request.args.get("next") or url_for("dashboard"))

    @app.route("/logout")
    def logout():
        session.clear()
        return redirect(url_for("login_page"))

    @app.route("/")
    @login_required
    def dashboard():
        org_id = current_org_id()
        metrics = dashboard_metrics(org_id)
        return render_template(
            "dashboard.html",
            metrics=metrics,
            content=content_metrics(org_id),
            content_briefs=list_content_briefs(org_id, 5),
            requests=list_maintenance_requests(org_id)[:8],
            alerts=list_risk_alerts(org_id)[:6],
            invoices=list_invoices(org_id)[:8],
            current_page="dashboard",
        )

    @app.route("/properties", methods=["GET", "POST"])
    @login_required
    def properties_page():
        org_id = current_org_id()
        if request.method == "POST":
            if required_form("name", "address", "city", "state", "postal_code"):
                property_id = create_property(org_id, request.form.to_dict())
                flash("Property created", "success")
                return redirect(url_for("property_detail", property_id=property_id))
        return render_template(
            "properties.html",
            properties=list_properties(org_id),
            units=list_units(org_id),
            current_page="properties",
        )

    @app.route("/properties/<int:property_id>", methods=["GET", "POST"])
    @login_required
    def property_detail(property_id):
        org_id = current_org_id()
        property_item = get_property(org_id, property_id)
        if not property_item:
            flash("Property not found", "error")
            return redirect(url_for("properties_page"))
        if request.method == "POST":
            if required_form("unit_label"):
                data = request.form.to_dict()
                data["property_id"] = property_id
                create_unit(org_id, data)
                flash("Unit created", "success")
                return redirect(url_for("property_detail", property_id=property_id))
        tenants = [tenant for tenant in list_tenants(org_id) if tenant["property_id"] == property_id]
        requests = [item for item in list_maintenance_requests(org_id) if item["property_id"] == property_id]
        return render_template(
            "property_detail.html",
            property_item=property_item,
            units=list_units(org_id, property_id),
            tenants=tenants,
            requests=requests,
            current_page="properties",
        )

    @app.route("/tenants", methods=["GET", "POST"])
    @login_required
    def tenants_page():
        org_id = current_org_id()
        if request.method == "POST":
            if required_form("property_id", "name", "email", "lease_start", "lease_end", "monthly_rent"):
                create_tenant(org_id, request.form.to_dict())
                flash("Tenant created", "success")
                return redirect(url_for("tenants_page"))
        return render_template(
            "tenants.html",
            tenants=list_tenants(org_id),
            properties=list_properties(org_id),
            units=list_units(org_id),
            current_page="tenants",
        )

    @app.route("/tenants/<int:tenant_id>", methods=["GET", "POST"])
    @login_required
    def tenant_detail(tenant_id):
        org_id = current_org_id()
        tenant = get_tenant(org_id, tenant_id)
        if not tenant:
            flash("Tenant not found", "error")
            return redirect(url_for("tenants_page"))
        if request.method == "POST":
            update_tenant(org_id, tenant_id, **request.form.to_dict())
            flash("Tenant updated", "success")
            return redirect(url_for("tenant_detail", tenant_id=tenant_id))
        requests = [item for item in list_maintenance_requests(org_id) if item.get("tenant_id") == tenant_id]
        invoices = [item for item in list_invoices(org_id) if item.get("tenant_id") == tenant_id]
        messages = [item for item in list_messages(org_id) if item.get("tenant_id") == tenant_id]
        return render_template(
            "tenant_detail.html",
            tenant=tenant,
            requests=requests,
            invoices=invoices,
            messages=messages,
            current_page="tenants",
        )

    @app.route("/maintenance", methods=["GET", "POST"])
    @login_required
    def maintenance_page():
        org_id = current_org_id()
        if request.method == "POST":
            result = create_ai_work_order(org_id, request.form.to_dict())
            if isinstance(result, Response):
                return result
            flash(f"Work order {result['work_order_number']} created", "success")
            return redirect(url_for("maintenance_detail", request_id=result["id"]))
        return render_template(
            "maintenance.html",
            requests=list_maintenance_requests(org_id),
            tenants=list_tenants(org_id, "active"),
            properties=list_properties(org_id),
            units=list_units(org_id),
            vendors=list_vendors(org_id),
            current_page="maintenance",
        )

    @app.route("/maintenance/<int:request_id>", methods=["GET", "POST"])
    @login_required
    def maintenance_detail(request_id):
        org_id = current_org_id()
        item = get_maintenance_request(org_id, request_id)
        if not item:
            flash("Work order not found", "error")
            return redirect(url_for("maintenance_page"))
        if request.method == "POST":
            action = request.form.get("action")
            if action == "status":
                new_status = request.form.get("status", "open")
                completed_at = datetime.now(UTC).isoformat() if new_status == "completed" else None
                update_maintenance_request(org_id, request_id, status=new_status, completed_at=completed_at)
                add_maintenance_event(request_id, session.get("role", "operator"), "status", f"Status changed to {new_status}.")
                if item.get("tenant_id"):
                    create_message(
                        org_id,
                        {
                            "tenant_id": item["tenant_id"],
                            "maintenance_request_id": request_id,
                            "subject": f"{item['work_order_number']} status update",
                            "body": f"Your maintenance request is now {new_status}.",
                            "status": "sent",
                        },
                    )
                    record_usage(org_id, "tenant_messages", 1, {"request_id": request_id})
                flash("Work order updated", "success")
            elif action == "assign":
                vendor_id = request.form.get("vendor_id") or None
                update_maintenance_request(org_id, request_id, vendor_id=vendor_id)
                vendor = get_vendor(org_id, int(vendor_id)) if vendor_id else None
                add_maintenance_event(
                    request_id,
                    session.get("role", "operator"),
                    "assignment",
                    f"Assigned to {vendor['name'] if vendor else 'unassigned'}.",
                )
                flash("Vendor assignment updated", "success")
            return redirect(url_for("maintenance_detail", request_id=request_id))
        return render_template(
            "maintenance_detail.html",
            item=item,
            events=list_maintenance_events(request_id),
            vendors=list_vendors(org_id, item["category"]),
            current_page="maintenance",
        )

    @app.route("/vendors", methods=["GET", "POST"])
    @login_required
    def vendors_page():
        org_id = current_org_id()
        if request.method == "POST":
            if required_form("name", "category"):
                create_vendor(org_id, request.form.to_dict())
                flash("Vendor created", "success")
                return redirect(url_for("vendors_page"))
        return render_template(
            "vendors.html",
            vendors=list_vendors(org_id),
            current_page="vendors",
        )

    @app.route("/finance", methods=["GET", "POST"])
    @login_required
    def finance_page():
        org_id = current_org_id()
        if request.method == "POST":
            if required_form("description", "amount", "due_date"):
                create_invoice(org_id, request.form.to_dict())
                flash("Invoice created", "success")
                return redirect(url_for("finance_page"))
        return render_template(
            "finance.html",
            invoices=list_invoices(org_id),
            payments=list_payments(org_id),
            tenants=list_tenants(org_id, "active"),
            vendors=list_vendors(org_id),
            current_page="finance",
        )

    @app.route("/finance/invoices/<int:invoice_id>/pay", methods=["POST"])
    @login_required
    def pay_invoice(invoice_id):
        org_id = current_org_id()
        invoice = get_invoice(org_id, invoice_id)
        if not invoice:
            flash("Invoice not found", "error")
            return redirect(url_for("finance_page"))
        payment_id = mark_invoice_paid(org_id, invoice_id, method=request.form.get("method", "ach"))
        record_usage(org_id, "payments_recorded", 1, {"invoice_id": invoice_id, "payment_id": payment_id})
        flash("Payment recorded", "success")
        return redirect(url_for("finance_page"))

    @app.route("/contracts", methods=["GET", "POST"])
    @login_required
    def contracts_page():
        org_id = current_org_id()
        if request.method == "POST":
            if required_form("title", "counterparty", "start_date", "end_date"):
                create_contract(org_id, request.form.to_dict())
                flash("Contract created", "success")
                return redirect(url_for("contracts_page"))
        return render_template(
            "contracts.html",
            contracts=list_contracts(org_id),
            properties=list_properties(org_id),
            tenants=list_tenants(org_id),
            vendors=list_vendors(org_id),
            current_page="contracts",
        )

    @app.route("/documents", methods=["GET", "POST"])
    @login_required
    def documents_page():
        org_id = current_org_id()
        if request.method == "POST":
            if required_form("title", "category"):
                uploaded = request.files.get("document")
                if not uploaded or not uploaded.filename:
                    flash("Choose a document file", "error")
                else:
                    safe_name = secure_filename(uploaded.filename)
                    dated_dir = Path(app.config["UPLOAD_FOLDER"]) / str(org_id) / datetime.now(UTC).strftime("%Y%m")
                    dated_dir.mkdir(parents=True, exist_ok=True)
                    file_path = dated_dir / f"{datetime.now(UTC).strftime('%H%M%S')}-{safe_name}"
                    uploaded.save(file_path)
                    data = request.form.to_dict()
                    data["file_name"] = safe_name
                    data["file_path"] = str(file_path)
                    create_document(org_id, data)
                    record_usage(org_id, "documents_uploaded", 1, {"file_name": safe_name})
                    flash("Document uploaded", "success")
                    return redirect(url_for("documents_page"))
        return render_template(
            "documents.html",
            documents=list_documents(org_id),
            properties=list_properties(org_id),
            tenants=list_tenants(org_id),
            contracts=list_contracts(org_id),
            current_page="documents",
        )

    @app.route("/documents/<int:document_id>/download")
    @login_required
    def download_document(document_id):
        org_id = current_org_id()
        document = next((item for item in list_documents(org_id) if item["id"] == document_id), None)
        if not document:
            flash("Document not found", "error")
            return redirect(url_for("documents_page"))
        path = Path(document["file_path"]).resolve()
        upload_root = Path(app.config["UPLOAD_FOLDER"]).resolve()
        if upload_root not in path.parents and path != upload_root:
            flash("Document path is outside the upload store", "error")
            return redirect(url_for("documents_page"))
        return send_file(path, as_attachment=True, download_name=document["file_name"])

    @app.route("/communications", methods=["GET", "POST"])
    @login_required
    def communications_page():
        org_id = current_org_id()
        if request.method == "POST":
            if required_form("tenant_id", "subject", "body"):
                create_message(org_id, request.form.to_dict())
                record_usage(org_id, "tenant_messages", 1, {"tenant_id": request.form.get("tenant_id")})
                flash("Message sent", "success")
                return redirect(url_for("communications_page"))
        return render_template(
            "communications.html",
            messages=list_messages(org_id),
            tenants=list_tenants(org_id, "active"),
            requests=list_maintenance_requests(org_id),
            current_page="communications",
        )

    @app.route("/content", methods=["GET", "POST"])
    @login_required
    def content_page():
        org_id = current_org_id()
        if request.method == "POST":
            if required_form("source_text"):
                brief_id, assets = create_content_campaign(org_id, request.form.to_dict())
                flash(f"Generated {len(assets)} repurposed content assets", "success")
                return redirect(url_for("content_detail", brief_id=brief_id))
        return render_template(
            "content.html",
            briefs=list_content_briefs(org_id),
            metrics=content_metrics(org_id),
            channels=CHANNELS,
            current_page="content",
        )

    @app.route("/content/<int:brief_id>")
    @login_required
    def content_detail(brief_id):
        org_id = current_org_id()
        brief = get_content_brief(org_id, brief_id)
        if not brief:
            flash("Content brief not found", "error")
            return redirect(url_for("content_page"))
        return render_template(
            "content_detail.html",
            brief=brief,
            assets=list_content_assets(org_id, brief_id),
            channels=CHANNELS,
            current_page="content",
        )

    @app.route("/content/<int:brief_id>/regenerate", methods=["POST"])
    @login_required
    def regenerate_content(brief_id):
        org_id = current_org_id()
        brief = get_content_brief(org_id, brief_id)
        if not brief:
            flash("Content brief not found", "error")
            return redirect(url_for("content_page"))
        assets = generate_content_bundle(brief)
        replace_content_assets(org_id, brief_id, assets)
        record_usage(org_id, "content_assets_generated", len(assets), {"brief_id": brief_id, "regenerated": True})
        flash("Content bundle regenerated", "success")
        return redirect(url_for("content_detail", brief_id=brief_id))

    @app.route("/content/<int:brief_id>/assets/<int:asset_id>/status", methods=["POST"])
    @login_required
    def content_asset_status(brief_id, asset_id):
        org_id = current_org_id()
        status = request.form.get("status", "draft")
        if status not in {"draft", "reviewed", "approved"}:
            flash("Unsupported asset status", "error")
        else:
            update_content_asset_status(org_id, asset_id, status)
            flash("Asset status updated", "success")
        return redirect(url_for("content_detail", brief_id=brief_id))

    @app.route("/retention", methods=["GET", "POST"])
    @login_required
    def retention_page():
        org_id = current_org_id()
        if request.method == "POST":
            refresh_retention_scores(org_id)
            flash("Retention engine refreshed", "success")
            return redirect(url_for("retention_page"))
        return render_template(
            "retention.html",
            tenants=list_tenants(org_id),
            alerts=list_risk_alerts(org_id),
            current_page="retention",
        )

    @app.route("/billing")
    @login_required
    def billing_page():
        org_id = current_org_id()
        return render_template(
            "billing.html",
            usage=usage_summary(org_id),
            current_plan=(current_org() or {}).get("plan", "starter"),
            stripe_ready=bool(os.getenv("STRIPE_SECRET_KEY")),
            current_page="billing",
        )

    @app.route("/billing/success")
    @login_required
    def billing_success():
        flash("Stripe checkout completed. The subscription status will update from the webhook.", "success")
        return redirect(url_for("billing_page"))

    @app.route("/billing/cancel")
    @login_required
    def billing_cancel():
        flash("Checkout canceled", "warning")
        return redirect(url_for("billing_page"))

    @app.route("/settings", methods=["GET", "POST"])
    @login_required
    def settings_page():
        org_id = current_org_id()
        if request.method == "POST":
            update_organization(
                org_id,
                name=request.form.get("name"),
                billing_email=request.form.get("billing_email"),
                brand_name=request.form.get("brand_name"),
                brand_color=request.form.get("brand_color"),
                white_label_domain=request.form.get("white_label_domain"),
            )
            for key in ["default_response_sla", "renewal_notice_days", "escalation_email"]:
                set_setting(org_id, key, request.form.get(key, ""))
            flash("Settings saved", "success")
            return redirect(url_for("settings_page"))
        settings = {
            "default_response_sla": get_setting(org_id, "default_response_sla", "24"),
            "renewal_notice_days": get_setting(org_id, "renewal_notice_days", "60"),
            "escalation_email": get_setting(org_id, "escalation_email", ""),
        }
        return render_template("settings.html", settings=settings, current_page="settings")

    @app.route("/download/project-files.zip")
    @login_required
    def download_project_files():
        archive = build_project_archive(Path(app.root_path))
        return send_file(
            archive,
            mimetype="application/zip",
            as_attachment=True,
            download_name="proppilot-os-files.zip",
            max_age=0,
        )

    @app.route("/api/health")
    def api_health():
        return jsonify({"status": "healthy", "service": "proppilot-os", "timestamp": datetime.now(UTC).isoformat()})

    @app.route("/api/maintenance/intake", methods=["POST"])
    @login_required
    def api_maintenance_intake():
        org_id = current_org_id()
        payload = request.get_json(silent=True) or {}
        result = create_ai_work_order(org_id, payload)
        if isinstance(result, Response):
            return result
        return jsonify({"success": True, "request": result})

    @app.route("/api/retention/refresh", methods=["POST"])
    @login_required
    def api_retention_refresh():
        org_id = current_org_id()
        alerts = refresh_retention_scores(org_id)
        return jsonify({"success": True, "alerts": alerts})

    @app.route("/api/content/generate", methods=["POST"])
    @login_required
    def api_content_generate():
        org_id = current_org_id()
        payload = request.get_json(silent=True) or {}
        if not (payload.get("source_text") or "").strip():
            return jsonify({"success": False, "error": "source_text is required"}), 400
        brief_id, assets = create_content_campaign(org_id, payload)
        return jsonify(
            {
                "success": True,
                "brief": get_content_brief(org_id, brief_id),
                "assets": list_content_assets(org_id, brief_id),
                "asset_count": len(assets),
            }
        )

    @app.route("/api/content/<int:brief_id>")
    @login_required
    def api_content_detail(brief_id):
        org_id = current_org_id()
        brief = get_content_brief(org_id, brief_id)
        if not brief:
            return jsonify({"success": False, "error": "Content brief not found"}), 404
        return jsonify({"success": True, "brief": brief, "assets": list_content_assets(org_id, brief_id)})

    @app.route("/api/billing/checkout", methods=["POST"])
    @login_required
    def api_billing_checkout():
        org_id = current_org_id()
        plan_key = (request.get_json(silent=True) or request.form or {}).get("plan", "operations")
        if plan_key not in PLANS:
            return jsonify({"success": False, "error": "Unknown plan"}), 400
        secret_key = os.getenv("STRIPE_SECRET_KEY")
        price_id = os.getenv(PLANS[plan_key]["stripe_env"])
        if not secret_key or not price_id:
            return jsonify({"success": False, "error": "Stripe is not configured for this deployment"}), 503
        try:
            import stripe

            stripe.api_key = secret_key
            org = current_org()
            base_url = os.getenv("APP_BASE_URL") or request.host_url.rstrip("/")
            checkout = stripe.checkout.Session.create(
                mode="subscription",
                customer_email=org.get("billing_email"),
                client_reference_id=str(org_id),
                line_items=[{"price": price_id, "quantity": 1}],
                success_url=f"{base_url}{url_for('billing_success')}?session_id={{CHECKOUT_SESSION_ID}}",
                cancel_url=f"{base_url}{url_for('billing_cancel')}",
                metadata={"organization_id": str(org_id), "plan": plan_key},
                subscription_data={"metadata": {"organization_id": str(org_id), "plan": plan_key}},
                allow_promotion_codes=True,
            )
            record_usage(org_id, "stripe_checkout_sessions", 1, {"plan": plan_key})
            return jsonify({"success": True, "checkout_url": checkout.url})
        except Exception as exc:
            return jsonify({"success": False, "error": str(exc)}), 502

    @app.route("/stripe/webhook", methods=["POST"])
    def stripe_webhook():
        payload = request.data
        event = None
        secret = os.getenv("STRIPE_WEBHOOK_SECRET")
        if secret:
            try:
                import stripe

                event = stripe.Webhook.construct_event(payload, request.headers.get("Stripe-Signature"), secret)
            except Exception as exc:
                return jsonify({"error": str(exc)}), 400
        else:
            event = request.get_json(silent=True) or {}

        event_type = event.get("type")
        data_object = event.get("data", {}).get("object", {})
        metadata = data_object.get("metadata") or {}
        org_id = metadata.get("organization_id") or data_object.get("client_reference_id")
        if org_id:
            org_id = int(org_id)
            if event_type == "checkout.session.completed":
                update_organization(
                    org_id,
                    plan=metadata.get("plan") or "operations",
                    subscription_status="active",
                    stripe_customer_id=data_object.get("customer"),
                    stripe_subscription_id=data_object.get("subscription"),
                )
            elif event_type in {"customer.subscription.updated", "customer.subscription.created"}:
                update_organization(
                    org_id,
                    plan=metadata.get("plan") or get_organization(org_id).get("plan"),
                    subscription_status=data_object.get("status", "active"),
                    stripe_customer_id=data_object.get("customer"),
                    stripe_subscription_id=data_object.get("id"),
                )
            elif event_type == "customer.subscription.deleted":
                update_organization(org_id, subscription_status="canceled")
        return jsonify({"received": True})

    def create_content_campaign(org_id, data):
        brief_id = create_content_brief(org_id, data)
        brief = get_content_brief(org_id, brief_id)
        assets = generate_content_bundle(brief)
        replace_content_assets(org_id, brief_id, assets)
        record_usage(org_id, "content_assets_generated", len(assets), {"brief_id": brief_id})
        return brief_id, assets

    def create_ai_work_order(org_id, data):
        description = (data.get("description") or "").strip()
        title = (data.get("title") or "").strip() or description[:72] or "Maintenance request"
        property_id = data.get("property_id")
        tenant_id = data.get("tenant_id")
        unit_id = data.get("unit_id")

        if tenant_id and not property_id:
            tenant = get_tenant(org_id, int(tenant_id))
            if tenant:
                property_id = tenant["property_id"]
                unit_id = tenant.get("unit_id")
        if not description or not property_id:
            return jsonify({"success": False, "error": "description and property_id are required"}), 400

        triage = triage_maintenance(description, list_vendors(org_id))
        vendor = triage.get("vendor")
        request_id = create_maintenance_request(
            org_id,
            {
                "property_id": property_id,
                "unit_id": unit_id,
                "tenant_id": tenant_id,
                "vendor_id": vendor["id"] if vendor else None,
                "title": title,
                "description": description,
                "category": triage["category"],
                "urgency": triage["urgency"],
                "priority_score": triage["priority_score"],
                "estimated_cost": triage["estimated_cost"],
                "ai_summary": triage["ai_summary"],
                "ai_recommendation": triage["ai_recommendation"],
            },
        )
        item = get_maintenance_request(org_id, request_id)
        add_maintenance_event(request_id, "Maintenance AI", "intake", "Tenant issue received.")
        for call in triage["tool_calls"]:
            add_maintenance_event(request_id, "Maintenance AI", "tool_call", f"{call['tool']}: {call['result']}", call)
        add_maintenance_event(request_id, "Maintenance AI", "work_order", f"Created {item['work_order_number']}.")
        if tenant_id:
            create_message(
                org_id,
                {
                    "tenant_id": tenant_id,
                    "maintenance_request_id": request_id,
                    "subject": f"Work order created: {item['work_order_number']}",
                    "body": triage["tenant_update"],
                    "status": "sent",
                },
            )
            record_usage(org_id, "tenant_messages", 1, {"request_id": request_id})
        record_usage(org_id, "maintenance_ai_triage", 1, {"request_id": request_id, "category": triage["category"]})
        return get_maintenance_request(org_id, request_id)

    def refresh_retention_scores(org_id):
        alerts = []
        for tenant in list_tenants(org_id, "active"):
            snapshot = tenant_operational_snapshot(org_id, tenant["id"])
            alert = tenant_retention_alert(tenant, snapshot)
            replace_tenant_risk_alert(org_id, tenant["id"], alert)
            alerts.append({**alert, "tenant_id": tenant["id"], "tenant_name": tenant["name"]})
        record_usage(org_id, "retention_scores", len(alerts))
        return alerts

    return app


app = create_app()


if __name__ == "__main__":
    port = int(os.getenv("PORT", "8080"))
    print(f"PropPilot OS running at http://localhost:{port}")
    app.run(host="0.0.0.0", port=port, debug=os.getenv("FLASK_DEBUG") == "1", threaded=True)
