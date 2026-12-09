"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type Row = { name: string; count: number };
type Summary = {
  window_days: number;
  generated_at: string;
  kpis: Record<string, number>;
  daily: { date: string; visitors: number; outfits: number }[];
  funnel: { step: string; visitors: number }[];
  top_occasions: Row[];
  top_styles: Row[];
  shop_clicks_by_slot: Row[];
  wardrobe_categories: Row[];
  plan_interest: Row[];
};

const KPI: { key: string; label: string; suffix?: string; hint: string }[] = [
  { key: "unique_visitors", label: "Unique visitors", hint: "Anonymous browsers in the window" },
  { key: "outfits_generated", label: "Outfits generated", hint: "Successful AI outfit generations" },
  { key: "outfits_per_visitor", label: "Outfits per visitor", hint: "Engagement depth" },
  { key: "shop_click_through_rate", label: "Shop click-through", suffix: "%", hint: "Shop clicks ÷ outfits generated" },
  { key: "returning_visitor_rate", label: "Returning visitors", suffix: "%", hint: "Active on 2+ different days" },
  { key: "wardrobe_outfit_rate", label: "Outfits using wardrobe", suffix: "%", hint: "Outfits that used uploaded items" },
  { key: "trend_aligned_outfit_rate", label: "Trend-aligned outfits", suffix: "%", hint: "Outfits matching 1+ trend signal" },
  { key: "avg_style_score", label: "Avg. style score", hint: "Model's self-rated score (0–100)" },
];

function Bars({ rows, empty }: { rows: Row[]; empty: string }) {
  if (rows.length === 0) return <p className="text-sm text-muted">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.count));
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.name}>
          <div className="flex justify-between text-sm"><span>{r.name}</span><span className="text-muted">{r.count}</span></div>
          <div className="mt-1 h-2 rounded-full bg-sand"><div className="h-2 rounded-full bg-wine" style={{ width: `${(r.count / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

export default function InsightsPage() {
  const [s, setS] = useState<Summary | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Summary>("analytics/summary?days=30").then(setS).catch((e) => setError(e.message));
  }, []);

  const maxDaily = s ? Math.max(1, ...s.daily.map((d) => Math.max(d.visitors, d.outfits))) : 1;
  const top = s?.funnel[0]?.visitors || 0;

  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <p className="eyebrow">Product analytics</p>
      <h1 className="mt-2 font-serif text-4xl font-bold">Live product insights</h1>
      <p className="mt-3 max-w-2xl text-muted">
        Real usage of StyleAI over the last 30 days, from first-party anonymous event tracking. No personal data
        is collected. Updates every minute.
      </p>
      {error && <p className="mt-6 rounded-lg bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</p>}
      {!s && !error && <p className="mt-10 text-muted">Loading metrics…</p>}

      {s && (
        <>
          <div className="mt-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {KPI.map((k) => (
              <div key={k.key} className="card p-5" title={k.hint}>
                <p className="text-xs font-semibold tracking-widest text-muted uppercase">{k.label}</p>
                <p className="mt-2 font-serif text-3xl font-bold">{s.kpis[k.key] ?? 0}{k.suffix}</p>
                <p className="mt-1 text-xs text-muted">{k.hint}</p>
              </div>
            ))}
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
            <div className="card p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">Daily activity · last 14 days</h2>
                <div className="flex gap-4 text-xs text-muted">
                  <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-ink/25" />Visitors</span>
                  <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-wine" />Outfits</span>
                </div>
              </div>
              <div className="mt-6 flex h-48 items-end gap-1.5">
                {s.daily.map((d) => (
                  <div key={d.date} className="flex flex-1 flex-col items-center gap-1" title={`${d.date}: ${d.visitors} visitors, ${d.outfits} outfits`}>
                    <div className="flex h-40 w-full items-end gap-0.5">
                      <div className="flex-1 rounded-t bg-ink/25" style={{ height: `${(d.visitors / maxDaily) * 100}%` }} />
                      <div className="flex-1 rounded-t bg-wine" style={{ height: `${(d.outfits / maxDaily) * 100}%` }} />
                    </div>
                    <span className="text-[10px] text-muted">{d.date.slice(8)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="card p-6">
              <h2 className="font-semibold">Conversion funnel</h2>
              <ul className="mt-5 space-y-4">
                {s.funnel.map((f) => (
                  <li key={f.step}>
                    <div className="flex justify-between text-sm"><span>{f.step}</span><span className="text-muted">{f.visitors} · {top ? Math.round((100 * f.visitors) / top) : 0}%</span></div>
                    <div className="mt-1 h-3 rounded-full bg-sand"><div className="h-3 rounded-full bg-gradient-to-r from-[#f2a7c0] to-[#d9b77e]" style={{ width: `${top ? (100 * f.visitors) / top : 0}%` }} /></div>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            <div className="card p-6"><h2 className="mb-4 font-semibold">Top styles</h2><Bars rows={s.top_styles} empty="No outfits yet." /></div>
            <div className="card p-6"><h2 className="mb-4 font-semibold">Top occasions</h2><Bars rows={s.top_occasions} empty="Shown once an occasion is used twice." /></div>
            <div className="card p-6"><h2 className="mb-4 font-semibold">Wardrobe mix</h2><Bars rows={s.wardrobe_categories} empty="No wardrobe uploads yet." /></div>
            <div className="card p-6"><h2 className="mb-4 font-semibold">Shop clicks by slot</h2><Bars rows={s.shop_clicks_by_slot} empty="No shop clicks yet." /></div>
          </div>

          <p className="mt-6 text-xs text-muted">Generated {new Date(s.generated_at).toLocaleString()} · AI error rate {s.kpis.ai_error_rate}%</p>
        </>
      )}
    </div>
  );
}
