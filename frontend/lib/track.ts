// Lightweight first-party product analytics. Anonymous IDs only, no personal data.
function id(storage: Storage, key: string) {
  let v = storage.getItem(key);
  if (!v) {
    v = crypto.randomUUID();
    storage.setItem(key, v);
  }
  return v;
}

export function track(event: string, props: Record<string, string | number | boolean> = {}) {
  if (typeof window === "undefined") return;
  try {
    const body = JSON.stringify({
      visitor_id: id(localStorage, "styleai_vid"),
      session_id: id(sessionStorage, "styleai_sid"),
      event,
      props,
    });
    fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {}
}
