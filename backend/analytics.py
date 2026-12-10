"""Product analytics: event storage and summary metrics.

Events go to Firestore when ANALYTICS_STORE=firestore (production on Google Cloud),
otherwise to a local SQLite file (development).
"""

import json
import os
import sqlite3
import threading
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone

ALLOWED_EVENTS = {
    "page_view",
    "outfit_generated",
    "outfit_failed",
    "wardrobe_item_added",
    "wardrobe_item_removed",
    "shop_click",
    "sazeri_click",
    "plan_click",
    "trend_view",
    "outfit_visualized",
    "recruiter_click",
}

ALLOWED_PROPS = {
    "path", "occasion", "style", "weather", "dress_code", "used_wardrobe", "trend_matches",
    "style_score", "category", "slot", "store", "plan", "source", "with_wardrobe", "channel",
}


def clean_props(props: dict) -> dict:
    out = {}
    for k, v in (props or {}).items():
        if k not in ALLOWED_PROPS:
            continue
        if isinstance(v, str):
            out[k] = v[:80]
        elif isinstance(v, bool) or isinstance(v, (int, float)):
            out[k] = v
    return out


class _SQLiteStore:
    def __init__(self, path: str):
        self.path = path
        self.lock = threading.Lock()
        with self._conn() as c:
            c.execute(
                "CREATE TABLE IF NOT EXISTS events (ts TEXT, visitor TEXT, session TEXT, event TEXT, props TEXT)"
            )

    def _conn(self):
        return sqlite3.connect(self.path)

    def add(self, row: dict):
        with self.lock, self._conn() as c:
            c.execute(
                "INSERT INTO events VALUES (?,?,?,?,?)",
                (row["ts"].isoformat(), row["visitor"], row["session"], row["event"], json.dumps(row["props"])),
            )

    def since(self, cutoff: datetime) -> list[dict]:
        with self._conn() as c:
            rows = c.execute(
                "SELECT ts, visitor, session, event, props FROM events WHERE ts >= ?", (cutoff.isoformat(),)
            ).fetchall()
        return [
            {"ts": datetime.fromisoformat(r[0]), "visitor": r[1], "session": r[2], "event": r[3], "props": json.loads(r[4])}
            for r in rows
        ]


class _FirestoreStore:
    def __init__(self, collection: str):
        from google.cloud import firestore

        self.db = firestore.Client()
        self.col = self.db.collection(collection)

    def add(self, row: dict):
        self.col.add(row)

    def since(self, cutoff: datetime) -> list[dict]:
        from google.cloud.firestore_v1.base_query import FieldFilter

        q = self.col.where(filter=FieldFilter("ts", ">=", cutoff)).limit(50000)
        return [d.to_dict() for d in q.stream()]


_store = None


def store():
    global _store
    if _store is None:
        if os.getenv("ANALYTICS_STORE", "sqlite") == "firestore":
            _store = _FirestoreStore(os.getenv("FIRESTORE_COLLECTION", "styleai_events"))
        else:
            # Serverless hosts (e.g. Vercel) only allow writing to /tmp
            default = "/tmp/analytics.db" if os.getenv("VERCEL") else "analytics.db"
            _store = _SQLiteStore(os.getenv("SQLITE_PATH", default))
    return _store


def record(visitor: str, session: str, event: str, props: dict):
    store().add(
        {
            "ts": datetime.now(timezone.utc),
            "visitor": visitor[:64],
            "session": session[:64],
            "event": event,
            "props": clean_props(props),
        }
    )


def summary(days: int = 30) -> dict:
    now = datetime.now(timezone.utc)
    cutoff = now - timedelta(days=days)
    events = store().since(cutoff)
    for e in events:
        if e["ts"].tzinfo is None:
            e["ts"] = e["ts"].replace(tzinfo=timezone.utc)

    counts = Counter(e["event"] for e in events)
    visitors = {e["visitor"] for e in events}
    sessions = {e["session"] for e in events}

    # Daily active visitors and outfits, last 14 days
    daily_visitors = defaultdict(set)
    daily_outfits = Counter()
    for e in events:
        d = e["ts"].date().isoformat()
        daily_visitors[d].add(e["visitor"])
        if e["event"] == "outfit_generated":
            daily_outfits[d] += 1
    daily = []
    for i in range(13, -1, -1):
        d = (now - timedelta(days=i)).date().isoformat()
        daily.append({"date": d, "visitors": len(daily_visitors.get(d, ())), "outfits": daily_outfits.get(d, 0)})

    # Funnel by visitor
    by_event_visitors = defaultdict(set)
    for e in events:
        by_event_visitors[e["event"]].add(e["visitor"])
    funnel = [
        {"step": "Visited", "visitors": len(visitors)},
        {"step": "Generated an outfit", "visitors": len(by_event_visitors["outfit_generated"])},
        {"step": "Clicked Shop the Look", "visitors": len(by_event_visitors["shop_click"])},
        {"step": "Viewed a paid plan", "visitors": len(by_event_visitors["plan_click"])},
    ]

    # Returning visitors: active on 2+ distinct days
    days_by_visitor = defaultdict(set)
    for e in events:
        days_by_visitor[e["visitor"]].add(e["ts"].date())
    returning = sum(1 for v in days_by_visitor.values() if len(v) >= 2)

    def top(event: str, prop: str, n: int = 6, min_count: int = 1):
        c = Counter(
            str(e["props"].get(prop)).strip().title()[:30]
            for e in events
            if e["event"] == event and e["props"].get(prop)
        )
        return [{"name": k, "count": v} for k, v in c.most_common(n) if v >= min_count]

    outfits = [e for e in events if e["event"] == "outfit_generated"]
    scores = [e["props"].get("style_score") for e in outfits if isinstance(e["props"].get("style_score"), (int, float))]
    trend_hits = [e for e in outfits if (e["props"].get("trend_matches") or 0) > 0]
    wardrobe_outfits = [e for e in outfits if e["props"].get("used_wardrobe")]

    def pct(a, b):
        return round(100 * a / b, 1) if b else 0.0

    return {
        "window_days": days,
        "generated_at": now.isoformat(),
        "kpis": {
            "unique_visitors": len(visitors),
            "sessions": len(sessions),
            "outfits_generated": counts["outfit_generated"],
            "outfits_per_visitor": round(counts["outfit_generated"] / len(visitors), 2) if visitors else 0,
            "wardrobe_items_added": counts["wardrobe_item_added"],
            "shop_clicks": counts["shop_click"],
            "shop_click_through_rate": pct(counts["shop_click"], counts["outfit_generated"]),
            "returning_visitor_rate": pct(returning, len(visitors)),
            "avg_style_score": round(sum(scores) / len(scores), 1) if scores else 0,
            "trend_aligned_outfit_rate": pct(len(trend_hits), len(outfits)),
            "wardrobe_outfit_rate": pct(len(wardrobe_outfits), len(outfits)),
            "ai_error_rate": pct(counts["outfit_failed"], counts["outfit_generated"] + counts["outfit_failed"]),
        },
        "daily": daily,
        "funnel": funnel,
        # Occasions are free text, so only show ones typed by 2+ visitors
        "top_occasions": top("outfit_generated", "occasion", min_count=2),
        "top_styles": top("outfit_generated", "style"),
        "shop_clicks_by_slot": top("shop_click", "slot"),
        "wardrobe_categories": top("wardrobe_item_added", "category"),
        "plan_interest": top("plan_click", "plan"),
    }
