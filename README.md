# Content Engine — Content Automation Demo

A **teaching-first** content automation app that turns a URL or idea into a finished, multi-platform social media post (script + image + optional video + per-platform captions) in one click. Built for the Claude Workshop Part 2: "The Content Engine."

The killer feature is the **Automation X-ray**: a real-time pipeline visualization that shows every API call, every polling cycle, and every cost as content flows through the system. Students don't just *use* the automation — they *see* it.

---

## What it does

You paste a URL or type an idea, pick a platform, and the app:

1. **SCRAPE** → FireCrawl pulls clean article text from the URL (skipped for raw ideas)
2. **SCRIPT** → OpenRouter (Gemini 2.5 Flash by default) writes a platform-tuned post
3. **IMAGE** → Gemini writes an image prompt → Kie.ai (Nano Banana Pro) renders the image
4. **VIDEO** *(optional)* → Kie.ai (Veo 3.1) generates a vertical short
5. **CAPTION** → Gemini rewrites the post for every other platform (Instagram, TikTok, LinkedIn, X, YouTube, Facebook)
6. **PUBLISH** *(optional)* → GetLate.dev pushes to your connected social accounts

Every step streams progress, errors, and dollar costs to the UI in real time via Server-Sent Events.

---

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| Backend | Flask 3.x (Python) | Simplest possible web framework; SSE is native |
| Database | SQLite (file-based) | Zero-config; one file in the repo |
| Frontend | Jinja2 + Tailwind CSS (CDN) + Alpine.js (CDN) | No build step. Edit a template, refresh, done. |
| Real-time | Server-Sent Events (SSE) | No Redis, no websockets — Flask streams natively |
| LLM | OpenRouter → Gemini 2.5 Flash | One API key, swap to any model on OpenRouter |
| Scraping | FireCrawl | Returns clean markdown from any URL |
| Images/Video | Kie.ai (Nano Banana Pro / Veo 3.1) | Async polling pattern — great teaching example |
| Publishing | GetLate.dev | Multi-platform social posting in one call |
| Deployment | Railway + gunicorn | `Procfile` included |

No build tooling. No `npm install`. No Docker required.

---

## Prerequisites

