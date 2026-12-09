"use client";

import Link from "next/link";
import { useState } from "react";
import { api, shopLinks, SAZERI, type Outfit } from "@/lib/api";
import { useWardrobe } from "@/lib/wardrobe";
import { track } from "@/lib/track";

const SLOTS: { key: keyof Pick<Outfit, "top" | "bottom" | "shoes" | "accessories">; label: string }[] = [
  { key: "top", label: "Top" },
  { key: "bottom", label: "Bottom" },
  { key: "shoes", label: "Shoes" },
  { key: "accessories", label: "Accessories" },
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

  return (
    <div>
      {/* Hero */}
      <section className="mx-auto max-w-6xl px-5 pt-14 pb-10 text-center md:pt-20">
        <p className="eyebrow">AI fashion stylist</p>
        <h1 className="mx-auto mt-4 max-w-3xl font-serif text-4xl leading-tight font-bold md:text-6xl">
          Dress for the moment, from the wardrobe you already own.
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-muted">
          StyleAI plans a complete outfit around your occasion, the weather and your taste, styled with this
          season&apos;s trends, then shows you where to shop anything you&apos;re missing.
        </p>
      </section>

      <section className="mx-auto grid max-w-6xl gap-8 px-5 lg:grid-cols-[1fr_1.1fr]">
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
              <input id="color" type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-11 w-16 cursor-pointer rounded-lg border border-[#d8cfc2] bg-white" />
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

          {error && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

          <button type="submit" disabled={loading} className="btn btn-primary w-full py-4 text-base">
            {loading ? "Styling your look…" : "Generate my outfit"}
          </button>
        </form>

        {/* Result */}
        <div className="card p-6 md:p-8">
          {!outfit ? (
            <div className="flex h-full min-h-[420px] flex-col items-center justify-center text-center">
              <div className="mb-5 grid h-20 w-20 place-items-center rounded-full bg-sand font-serif text-3xl text-wine">S</div>
              <h3 className="font-serif text-2xl font-bold">Your look appears here</h3>
              <p className="mt-2 max-w-sm text-muted">Fill in the occasion and preferences, then generate. Each outfit comes with trend notes and shopping links.</p>
            </div>
          ) : (
            <div>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="eyebrow">Your outfit</p>
                  <h3 className="mt-1 font-serif text-2xl font-bold capitalize">{occasion}</h3>
                </div>
                <div className="rounded-2xl bg-ink px-4 py-2 text-center text-ivory">
                  <div className="text-2xl font-bold">{outfit.style_score}</div>
                  <div className="text-[10px] tracking-widest uppercase opacity-70">Style score</div>
                </div>
              </div>

              <dl className="mt-6 divide-y divide-[#eee6da]">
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
        <div className="grid items-center gap-8 overflow-hidden rounded-3xl bg-wine p-8 text-ivory md:grid-cols-[1.4fr_1fr] md:p-12">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] text-ivory/70 uppercase">Featured brand partner</p>
            <h2 className="mt-3 font-serif text-3xl font-bold md:text-4xl">SAZERI Studio</h2>
            <p className="mt-4 max-w-xl text-ivory/85">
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
              className="btn bg-ivory text-ink hover:bg-white"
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
            <div key={n} className="border-t border-ink/15 pt-5">
              <p className="font-serif text-3xl text-wine">{n}</p>
              <h3 className="mt-3 font-semibold">{t}</h3>
              <p className="mt-2 text-sm text-muted">{d}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
