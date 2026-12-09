import type { Metadata } from "next";
import Link from "next/link";
import { ADDRESS, SAZERI } from "@/lib/api";

export const metadata: Metadata = { title: "About" };

const STACK = [
  ["Frontend", "Next.js 16, React 19, TypeScript, Tailwind CSS 4"],
  ["Backend", "Python, FastAPI, Pydantic"],
  ["AI", "Google Gemini Flash-Lite with model fallback: structured JSON outfits and vision-based wardrobe tagging"],
  ["Data", "First-party product analytics, event store, curated seasonal trend dataset"],
  ["Cloud", "Live on Vercel (frontend + Python API); containerised and scripted for Google Cloud Run"],
];

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-5 py-12">
      <p className="eyebrow">About StyleAI</p>
      <h1 className="mt-2 font-serif text-4xl font-bold">Fashion, data and AI in one product</h1>
      <p className="mt-5 text-lg leading-8 text-muted">
        Most people own more clothes than they wear, and still feel they have nothing to wear. StyleAI closes that
        gap: it learns your wardrobe from photos, styles complete outfits for real occasions, keeps you current
        with a seasonal trend layer, and only then points you to shop for what&apos;s genuinely missing.
      </p>

      <section className="mt-12 grid gap-6 md:grid-cols-2">
        {[
          ["Fashion AI", "Gemini Vision catalogues each uploaded garment by category, colour, pattern, season and occasion."],
          ["Trend intelligence", "A versioned seasonal trend dataset shapes recommendations, and every outfit reports which trends it uses."],
          ["Product analytics", "Event tracking powers a live dashboard: funnel, retention, click-through and wardrobe adoption."],
          ["Commerce", "Shop the Look links, founding-member payment links and a brand partnership with SAZERI Studio."],
        ].map(([t, d]) => (
          <div key={t} className="card p-6">
            <h2 className="font-semibold">{t}</h2>
            <p className="mt-2 text-sm text-muted">{d}</p>
          </div>
        ))}
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-2xl font-bold">How it&apos;s built</h2>
        <dl className="mt-4 divide-y divide-white/10">
          {STACK.map(([k, v]) => (
            <div key={k} className="grid gap-1 py-3 sm:grid-cols-[140px_1fr]">
              <dt className="text-sm font-semibold">{k}</dt>
              <dd className="text-sm text-muted">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-sm">
          See the <Link href="/insights" className="text-wine underline">live product metrics</Link> or the{" "}
          <a href="https://github.com/ManasiRawas/StyleAI" target="_blank" rel="noopener noreferrer" className="text-wine underline">source code on GitHub</a>.
        </p>
      </section>

      <section className="mt-12 rounded-3xl bg-sand/70 p-8">
        <h2 className="font-serif text-2xl font-bold">Built by Manasi Rawas</h2>
        <p className="mt-3 text-muted">
          Business and data analyst working at the intersection of fashion, technology and consumer intelligence,
          and founder of SAZERI Studio, StyleAI&apos;s first brand partner.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <a href="https://www.linkedin.com/in/manasi-rawas-analytics" target="_blank" rel="noopener noreferrer" className="btn btn-primary">LinkedIn ↗</a>
          <a href={SAZERI.url} target="_blank" rel="noopener noreferrer" className="btn btn-outline">@{SAZERI.handle} ↗</a>
        </div>
      </section>

      <section id="privacy" className="mt-12 scroll-mt-24">
        <h2 className="font-serif text-2xl font-bold">Privacy</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-muted">
          <li>Wardrobe photos are resized in your browser and sent to Google Gemini only to describe the item. They are not stored on our servers.</li>
          <li>Your wardrobe list and thumbnails are saved in your own browser and can be removed at any time.</li>
          <li>We record anonymous usage events (for example &quot;outfit generated&quot;) with a random ID to improve the product. No names, emails or photos are collected.</li>
          <li>Payments are handled entirely by Razorpay; we never see card details.</li>
        </ul>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-2xl font-bold">Contact</h2>
        <p className="mt-3 text-muted">{ADDRESS}</p>
        <p className="mt-2 text-muted">
          Reach out on Instagram:{" "}
          <a href={SAZERI.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-wine">@{SAZERI.handle}</a>
        </p>
      </section>
    </div>
  );
}
