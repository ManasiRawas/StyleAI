"""Gemini calls for outfit generation and wardrobe item analysis."""

import json
import os
from typing import Optional

from pydantic import BaseModel, Field

MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
# Tried in order when the main model is busy (503/500/429)
FALLBACK_MODELS = [
    m.strip()
    for m in os.getenv("GEMINI_FALLBACK_MODELS", "gemini-3.1-flash-lite,gemini-3.6-flash").split(",")
    if m.strip()
]
RETRYABLE = {429, 500, 503, 504}

_client = None


class AIUnavailable(Exception):
    """Raised when the AI service is not configured or fails."""


def _get_client():
    global _client
    if _client is None:
        key = os.getenv("GEMINI_API_KEY")
        if not key:
            raise AIUnavailable("GEMINI_API_KEY is not set on the server.")
        from google import genai
        from google.genai import types

        # Cap each request so a busy model can't hang the API (milliseconds)
        timeout_ms = int(os.getenv("GEMINI_TIMEOUT_MS", "25000"))
        _client = genai.Client(api_key=key, http_options=types.HttpOptions(timeout=timeout_ms))
    return _client


# ---------- Schemas returned by the model ----------


class ShopItem(BaseModel):
    label: str = Field(description="Which slot this is: Top, Bottom, Shoes or Accessories")
    query: str = Field(description="A short shopping search query, 2-5 words")


class Palette(BaseModel):
    top: str = Field(description="Hex colour of the top, like #F4EFE3")
    bottom: str = Field(description="Hex colour of the bottom, or #00000000 if not needed")
    shoes: str = Field(description="Hex colour of the shoes")
    accessories: str = Field(description="Hex colour of the main accessory")


class OutfitAI(BaseModel):
    top: str
    bottom: str
    shoes: str
    accessories: str
    palette: Palette
    one_piece: bool = Field(description="True if the top slot is a dress, saree, jumpsuit or other one-piece")
    style_score: int = Field(ge=0, le=100)
    reason: str
    trend_tags: list[str]
    wardrobe_items_used: list[str]
    shop_items: list[ShopItem]


class ItemAI(BaseModel):
    name: str
    category: str
    color_name: str
    color_hex: str
    pattern: str
    style_tags: list[str]
    season: str
    occasions: list[str]


# ---------- Prompts ----------


def _trend_vocab(trends: dict) -> list[str]:
    vocab = [c["name"] for c in trends.get("colors", [])]
    vocab += [s["name"] for s in trends.get("silhouettes", [])]
    vocab += [p["name"] for p in trends.get("pieces", [])]
    vocab += [t["name"] for t in trends.get("themes", [])]
    return vocab


def build_outfit_prompt(req: dict, trends: Optional[dict]) -> str:
    wardrobe = req.get("wardrobe") or []
    lines = [
        "You are StyleAI, a professional fashion stylist.",
        "Generate ONE practical, stylish outfit recommendation.",
        "",
        "User details:",
        f"- Occasion: {req['occasion']}",
        f"- Gender: {req['gender']}",
        f"- Weather: {req['weather']}",
        f"- Style: {req['style']}",
        f"- Dress code: {req['dressCode']}",
        f"- Favourite colour (hex): {req['color']}",
    ]
    if wardrobe:
        lines += ["", "The user's own wardrobe (prefer these items where they fit):"]
        for item in wardrobe:
            lines.append(f"- {item.get('name')} ({item.get('category')}, {item.get('color_name')})")
        lines.append("List the exact names of wardrobe items you used in wardrobe_items_used.")
    else:
        lines.append("The user has not shared a wardrobe; wardrobe_items_used must be empty.")

    if trends:
        lines += [
            "",
            f"Current trend signals ({trends.get('season')}): " + ", ".join(_trend_vocab(trends)),
            "Lean towards these trends when they suit the user. In trend_tags list only names, "
            "copied exactly, from that list that the outfit actually uses (can be empty).",
        ]

    lines += [
        "",
        "Rules:",
        "- top, bottom, shoes, accessories: under 8 words each, no explanations.",
        "- For a one-piece outfit (dress, saree, jumpsuit) put it in top and write 'Not needed' in bottom.",
        "- style_score: an integer from 0 to 100.",
        "- palette: the main colour of each piece as a hex code.",
        "- reason: two short sentences, under 30 words total.",
        "- shop_items: one search query per slot (Top, Bottom, Shoes, Accessories), skip slots marked 'Not needed' and slots filled by the user's own wardrobe items.",
    ]
    return "\n".join(lines)


