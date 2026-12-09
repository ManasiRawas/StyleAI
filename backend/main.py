"""StyleAI API: AI outfit generation, wardrobe analysis, trends and product analytics."""

import json
import os
import time
from collections import defaultdict, deque
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel, Field

load_dotenv()

import ai  # noqa: E402
import looks  # noqa: E402
import analytics  # noqa: E402

app = FastAPI(title="StyleAI API", version="4.0.0")

origins = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "http://localhost:3000").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

TRENDS = json.loads((Path(__file__).parent / "data" / "trends.json").read_text())

# ---------- Simple per-IP rate limit for AI calls ----------

AI_LIMIT = int(os.getenv("AI_RATE_LIMIT", "20"))  # calls per window
AI_WINDOW = int(os.getenv("AI_RATE_WINDOW_SECONDS", "600"))
_hits: dict[str, deque] = defaultdict(deque)


def client_ip(request: Request) -> str:
    # In production the API is private and only the frontend can call it,
    # so the X-Client-IP it sets is trustworthy.
    ip = request.headers.get("x-client-ip")
    if ip:
        return ip
    return request.client.host if request.client else "unknown"


def check_rate_limit(request: Request):
    ip = client_ip(request)
    now = time.time()
    q = _hits[ip]
    while q and now - q[0] > AI_WINDOW:
        q.popleft()
    if len(q) >= AI_LIMIT:
        raise HTTPException(429, "You've reached the limit for now. Please try again in a few minutes.")
    q.append(now)


# ---------- Models ----------


class WardrobeItem(BaseModel):
    name: str = Field(max_length=80)
    category: str = Field(max_length=40)
    color_name: str = Field(default="", max_length=40)


class OutfitRequest(BaseModel):
    occasion: str = Field(min_length=1, max_length=80)
    gender: str = Field(max_length=20)
    weather: str = Field(max_length=20)
    style: str = Field(max_length=30)
    dressCode: str = Field(max_length=30)
    color: str = Field(pattern=r"^#[0-9a-fA-F]{6}$")
    wardrobe: list[WardrobeItem] = Field(default_factory=list, max_length=60)
    use_trends: bool = True


class VisualRequest(BaseModel):
    top: str = Field(max_length=120)
    bottom: str = Field(max_length=120)
    shoes: str = Field(max_length=120)
    accessories: str = Field(max_length=160)
    gender: str = Field(max_length=20)
    # data URLs of the user's own wardrobe photos used in this outfit (small JPEG thumbnails)
    references: list[str] = Field(default_factory=list, max_length=4)


class LookItem(BaseModel):
    slot: str = Field(max_length=20)
    query: str = Field(min_length=2, max_length=80)


class LookRequest(BaseModel):
    items: list[LookItem] = Field(min_length=1, max_length=4)


class Event(BaseModel):
    visitor_id: str = Field(min_length=8, max_length=64)
    session_id: str = Field(min_length=8, max_length=64)
    event: str
    props: dict = Field(default_factory=dict)


# ---------- Routes ----------


@app.get("/")
def health():
    return {"status": "ok", "project": "StyleAI", "version": app.version}


@app.get("/config")
def config():
    return {
        "payment_links": {
            "premium": os.getenv("PAYMENT_LINK_PREMIUM", ""),
            "pro": os.getenv("PAYMENT_LINK_PRO", ""),
        },
        "brand": {
            "instagram_handle": "sazeristudio",
            "instagram_url": "https://www.instagram.com/sazeristudio/",
        },
        "contact": {"address": "1305 Kasba Peth, Pune, Maharashtra, India"},
        "features": {
            "look_photos": looks.enabled(),
            # Paid Gemini image previews stay off unless explicitly switched on
            "ai_preview": os.getenv("ENABLE_AI_PREVIEW") == "1",
        },
    }


@app.get("/trends")
def trends():
    return TRENDS


@app.post("/generate-outfit")
def generate_outfit(data: OutfitRequest, request: Request):
    check_rate_limit(request)
    try:
        outfit = ai.generate_outfit(data.model_dump(), TRENDS if data.use_trends else None)
    except ai.AIUnavailable as exc:
        raise HTTPException(503, f"The AI stylist is unavailable right now. {exc}")
    return outfit.model_dump()


