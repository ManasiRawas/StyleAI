"use client";

import { useEffect, useState } from "react";
import { api, type Trends } from "@/lib/api";
import { track } from "@/lib/track";

const ARROW: Record<string, string> = { rising: "↑ Rising", stable: "→ Stable", cooling: "↓ Cooling" };

function Signal({ n }: { n: number }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`Signal ${n} of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={`h-1.5 w-4 rounded-full ${i <= n ? "bg-wine" : "bg-sand"}`} />
      ))}
    </span>
  );
}

export default function TrendsPage() {
  const [t, setT] = useState<Trends | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Trends>("trends").then(setT).catch((e) => setError(e.message));
    track("trend_view", {});
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <p className="eyebrow">Trend intelligence</p>
      <h1 className="mt-2 font-serif text-4xl font-bold">{t ? `Trend report · ${t.season}` : "Trend report"}</h1>
      <p className="mt-3 max-w-2xl text-muted">
        The trend layer that feeds the stylist. When it&apos;s switched on, outfits lean towards these colours,
        silhouettes and pieces, and each look shows which trends it uses.
      </p>
      {error && <p className="mt-6 rounded-lg bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</p>}

      {t && (
        <>
          <section className="mt-10">
            <h2 className="font-serif text-2xl font-bold">Colour story</h2>
            <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {t.colors.map((c) => (
                <div key={c.name} className="card overflow-hidden">
                  <div className="h-28" style={{ background: c.hex }} />
                  <div className="p-4">
                    <p className="font-semibold">{c.name}</p>
                    <div className="mt-2 flex items-center justify-between text-xs text-muted">
                      <Signal n={c.signal} />
                      <span>{ARROW[c.direction]}</span>
                    </div>
                    <p className="mt-2 text-xs text-muted">Pairs with {c.pairs_with.join(", ")}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="mt-12 grid gap-8 md:grid-cols-2">
            <div className="card p-6">
              <h2 className="font-serif text-2xl font-bold">Silhouettes</h2>
              <ul className="mt-4 divide-y divide-white/10">
                {t.silhouettes.map((s) => (
                  <li key={s.name} className="flex items-center justify-between py-3">
                    <span>{s.name}</span>
                    <span className="flex items-center gap-3 text-xs text-muted"><Signal n={s.signal} />{ARROW[s.direction]}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="card p-6">
              <h2 className="font-serif text-2xl font-bold">Key pieces</h2>
              <ul className="mt-4 divide-y divide-white/10">
                {t.pieces.map((p) => (
                  <li key={p.name} className="flex items-center justify-between py-3">
                    <span>{p.name} <span className="text-xs text-muted">· {p.category}</span></span>
                    <Signal n={p.signal} />
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="mt-12">
            <h2 className="font-serif text-2xl font-bold">Themes</h2>
            <div className="mt-5 grid gap-4 md:grid-cols-4">
              {t.themes.map((th) => (
                <div key={th.name} className="card p-5">
                  <p className="font-semibold">{th.name}</p>
                  <p className="mt-2 text-sm text-muted">{th.description}</p>
                </div>
              ))}
            </div>
          </section>

          <p className="mt-10 text-xs text-muted">
            Method: {t.source_note} Last updated {t.updated}.
          </p>
        </>
      )}
    </div>
  );
}
