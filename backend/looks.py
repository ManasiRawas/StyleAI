"""Real photos for each piece of an outfit, from the free Pexels photo library."""

import json
import os
import time
import urllib.parse
import urllib.request

PEXELS_KEY = os.getenv("PEXELS_API_KEY", "")
_cache: dict[str, tuple[float, dict | None]] = {}
CACHE_SECONDS = 6 * 3600


class LooksUnavailable(Exception):
    pass


def _mock() -> bool:
    return os.getenv("LOOKS_MOCK") == "1"


def enabled() -> bool:
    return bool(PEXELS_KEY) or _mock()


def _search(query: str) -> dict | None:
    key = query.lower().strip()
    hit = _cache.get(key)
    if hit and time.time() - hit[0] < CACHE_SECONDS:
        return hit[1]

    url = "https://api.pexels.com/v1/search?" + urllib.parse.urlencode(
        {"query": query, "per_page": 3, "orientation": "portrait"}
    )
    req = urllib.request.Request(url, headers={"Authorization": PEXELS_KEY, "User-Agent": "StyleAI/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=8) as res:
            data = json.loads(res.read())
    except Exception as exc:
        print(f"Pexels search failed for {query!r}: {exc}", flush=True)
        raise LooksUnavailable("Photo search is unavailable right now.") from exc

    photo = (data.get("photos") or [None])[0]
    result = None
    if photo:
        result = {
            "image": photo["src"].get("portrait") or photo["src"].get("large"),
            "alt": photo.get("alt") or query,
            "photographer": photo.get("photographer", ""),
            "photographer_url": photo.get("photographer_url", ""),
            "page_url": photo.get("url", ""),
        }
    _cache[key] = (time.time(), result)
    return result


def photos_for(items: list[dict]) -> list[dict]:
    if not enabled():
        raise LooksUnavailable("Photo moodboards aren't configured yet.")
    if _mock():  # local testing without a key: tinted placeholder tiles
        import base64
        tints = ["#d8cbb8", "#5a1630", "#6b4a3a", "#c9a46a"]
        out = []
        for i, item in enumerate(items[:4]):
            svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="{tints[i % 4]}"/></svg>'
            out.append({"slot": item["slot"], "query": item["query"], "photo": {
                "image": "data:image/svg+xml;base64," + base64.b64encode(svg.encode()).decode(),
                "alt": item["query"], "photographer": "Sample", "photographer_url": "", "page_url": "https://www.pexels.com"}})
        return out
    out = []
    for item in items[:4]:
        q = item["query"].strip()
        photo = _search(q) or _search(q.split(" ", 1)[-1])  # retry with a broader query
        out.append({"slot": item["slot"], "query": q, "photo": photo})
    return out
