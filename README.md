# StyleAI · AI Fashion Stylist

**Live app:** [style-ai-indol.vercel.app](https://style-ai-indol.vercel.app) · **Built by** [Manasi Rawas](https://www.linkedin.com/in/manasi-rawas-analytics) · **Brand partner:** [SAZERI Studio](https://www.instagram.com/sazeristudio/)

StyleAI is a fashion-tech product that plans complete outfits from the clothes you already own. It catalogues your wardrobe from photos with computer vision, styles each look for the occasion and weather, applies a seasonal trend layer, links to shops for anything missing, and measures how people use it on a live analytics dashboard.

![StyleAI stylist](docs/screenshots/home.png)

## The problem

People own more clothes than they wear, yet still feel they have "nothing to wear". Generic styling apps recommend new purchases instead of working with an existing wardrobe, and they rarely explain why a look works or whether it's current.

## What it does

| Capability | How it works | Fashion-industry skill shown |
|---|---|---|
| **Digital wardrobe** | Upload clothing photos; Gemini Vision returns category, colour (name + hex), pattern, style tags, season and occasions as structured JSON. Images are resized in the browser and never stored on the server. | Fashion AI, computer vision, product cataloguing |
| **AI stylist** | Occasion, weather, style, dress code and favourite colour go to Gemini Flash with a strict response schema. The model prefers the user's own wardrobe items and reports which ones it used. | Recommendation systems, prompt engineering, structured LLM output |
| **Trend layer** | A versioned seasonal dataset (colours, silhouettes, key pieces, themes with 1–5 signal strength and direction) shapes recommendations. Each outfit returns only the trend tags it actually uses, validated server-side. | Trend intelligence, merchandising |
| **Shop the Look** | Search links to Myntra, Ajio and Amazon for each slot the user doesn't already own. Clicks are tracked per slot and store. | E-commerce, conversion |
| **Brand partnership** | SAZERI Studio featured as the first brand partner; its collection will be added to Shop the Look. | Brand and retail partnerships |
| **Monetisation** | Free, Premium (₹299/mo) and Pro (₹599/mo) founding-member plans via Razorpay payment links, configured by environment variable. | Pricing, subscription business models |
| **Live product insights** | First-party anonymous event tracking into Firestore. The `/insights` page shows visitors, outfits per visitor, a conversion funnel, shop click-through rate, returning-visitor rate, wardrobe adoption, trend alignment and AI error rate. | Product analytics, KPI design, data engineering |

## Screenshots

| Wardrobe | Trend report | Live insights |
|---|---|---|
| ![Wardrobe](docs/screenshots/wardrobe.png) | ![Trends](docs/screenshots/trends.png) | ![Insights](docs/screenshots/insights.png) |

## Architecture

```
Browser ──► styleai-web (Cloud Run, public)
              Next.js 16 · React 19 · Tailwind 4
              /api/* proxy, adds Google identity token
                     │
                     ▼
            styleai-api (Cloud Run, private)
              FastAPI · Pydantic
              ├── Gemini Flash (outfits + vision)   key in Secret Manager
              ├── trends.json (seasonal trend layer)
              └── Firestore (analytics events)
```

- **Two containerised services** on Google Cloud Run in `asia-south1` (Mumbai), scaling to zero when idle.
- **Private backend:** only the frontend's service account can invoke the API (Cloud Run IAM + identity tokens), so the Gemini key and quota can't be used directly by others.
- **Abuse protection:** per-visitor rate limit on AI calls, request validation, upload type and size limits, capped instance counts.
- **Privacy by design:** anonymous random IDs, an allow-list of event names and properties, no photos or personal data stored. Free-text occasions only appear on the dashboard once used by two or more visitors.

### Event tracking plan

| Event | Fired when | Key properties |
|---|---|---|
| `page_view` | Route change | path |
| `wardrobe_item_added` / `_removed` | Item analysed / deleted | category |
| `outfit_generated` / `outfit_failed` | Stylist result / error | occasion, style, weather, dress_code, style_score, trend_matches, used_wardrobe |
| `shop_click` | Shop the Look link | slot, store |
| `sazeri_click` | SAZERI Instagram link | source |
| `plan_click` | Paid plan button | plan |
| `trend_view` | Trend report opened | – |

## Run locally

```bash
# Backend
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env          # add GEMINI_API_KEY, or set AI_MOCK=1 to test without a key
uvicorn main:app --reload --port 8000

# Frontend (new terminal)
cd frontend
npm install
npm run dev                   # http://localhost:3000, proxies /api to http://127.0.0.1:8000
```

## Deploy to Google Cloud

Prerequisites: a Google Cloud project with billing enabled, the [gcloud CLI](https://cloud.google.com/sdk/docs/install) signed in (`gcloud auth login`), and a [Gemini API key](https://aistudio.google.com/apikey).

```bash
PROJECT_ID=your-project-id \
PAYMENT_LINK_PREMIUM=https://rzp.io/rzp/your-premium-link \
PAYMENT_LINK_PRO=https://rzp.io/rzp/your-pro-link \
./deploy.sh
```

The script enables the required APIs, creates Firestore, stores the Gemini key in Secret Manager (it prompts for it once, hidden), deploys both services, locks the backend to the frontend, and prints the live URL. Run it again to ship updates. Payment links are optional; without them the paid plans show "Coming soon".

To use your own domain, map it in Cloud Run → Manage custom domains.

## API

| Method | Path | Purpose |
|---|---|---|
| GET | `/` | Health check |
| GET | `/config` | Payment links, brand and contact details |
| GET | `/trends` | Seasonal trend dataset |
| POST | `/generate-outfit` | AI outfit (JSON body; optional `wardrobe`, `use_trends`) |
| POST | `/analyze-item` | Wardrobe photo analysis (multipart `file`, ≤ 5 MB) |
| POST | `/events` | Record an analytics event |
| GET | `/analytics/summary?days=30` | Aggregated product metrics |

## Roadmap

- SAZERI Studio products in Shop the Look
- Saved looks and an outfit calendar
- Live weather by location
- Trend dataset refreshed from public fashion data with a forecasting model
- A/B test of the trend layer's effect on shop click-through

## Contact

1305 Kasba Peth, Pune, Maharashtra, India · Instagram [@sazeristudio](https://www.instagram.com/sazeristudio/)