ITEM_PROMPT = (
    "You are a fashion cataloguing assistant. Look at this clothing or accessory photo and describe "
    "the main item. name: short product-style name (e.g. 'Navy striped cotton shirt'). category: one "
    "of Top, Bottom, Dress, Ethnic wear, Outerwear, Shoes, Accessories, Bag. color_name: dominant colour "
    "in plain words. color_hex: closest hex code like #1F2A44. pattern: Solid, Striped, Checked, Floral, "
    "Printed, Graphic, Embroidered or Other. style_tags: 2-4 style words. season: All-season, Summer, "
    "Monsoon or Winter. occasions: 2-4 occasions it suits. If the image is not clothing, set category "
    "to 'Not clothing'."
)


# ---------- Calls ----------


THINKING_LEVEL = os.getenv("GEMINI_THINKING_LEVEL", "LOW")  # styling needs little reasoning


def _generate(contents, config):
    """Call Gemini with low thinking for speed, falling back to other models when one is busy."""
    import time
    from google.genai import types

    last = None
    for model in [MODEL, *FALLBACK_MODELS]:
        cfg = config
        if THINKING_LEVEL and config is not None:
            cfg = config.model_copy(update={"thinking_config": types.ThinkingConfig(thinking_level=THINKING_LEVEL)})
        for attempt_cfg in (cfg, config):
            t0 = time.time()
            try:
                resp = _get_client().models.generate_content(model=model, contents=contents, config=attempt_cfg)
                print(f"Gemini {model} ok in {time.time() - t0:.1f}s", flush=True)
                return resp
            except AIUnavailable:
                raise
            except Exception as exc:
                code = getattr(exc, "code", None) or getattr(exc, "status_code", None)
                print(f"Gemini {model} failed with {code} after {time.time() - t0:.1f}s", flush=True)
                last = exc
                if code == 400 and attempt_cfg is not config:
                    continue  # model may not support thinking_level; retry without it
                break
        code = getattr(last, "code", None) or getattr(last, "status_code", None)
        if code is not None and code not in RETRYABLE and code != 404:
            break  # a real client error; other models won't help
    raise last


def _describe(exc: Exception) -> str:
    """Log the full Gemini error server-side; return a short, safe reason."""
    print(f"Gemini error: {type(exc).__name__}: {exc}", flush=True)
    code = getattr(exc, "code", None) or getattr(exc, "status_code", None)
    status = getattr(exc, "status", None)
    text = str(exc).lower()
    if code in (400, 403) and ("api key" in text or "api_key" in text or "permission" in text):
        return "Gemini API key is invalid or not allowed (check GEMINI_API_KEY)."
    if code == 429:
        return "Gemini quota reached. Please try again later."
    return f"Gemini request failed ({code or type(exc).__name__}{' ' + str(status) if status else ''})."


def _mock_enabled() -> bool:
    return os.getenv("AI_MOCK") == "1"


def generate_outfit(req: dict, trends: Optional[dict]) -> OutfitAI:
    if _mock_enabled():
        used = [w["name"] for w in (req.get("wardrobe") or [])[:1]]
        return OutfitAI(
            top=used[0] if used else "Ivory relaxed linen shirt",
            bottom="Chocolate brown wide-leg trousers",
            shoes="Tan leather loafers",
            accessories="Gold hoops and structured tote",
            palette=Palette(top="#F4EFE3", bottom="#4B2E22", shoes="#A0703F", accessories="#D9B77E"),
            one_piece=False,
            style_score=92,
            reason="Polished but relaxed for the occasion. Earthy tones are on trend this season.",
            trend_tags=["Ivory", "Chocolate brown", "Wide-leg trousers"] if trends else [],
            wardrobe_items_used=used,
            shop_items=[
                ShopItem(label="Top", query="ivory linen shirt women"),
                ShopItem(label="Bottom", query="brown wide leg trousers"),
                ShopItem(label="Shoes", query="tan leather loafers"),
                ShopItem(label="Accessories", query="gold hoop earrings"),
            ],
        )

    from google.genai import types

    try:
        resp = _generate(
            contents=build_outfit_prompt(req, trends),
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=OutfitAI,
                temperature=0.9,
            ),
        )
    except AIUnavailable:
        raise
    except Exception as exc:  # network, quota, safety blocks
        raise AIUnavailable(_describe(exc)) from exc

    parsed = resp.parsed
    if parsed is None:
        try:
            parsed = OutfitAI(**json.loads(resp.text or ""))
        except Exception as exc:
            raise AIUnavailable("Gemini returned an unexpected response.") from exc

    if trends:
        vocab = set(_trend_vocab(trends))
        parsed.trend_tags = [t for t in parsed.trend_tags if t in vocab]
    else:
        parsed.trend_tags = []
    names = {w.get("name") for w in (req.get("wardrobe") or [])}
    parsed.wardrobe_items_used = [w for w in parsed.wardrobe_items_used if w in names]
    parsed.style_score = max(0, min(100, parsed.style_score))
    return parsed