- **Python 3.9+**
- API keys for the services you want to use (all four are optional — the app falls back to "demo mode" with placeholder content if a key is missing):
  - [OpenRouter](https://openrouter.ai/keys) — required for any real LLM output
  - [FireCrawl](https://www.firecrawl.dev/) — required for URL scraping
  - [Kie.ai](https://kie.ai/) — required for real image and video generation
  - [GetLate.dev](https://getlate.dev/) — required for publishing to social accounts

---

## Quick start

```bash
# 1. Clone
git clone https://github.com/Neopotter555/content.git
cd content

# 2. Install dependencies
pip install -r requirements.txt

# 3. Configure environment
cp .env.example .env
# Edit .env and add at minimum: SECRET_KEY, OPENROUTER_API_KEY

# 4. Run
python3 app.py
```

Open **http://localhost:8080** (or whichever `PORT` you set in `.env`).

Default login: `admin` / `admin` (change `ADMIN_USER` / `ADMIN_PASS` in `.env`).

> **Port 5000 conflict on macOS?** macOS Control Center / AirPlay Receiver squats port 5000. Set `PORT=5001` (or 8080) in `.env` or disable AirPlay Receiver in System Settings → General → AirDrop & Handoff.

---

## Environment variables

All configured in `.env` (copy from `.env.example`):

| Variable | Required? | Purpose |
|---|---|---|
| `SECRET_KEY` | **Yes** | Flask session signing key |
| `ADMIN_USER` | No (default `admin`) | Login username |
| `ADMIN_PASS` | No (default `admin`) | Login password |
| `PORT` | No (default `8080`) | HTTP port |
| `DATABASE_PATH` | No (default `content.db`) | SQLite file location |
| `OPENROUTER_API_KEY` | For LLM | Script + caption + image-prompt generation |
| `FIRECRAWL_API_KEY` | For URL input | Article scraping |
| `KIE_API_KEY` | For media | Image and video generation |
| `GETLATE_API_KEY` | For publishing | Multi-platform social posting |
| `APP_URL` | No | Sent as `HTTP-Referer` to OpenRouter |

You can also save API keys via the **Settings** page in the UI — they get persisted to SQLite *and* pushed into `os.environ` so services pick them up immediately.

---

## How to use it

### 1. Log in
Visit `/login`, enter `admin` / `admin` (or whatever you set).

### 2. Configure your keys
Go to **Settings**. Paste each API key, hit **Save**, then **Test Connection** — the button hits a free read-only endpoint per provider and shows your remaining credits in a toast.

### 3. Generate content
Hit **Create**, paste a URL (or type a raw idea), pick a platform, optionally toggle **Include Video Generation**, and click **Generate Content**.

Watch the **Automation X-ray** light up:
- Pipeline icons (SCRAPE → SCRIPT → IMAGE → VIDEO → CAPTION) flip from grey → spinning → green ✓
- The **Live Log** narrates every API call, every polling attempt, every cost in plain English
- The **Total Cost** ticker accumulates dollar amounts as you go

When it's done, click **View in Content Library** to see the rendered post.

### 4. Publish (optional)
Open any saved item and hit **Publish** to push it through GetLate.dev to your connected accounts. Connect accounts at https://getlate.dev/dashboard first.

---

## Project structure

```
.
├── app.py                  # Flask app — all routes, SSE streaming, auth
├── models.py               # SQLite schema + CRUD for content/logs/settings
├── pipeline.py             # The orchestrator — chains scrape → script → image → video → caption
├── seed.py                 # Optional: seeds demo content into SQLite
├── services/
│   ├── openrouter.py       # LLM calls (script, image prompt, captions)
│   ├── firecrawl.py        # URL → clean markdown
│   ├── kie_ai.py           # Async image + video generation with polling
│   └── getlate.py          # Multi-platform publishing
├── templates/              # Jinja2 templates (Tailwind via CDN, Alpine.js via CDN)
│   ├── base.html
│   ├── login.html
│   ├── dashboard.html
│   ├── create.html         # The Generate page with the X-ray
│   ├── content_detail.html
│   ├── calendar.html
│   └── settings.html
├── static/css/             # Custom CSS (dark gold theme overrides)
├── content.db              # SQLite database (gitignored)
├── requirements.txt
├── Procfile                # Railway deploy: gunicorn app:app
├── .env.example
└── CLAUDE.md               # Project conventions for AI assistants
```

---

## API endpoints

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/` | Dashboard (recent content) |
| `GET` | `/create` | The Generate page |
| `GET` | `/content/<id>` | View a single piece of content |
| `GET` | `/calendar` | Calendar view of scheduled / posted items |
| `GET` | `/settings` | API key + model configuration |
| `POST` | `/api/generate` | Kicks off the pipeline (returns content `id`) |
| `GET` | `/api/stream/<id>` | **SSE stream** of pipeline events for that item |
| `POST` | `/api/test-connection/<service>` | Validates a key (`openrouter`/`firecrawl`/`kie`/`getlate`) |
| `POST` | `/api/settings` | Persist API keys + defaults |
| `POST` | `/api/publish/<id>` | Send a finished item to GetLate.dev |
| `POST` | `/api/regenerate-image/<id>` | Re-run only the image stage |
| `GET` | `/api/content` | JSON list of all content |
| `GET` | `/api/content/<id>` | JSON single item + full log history |
| `DELETE` | `/api/content/<id>` | Delete an item |
| `GET` | `/api/health` | Health check |

---

## How the X-ray works

The teaching magic lives in three coupled pieces:

1. **`pipeline.py`** runs each stage and calls `emit_event(stage, kind, message)` at every interesting moment — start, progress, polling, success, error.
2. **`/api/stream/<id>`** is a Flask Server-Sent Events endpoint. It subscribes to that pipeline's event queue and streams JSON over a long-lived HTTP response.
3. **`templates/create.html`** opens an `EventSource` to that endpoint, updates the pipeline icons reactively (Alpine.js), and appends every event to the Live Log.

Result: as soon as `kie_ai.py` says "polling attempt #7 — Kie.ai says: waiting (14s so far)", the user sees that exact line scroll into the log. No refresh, no Redis, no WebSocket library.

The Kie.ai polling stages are particularly educational — students literally watch the app ask "is it done yet?" every 2s (image) or 20s (video) until the async job finishes.

---

## Cost expectations

Roughly per generation (depends on platform and inputs):

| Stage | Service | Approx cost |
|---|---|---|
| Scrape | FireCrawl | $0.0015 / page |
| Script | OpenRouter (Gemini 2.5 Flash) | ~$0.0002 |
| Image prompt | OpenRouter (Gemini 2.5 Flash) | ~$0.0001 |
| Image | Kie.ai (Nano Banana Pro) | ~$0.09 |
| Video *(optional)* | Kie.ai (Veo 3.1 fast) | ~$0.19 |
| Captions | OpenRouter (Gemini 2.5 Flash) | ~$0.0005 |
| Publish | GetLate.dev | Per-plan billing |

**Total: ~$0.10 per post without video, ~$0.30 with video.** The Total Cost ticker in the UI shows the live tally.

---

## Deploying to Railway

1. Push the repo to GitHub.
2. Create a new Railway project from the repo.
3. Add the env vars from `.env.example` in Railway → Variables.
4. Railway auto-detects `Procfile` and runs `gunicorn app:app --bind 0.0.0.0:$PORT`.
5. Done. SQLite stays on Railway's ephemeral disk by default — for persistence, mount a volume at `DATABASE_PATH`.

---

## Troubleshooting

**"Address already in use" on port 5000 (macOS)** — AirPlay Receiver. Set `PORT=5001` in `.env` or turn off AirPlay in System Settings.

**`'NoneType' object has no attribute 'get'`** — usually means the upstream API returned an error envelope (e.g. Kie.ai's `code: 402, "Credits insufficient"`) and the parser couldn't unwrap it. The Live Log now shows the real reason. Top up the relevant provider.

**Test Connection toast says "Connection failed"** — check the live log / browser console. The endpoint surfaces the upstream HTTP status and body snippet for any non-200 response.

**Image stuck "polling..." for over 2 minutes** — Kie.ai jobs occasionally hang. The image timeout is 120s and video is 300s; after that, the pipeline raises and the X-ray flips to red. Check your Kie.ai dashboard for stuck tasks.

**Video stage fails immediately with a credits message** — Veo costs ~$0.19 per generation; you need a positive Kie.ai balance. Top up at https://kie.ai.

---

## Design system

Dark gold premium theme — matches the sibling CRM Demo (Part 1).

| Token | Value |
|---|---|
| Primary background | `#0B0B0D` |
| Card background | `#17181C` |
| Gold accent | `#C7A35A` |
| Font | Inter (Google Fonts CDN) |

---

## Contributing

This is a teaching demo, so the bar for changes is: **does it make the automation easier to understand?** New features that obscure the X-ray work against the project's purpose.

If you're submitting changes:
- Keep the no-build-step rule (CDN-only frontend deps)
- Match the dark-gold aesthetic
- Every new pipeline stage must emit human-friendly progress / polling / cost events

---

## License

MIT.
