"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { emojisFor } from "@/lib/emoji";
import HireMe from "@/components/HireMe";
import { api, shopLinks, SAZERI, type AppConfig, type LookPhoto, type Outfit } from "@/lib/api";
import { useWardrobe } from "@/lib/wardrobe";
import { track } from "@/lib/track";

const SLOTS: { key: keyof Pick<Outfit, "top" | "bottom" | "shoes" | "accessories">; label: string }[] = [
  { key: "top", label: "Top" },
  { key: "bottom", label: "Bottom" },
  { key: "shoes", label: "Shoes" },
  { key: "accessories", label: "Accessories" },
];

const PALETTE: [string, string][] = [
  ["Burgundy", "#6D1A36"], ["Chocolate brown", "#4B2E22"], ["Butter yellow", "#F3DE8A"], ["Olive green", "#6B6B3A"],
  ["Ivory", "#F4EFE3"], ["Navy", "#1F2A44"], ["Rust", "#B5532E"], ["Wide-leg trousers", "#9a8c80"],
  ["Relaxed tailoring", "#c9b8a6"], ["Suede jacket", "#8a5a3b"], ["Indo-western fusion", "#e58fab"], ["Quiet luxury", "#d9b77e"],
];

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: string[] }) {
  return (
    <div>
      <label className="label">{label}</label>
      <select className="field" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </div>
  );
}