MAX_IMAGE_BYTES = 5 * 1024 * 1024
IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}


@app.post("/analyze-item")
async def analyze_item(request: Request, file: UploadFile = File(...)):
    if file.content_type not in IMAGE_TYPES:
        raise HTTPException(415, "Please upload a JPG, PNG or WebP image.")
    data = await file.read()
    if len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(413, "Image is larger than 5 MB.")
    check_rate_limit(request)
    try:
        item = ai.analyze_item(data, file.content_type)
    except ai.AIUnavailable as exc:
        raise HTTPException(503, f"The AI stylist is unavailable right now. {exc}")
    # The image is not stored anywhere; only the description is returned.
    return item.model_dump()


# ---------- Outfit visual: paid image generation, so it is tightly limited ----------

IMAGE_DAILY_LIMIT = int(os.getenv("IMAGE_DAILY_LIMIT", "40"))  # across all visitors, per server instance
IMAGE_PER_VISITOR = int(os.getenv("IMAGE_PER_VISITOR_PER_DAY", "5"))
_image_day = {"date": "", "total": 0, "by_ip": defaultdict(int)}


def check_image_quota(request: Request):
    today = time.strftime("%Y-%m-%d", time.gmtime())
    if _image_day["date"] != today:
        _image_day.update(date=today, total=0, by_ip=defaultdict(int))
    ip = client_ip(request)
    if _image_day["total"] >= IMAGE_DAILY_LIMIT:
        raise HTTPException(429, "Today's outfit previews are used up. Please come back tomorrow.")
    if _image_day["by_ip"][ip] >= IMAGE_PER_VISITOR:
        raise HTTPException(429, f"You've used your {IMAGE_PER_VISITOR} outfit previews for today.")
    _image_day["total"] += 1
    _image_day["by_ip"][ip] += 1


def _decode_data_url(url: str) -> tuple[bytes, str] | None:
    import base64
    import re

    m = re.match(r"^data:(image/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$", url)
    if not m:
        return None
    data = base64.b64decode(m.group(2))
    return (data, m.group(1)) if len(data) <= 1_000_000 else None


@app.post("/look-photos")
def look_photos(data: LookRequest, request: Request):
    check_rate_limit(request)
    try:
        return {"items": looks.photos_for([i.model_dump() for i in data.items])}
    except looks.LooksUnavailable as exc:
        raise HTTPException(503, str(exc))


@app.post("/visualize-outfit")
def visualize(data: VisualRequest, request: Request):
    if os.getenv("ENABLE_AI_PREVIEW") != "1":
        raise HTTPException(404, "Not found")
    check_image_quota(request)
    refs = [r for r in (_decode_data_url(u) for u in data.references) if r]
    try:
        img, mime = ai.visualize_outfit(data.model_dump(), data.gender, refs)
    except ai.AIUnavailable as exc:
        if "quota" in str(exc).lower():
            raise HTTPException(503, "AI photo previews are taking a short break. The style sketch shows your look meanwhile.")
        raise HTTPException(503, f"Couldn't create the outfit preview. {exc}")
    return Response(content=img, media_type=mime, headers={"Cache-Control": "no-store"})


@app.post("/events", status_code=204)
def track(ev: Event):
    if ev.event not in analytics.ALLOWED_EVENTS:
        raise HTTPException(400, "Unknown event")
    try:
        analytics.record(ev.visitor_id, ev.session_id, ev.event, ev.props)
    except Exception:
        pass  # Analytics must never break the product
    return Response(status_code=204)


_summary_cache: dict = {"at": 0.0, "data": None}


@app.get("/analytics/summary")
def analytics_summary(days: Optional[int] = 30):
    days = max(1, min(days or 30, 90))
    now = time.time()
    if _summary_cache["data"] and now - _summary_cache["at"] < 60 and _summary_cache["data"]["window_days"] == days:
        return _summary_cache["data"]
    data = analytics.summary(days)
    _summary_cache.update(at=now, data=data)
    return data