def analyze_item(image: bytes, mime_type: str) -> ItemAI:
    if _mock_enabled():
        return ItemAI(
            name="Navy striped cotton shirt",
            category="Top",
            color_name="Navy",
            color_hex="#1F2A44",
            pattern="Striped",
            style_tags=["Classic", "Smart casual"],
            season="All-season",
            occasions=["Office", "Brunch"],
        )

    from google.genai import types

    try:
        resp = _generate(
            contents=[types.Part.from_bytes(data=image, mime_type=mime_type), ITEM_PROMPT],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=ItemAI,
                temperature=0.2,
            ),
        )
    except AIUnavailable:
        raise
    except Exception as exc:
        raise AIUnavailable(_describe(exc)) from exc

    parsed = resp.parsed
    if parsed is None:
        try:
            parsed = ItemAI(**json.loads(resp.text or ""))
        except Exception as exc:
            raise AIUnavailable("Gemini returned an unexpected response.") from exc
    return parsed



# ---------- Outfit visual (flat-lay image) ----------

IMAGE_MODEL = os.getenv("GEMINI_IMAGE_MODEL", "gemini-3.1-flash-image")
IMAGE_SIZE = os.getenv("GEMINI_IMAGE_SIZE", "1K")


def build_visual_prompt(outfit: dict, gender: str, has_refs: bool) -> str:
    pieces = [outfit["top"]]
    if outfit.get("bottom") and outfit["bottom"].lower() != "not needed":
        pieces.append(outfit["bottom"])
    pieces += [outfit["shoes"], outfit["accessories"]]
    lines = [
        "Create a high-end fashion catalogue FLAT-LAY photograph of this complete outfit, "
        f"styled for a {gender.lower()} wardrobe:",
        *[f"- {p}" for p in pieces],
        "",
        "Art direction: shot from directly above on a warm ivory linen background, soft natural daylight, "
        "gentle shadows, pieces neatly arranged with breathing room like an editorial knolling layout, "
        "true-to-life colours and fabric textures.",
        "Strict rules: no people, no mannequins, no body parts, no faces, no text, no logos, no watermarks, no brand names.",
    ]
    if has_refs:
        lines.append(
            "The attached photos are the user's own garments. Reproduce those exact pieces "
            "(same colour, pattern and cut) in the flat-lay, and generate the remaining pieces to match."
        )
    return "\n".join(lines)


def visualize_outfit(outfit: dict, gender: str, refs: list[tuple[bytes, str]]) -> tuple[bytes, str]:
    """Return (image_bytes, mime_type) of a flat-lay render of the outfit."""
    if _mock_enabled():
        # 1x1 ivory PNG so the UI can be tested without spending credits
        import base64
        return base64.b64decode(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR42mP48P4/AAXyAvkC3bErAAAAAElFTkSuQmCC"
        ), "image/png"

    from google.genai import types

    contents: list = [types.Part.from_bytes(data=b, mime_type=m) for b, m in refs[:4]]
    contents.append(build_visual_prompt(outfit, gender, bool(refs)))
    try:
        resp = _get_client().models.generate_content(
            model=IMAGE_MODEL,
            contents=contents,
            config=types.GenerateContentConfig(
                response_modalities=["IMAGE"],
                image_config=types.ImageConfig(aspect_ratio="3:4", image_size=IMAGE_SIZE),
            ),
        )
    except AIUnavailable:
        raise
    except Exception as exc:
        raise AIUnavailable(_describe(exc)) from exc

    for cand in resp.candidates or []:
        for part in (cand.content.parts if cand.content else []) or []:
            if part.inline_data and part.inline_data.data:
                return part.inline_data.data, part.inline_data.mime_type or "image/png"
    raise AIUnavailable("The image model returned no picture. Please try again.")