export default function StylistPage() {
  const [occasion, setOccasion] = useState("");
  const [gender, setGender] = useState("Female");
  const [weather, setWeather] = useState("Mild");
  const [style, setStyle] = useState("Smart casual");
  const [dressCode, setDressCode] = useState("Smart Casual");
  const [color, setColor] = useState("#6d1a36");
  const [useTrends, setUseTrends] = useState(true);
  const wardrobe = useWardrobe();
  // null = automatic: on whenever the user has saved wardrobe items
  const [wardrobeChoice, setUseWardrobe] = useState<boolean | null>(null);
  const wardrobeOn = wardrobe.length > 0 && (wardrobeChoice ?? true);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [outfit, setOutfit] = useState<Outfit | null>(null);
  const [preview, setPreview] = useState<{ url: string } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState("");

  const [features, setFeatures] = useState<AppConfig["features"]>();
  const [looks, setLooks] = useState<LookPhoto[] | null>(null);
  const [looksLoading, setLooksLoading] = useState(false);

  useEffect(() => {
    api<AppConfig>("config").then((c) => setFeatures(c.features)).catch(() => {});
  }, []);

  // Free the old preview image when it is replaced
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url); }, [preview]);

  async function generate(e: React.FormEvent) {
    e.preventDefault();
    if (!occasion.trim()) {
      setError("Tell us the occasion first.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const data = await api<Outfit>("generate-outfit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          occasion: occasion.trim(),
          gender,
          weather,
          style,
          dressCode,
          color,
          use_trends: useTrends,
          wardrobe: wardrobeOn
            ? wardrobe.map((w) => ({ name: w.name, category: w.category, color_name: w.color_name }))
            : [],
        }),
      });
      setOutfit(data);
      setPreview(null);
      setPreviewError("");
      setLooks(null);
      if (features?.look_photos) loadLooks(data);
      track("outfit_generated", {
        occasion: occasion.trim().toLowerCase(),
        style,
        weather,
        dress_code: dressCode,
        style_score: data.style_score,
        trend_matches: data.trend_tags.length,
        used_wardrobe: data.wardrobe_items_used.length > 0,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      track("outfit_failed", { style });
    } finally {
      setLoading(false);
    }
  }

  // Don't suggest buying pieces the outfit already takes from the user's wardrobe
  const ownedSlots = new Set(
    outfit
      ? SLOTS.filter((s) =>
          outfit.wardrobe_items_used.some((w) => outfit[s.key].toLowerCase().includes(w.toLowerCase()))
        ).map((s) => s.label)
      : []
  );
  const shopItems = outfit ? outfit.shop_items.filter((i) => !ownedSlots.has(i.label)) : [];

  // Slot -> photo of the user's own garment used in that slot
  const ownedPhotos: Partial<Record<"top" | "bottom" | "shoes" | "accessories", string>> = {};
  if (outfit) {
    for (const s of SLOTS) {
      const item = wardrobe.find(
        (w) => outfit.wardrobe_items_used.includes(w.name) && outfit[s.key].toLowerCase().includes(w.name.toLowerCase())
      );
      if (item) ownedPhotos[s.key] = item.thumb;
    }
  }

  async function loadLooks(o: Outfit) {
    const owned = new Set(
      SLOTS.filter((sl) => o.wardrobe_items_used.some((w) => o[sl.key].toLowerCase().includes(w.toLowerCase()))).map((sl) => sl.label)
    );
    const items = SLOTS.filter((sl) => !owned.has(sl.label) && o[sl.key] && o[sl.key].toLowerCase() !== "not needed").map((sl) => ({
      slot: sl.label,
      query: (o.shop_items.find((i) => i.label === sl.label)?.query || o[sl.key]).slice(0, 80),
    }));
    if (items.length === 0) return;
    setLooksLoading(true);
    try {
      const res = await api<{ items: LookPhoto[] }>("look-photos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      });
      setLooks(res.items);
    } catch {
      setLooks(null);
    } finally {
      setLooksLoading(false);
    }
  }

  async function seeThisLook() {
    if (!outfit) return;
    setPreviewLoading(true);
    setPreviewError("");
    try {
      const res = await fetch("/api/visualize-outfit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          top: outfit.top,
          bottom: outfit.bottom,
          shoes: outfit.shoes,
          accessories: outfit.accessories,
          gender,
          references: Object.values(ownedPhotos).slice(0, 4),
        }),
      });
      if (!res.ok) {
        let msg = "Couldn't create the preview. Please try again.";
        try {
          const d = await res.json();
          if (typeof d.detail === "string") msg = d.detail;
        } catch {}
        throw new Error(msg);
      }
      const blob = await res.blob();
      setPreview({ url: URL.createObjectURL(blob) });
      track("outfit_visualized", { with_wardrobe: Object.keys(ownedPhotos).length > 0 });
    } catch (err) {
      setPreviewError(err instanceof Error ? err.message : "Couldn't create the preview.");
    } finally {
      setPreviewLoading(false);
    }
  }

  return (
    <div>
      {/* Hero */}
      <section className="rise mx-auto max-w-6xl px-5 pt-16 pb-10 text-center md:pt-24">
        <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-xs font-medium text-ink/80">
          <span className="h-1.5 w-1.5 rounded-full bg-wine" /> AI stylist · Wardrobe vision · Trend intelligence
        </span>
        <h1 className="mx-auto mt-6 max-w-4xl font-serif text-5xl leading-[1.05] font-bold md:text-7xl">
          Dress for the moment, <span className="gradient-text italic">from the wardrobe you own.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-muted">
          StyleAI plans a complete outfit around your occasion, the weather and your taste, styled with this
          season&apos;s trends, then shows you where to shop anything you&apos;re missing.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <a href="#stylist" className="btn btn-primary px-7">Style me now</a>
          <Link href="/wardrobe" className="btn btn-outline px-7">Upload my wardrobe</Link>
        </div>
      </section>

      {/* Trend palette strip */}
      <div className="relative mb-12 overflow-hidden border-y border-white/10 bg-black/30 py-3" aria-hidden="true">
        <div className="marquee flex w-max gap-10 whitespace-nowrap">
          {[...PALETTE, ...PALETTE].map(([name, hex], i) => (
            <span key={i} className="flex items-center gap-2 text-sm text-ink/70">
              <span className="h-3 w-3 rounded-full ring-1 ring-white/20" style={{ background: hex }} />
              {name}
            </span>
          ))}
        </div>
      </div>

      <section id="stylist" className="mx-auto grid max-w-6xl scroll-mt-24 gap-8 px-5 lg:grid-cols-[1fr_1.1fr]">
        {/* Form */}
        <form onSubmit={generate} className="card space-y-5 p-6 md:p-8">
          <h2 className="font-serif text-2xl font-bold">Plan an outfit</h2>
          <div>
            <label className="label" htmlFor="occasion">Occasion</label>
            <input
              id="occasion"
              className="field"
              value={occasion}
              onChange={(e) => setOccasion(e.target.value)}
              placeholder="Office presentation, Diwali party, first date…"
              maxLength={80}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Select label="Gender" value={gender} onChange={setGender} options={["Female", "Male", "Non-binary"]} />
            <Select label="Weather" value={weather} onChange={setWeather} options={["Mild", "Hot & sunny", "Humid", "Rainy", "Cold", "Snow"]} />
            <Select label="Style" value={style} onChange={setStyle} options={["Smart casual", "Minimal", "Classic", "Streetwear", "Boho", "Luxury", "Indo-western", "Traditional"]} />
            <Select label="Dress code" value={dressCode} onChange={setDressCode} options={["Smart Casual", "Business", "Casual", "Party", "Black Tie", "Traditional"]} />
          </div>
          <div>
            <label className="label" htmlFor="color">Favourite colour</label>
            <div className="flex items-center gap-3">
              <input id="color" type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-11 w-16 cursor-pointer rounded-lg border border-white/15 bg-sand" />
              <span className="font-mono text-sm text-muted">{color.toUpperCase()}</span>
            </div>
          </div>

          <div className="space-y-3 rounded-xl bg-sand/60 p-4 text-sm">
            <label className="flex items-start gap-3">
              <input type="checkbox" className="mt-1 accent-wine" checked={useTrends} onChange={(e) => setUseTrends(e.target.checked)} />
              <span>
                <strong>Apply the trend layer</strong>
                <span className="block text-muted">Style with this season&apos;s colours and silhouettes. <Link href="/trends" className="text-wine underline">See trends</Link></span>
              </span>
            </label>
            <label className={`flex items-start gap-3 ${wardrobe.length === 0 ? "opacity-60" : ""}`}>
              <input type="checkbox" className="mt-1 accent-wine" disabled={wardrobe.length === 0} checked={wardrobeOn} onChange={(e) => setUseWardrobe(e.target.checked)} />
              <span>
                <strong>Use my wardrobe</strong>
                <span className="block text-muted">
                  {wardrobe.length === 0 ? (
                    <>No items yet. <Link href="/wardrobe" className="text-wine underline">Upload your clothes</Link></>
                  ) : (
                    <>{wardrobe.length} item{wardrobe.length === 1 ? "" : "s"} saved. <Link href="/wardrobe" className="text-wine underline">Manage</Link></>
                  )}
                </span>
              </span>
            </label>
          </div>

          {error && <p className="rounded-lg bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</p>}

          <button type="submit" disabled={loading} className="btn btn-primary w-full py-4 text-base">
            {loading ? "Styling your look…" : "Generate my outfit"}
          </button>
        </form>

        {/* Result */}
        <div className="card p-6 md:p-8">
          {!outfit ? (
            <div className="flex h-full min-h-[420px] flex-col items-center justify-center text-center">
              <div className="mb-5 grid h-20 w-20 place-items-center rounded-full border border-white/10 bg-gradient-to-br from-[#5c1832] to-[#1d1719] font-serif text-3xl text-gold">S</div>
              <h3 className="font-serif text-2xl font-bold">Your look appears here</h3>
              <p className="mt-2 max-w-sm text-muted">Fill in the occasion and preferences, then generate. Each outfit comes with trend notes and shopping links.</p>
            </div>
          ) : (
            <div className="rise">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="eyebrow">Your outfit</p>
                  <h3 className="mt-1 font-serif text-2xl font-bold capitalize">{occasion}</h3>
                </div>
                <div className="rounded-2xl bg-gradient-to-br from-[#f2a7c0] to-[#d9b77e] px-4 py-2 text-center text-[#170d11]">
                  <div className="text-2xl font-bold">{outfit.style_score}</div>
                  <div className="text-[10px] tracking-widest uppercase opacity-70">Style score</div>
                </div>
              </div>

              <dl className="mt-6 divide-y divide-white/10">
                {SLOTS.map((s) => {
                  const value = outfit[s.key];
                  const fromWardrobe = outfit.wardrobe_items_used.some((w) => value.toLowerCase().includes(w.toLowerCase()));
                  return (
                    <div key={s.key} className="flex items-baseline justify-between gap-4 py-3">
                      <dt className="w-28 shrink-0 text-xs font-semibold tracking-widest text-muted uppercase">{s.label}</dt>
                      <dd className="flex-1 font-medium">
                        {value}
                        {fromWardrobe && <span className="ml-2 rounded-full bg-sand px-2 py-0.5 text-xs text-wine">Your wardrobe</span>}
                      </dd>
                    </div>
                  );
                })}
              </dl>

              <p className="mt-5 rounded-xl bg-sand/60 p-4 text-sm leading-6">{outfit.reason}</p>

              {outfit.trend_tags.length > 0 && (
                <div className="mt-5">
                  <p className="label">On-trend this season</p>
                  <div className="flex flex-wrap gap-2">
                    {outfit.trend_tags.map((t) => (
                      <span key={t} className="rounded-full border border-wine/30 px-3 py-1 text-sm text-wine">{t}</span>
                    ))}
                  </div>
                </div>
              )}
              {outfit.wardrobe_items_used.length > 0 && (
                <p className="mt-4 text-sm text-muted">
                  Uses {outfit.wardrobe_items_used.length} item{outfit.wardrobe_items_used.length === 1 ? "" : "s"} from your wardrobe: {outfit.wardrobe_items_used.join(", ")}.
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      {/* See the look */}
      {outfit && (
        <section className="rise mx-auto mt-12 max-w-6xl px-5">
          <p className="eyebrow">See the look</p>
          <h2 className="mt-2 font-serif text-3xl font-bold">Your outfit, piece by piece</h2>

          {looksLoading ? (
            <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
              {SLOTS.map((sl) => (
                <div key={sl.key} className="aspect-[3/4] animate-pulse rounded-2xl bg-white/5" />
              ))}
            </div>
          ) : (
            <>
              <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
                {SLOTS.filter((sl) => outfit[sl.key] && outfit[sl.key].toLowerCase() !== "not needed").map((sl, i) => {
                  const own = ownedPhotos[sl.key];
                  const found = looks?.find((l) => l.slot === sl.label)?.photo;
                  const src = own || found?.image;
                  return (
                    <figure
                      key={sl.key}
                      className="rise group relative aspect-[3/4] overflow-hidden rounded-2xl border border-white/10 bg-sand"
                      style={{ animationDelay: `${i * 80}ms` }}
                    >
                      {src ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={src} alt={own ? outfit[sl.key] : found?.alt || outfit[sl.key]} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" loading="lazy" />
                      ) : (
                        <div
                          className="flex h-full items-center justify-center gap-2 pb-12"
                          style={{
                            background: `radial-gradient(circle at 50% 38%, ${/^#[0-9a-fA-F]{6}/.test(outfit.palette?.[sl.key] || "") ? outfit.palette[sl.key].slice(0, 7) : "#5c1832"}cc, #16100f 78%)`,
                          }}
                        >
                          {emojisFor(outfit[sl.key], sl.key).map((e) => (
                            <span key={e} className="text-6xl drop-shadow-[0_8px_16px_rgba(0,0,0,0.45)] transition duration-500 group-hover:scale-110 md:text-7xl">
                              {e}
                            </span>
                          ))}
                        </div>
                      )}
                      {own && <span className="absolute top-3 left-3 rounded-full bg-black/70 px-3 py-1 text-xs text-ink">Yours</span>}
                      <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/50 to-transparent p-4 pt-10">
                        <p className="text-[10px] font-semibold tracking-[0.2em] text-gold uppercase">{sl.label}</p>
                        <p className="mt-1 text-sm leading-snug font-medium">{outfit[sl.key]}</p>
                      </figcaption>
                    </figure>
                  );
                })}
              </div>
              {looks && looks.some((l) => l.photo) && (
                <p className="mt-3 text-xs text-muted">
                  Inspiration photos, not exact products ·{" "}
                  {looks
                    .filter((l) => l.photo)
                    .map((l, i, arr) => (
                      <span key={l.slot}>
                        <a href={l.photo!.page_url} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">
                          {l.photo!.photographer}
                        </a>
                        {i < arr.length - 1 ? ", " : ""}
                      </span>
                    ))}{" "}
                  on{" "}
                  <a href="https://www.pexels.com" target="_blank" rel="noopener noreferrer" className="underline">Pexels</a>
                </p>
              )}
            </>
          )}

          {features?.ai_preview && (
            <div className="card mt-6 flex flex-col items-center p-6 text-center">
              {preview ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={preview.url} alt={`AI flat-lay of ${outfit.top}, ${outfit.bottom}, ${outfit.shoes}, ${outfit.accessories}`} className="max-h-[640px] rounded-2xl" />
                  <span className="mt-2 text-xs text-muted">AI-generated preview</span>
                </>
              ) : (
                <>
                  <p className="font-serif text-2xl font-bold">See it as one look</p>
                  <p className="mt-2 text-sm text-muted">Generate a photo-style flat-lay of this exact outfit.</p>
                  <button onClick={seeThisLook} disabled={previewLoading} className="btn btn-primary mt-5">
                    {previewLoading ? "Styling your flat-lay…" : "See this look"}
                  </button>
                </>
              )}
              {previewError && <p className="mt-3 rounded-lg bg-red-500/10 px-4 py-3 text-sm text-red-300">{previewError}</p>}
            </div>
          )}
        </section>
      )}

      {/* Shop the look */}
      {outfit && shopItems.length > 0 && (
        <section className="mx-auto mt-12 max-w-6xl px-5">
          <p className="eyebrow">Shop the look</p>
          <h2 className="mt-2 font-serif text-3xl font-bold">Find the pieces you&apos;re missing</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {shopItems.map((item) => (
              <div key={item.label} className="card flex flex-col p-5">
                <p className="text-xs font-semibold tracking-widest text-muted uppercase">{item.label}</p>
                <p className="mt-1 flex-1 font-medium capitalize">{item.query}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {shopLinks(item.query).map((l) => (
                    <a
                      key={l.store}
                      href={l.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => track("shop_click", { slot: item.label, store: l.store })}
                      className="rounded-full border border-ink/15 px-3 py-1 text-sm hover:border-wine hover:text-wine"
                    >
                      {l.store} ↗
                    </a>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* SAZERI */}
      <section className="mx-auto mt-16 max-w-6xl px-5">
        <div className="grid items-center gap-8 overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#5c1832] via-[#2b1019] to-[#16100f] p-8 md:grid-cols-[1.4fr_1fr] md:p-12">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] text-gold uppercase">Featured brand partner</p>
            <h2 className="mt-3 font-serif text-3xl font-bold md:text-4xl">SAZERI Studio</h2>
            <p className="mt-4 max-w-xl text-ink/80">
              Pune-born clothing label and StyleAI&apos;s first brand partner. The SAZERI collection is coming to
              Shop the Look soon. Until then, see the latest drops and reach out on Instagram.
            </p>
          </div>
          <div className="md:text-right">
            <a
              href={SAZERI.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => track("sazeri_click", { source: "home" })}
              className="btn bg-ivory text-ink hover:bg-sand"
            >
              Follow @{SAZERI.handle} ↗
            </a>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto mt-16 max-w-6xl px-5">
        <div className="grid gap-6 md:grid-cols-4">
          {[
            ["01", "Upload your wardrobe", "Photograph your clothes. Gemini Vision tags category, colour, pattern and occasion."],
            ["02", "Describe the moment", "Occasion, weather, dress code and your colour. The trend layer adds what's in this season."],
            ["03", "Get a complete look", "A styled outfit that prefers pieces you already own, with a style score and reasoning."],
            ["04", "Shop what's missing", "Search links for each gap in the outfit, plus our partner brand SAZERI Studio."],
          ].map(([n, t, d]) => (
            <div key={n} className="card p-6">
              <p className="gradient-text font-serif text-4xl">{n}</p>
              <h3 className="mt-3 font-semibold">{t}</h3>
              <p className="mt-2 text-sm text-muted">{d}</p>
            </div>
          ))}
        </div>
      </section>
      <HireMe source="home" />
    </div>
  );
}
