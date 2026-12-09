"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, SAZERI, type AppConfig } from "@/lib/api";
import { track } from "@/lib/track";

const PLANS = [
  {
    id: "free",
    name: "Free",
    price: "₹0",
    note: "Everything available today",
    features: [
      "AI outfit generation",
      "Digital wardrobe with AI tagging",
      "Seasonal trend layer",
      "Shop the Look links",
    ],
  },
  {
    id: "premium",
    name: "Premium",
    price: "₹299",
    note: "Founding member · per month",
    features: [
      "Everything in Free",
      "Higher daily styling limits",
      "Early access to saved looks and outfit calendar",
      "Founding-member price locked in",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    price: "₹599",
    note: "Founding member · per month",
    features: [
      "Everything in Premium",
      "Early access to new AI features",
      "Priority support on Instagram",
      "Founding-member price locked in",
    ],
  },
] as const;

export default function PricingPage() {
  const [config, setConfig] = useState<AppConfig | null>(null);

  useEffect(() => {
    api<AppConfig>("config").then(setConfig).catch(() => {});
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <div className="text-center">
        <p className="eyebrow">Pricing</p>
        <h1 className="mt-2 font-serif text-4xl font-bold">Simple plans</h1>
        <p className="mx-auto mt-3 max-w-xl text-muted">
          StyleAI is free to use. Founding memberships support development and lock in early pricing as paid
          features roll out.
        </p>
      </div>

      <div className="mt-12 grid gap-6 md:grid-cols-3">
        {PLANS.map((p) => {
          const link = p.id === "free" ? "" : config?.payment_links[p.id] || "";
          const featured = p.id === "premium";
          return (
            <div key={p.id} className={`card flex flex-col p-7 ${featured ? "border-2 border-wine" : ""}`}>
              {featured && <span className="mb-3 self-start rounded-full bg-wine px-3 py-1 text-xs text-ivory">Most popular</span>}
              <h2 className="font-serif text-2xl font-bold">{p.name}</h2>
              <p className="mt-3 text-4xl font-bold">{p.price}</p>
              <p className="text-sm text-muted">{p.note}</p>
              <ul className="mt-6 flex-1 space-y-2 text-sm">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2"><span className="text-wine">✓</span>{f}</li>
                ))}
              </ul>
              {p.id === "free" ? (
                <Link href="/" className="btn btn-outline mt-7">Start styling</Link>
              ) : link ? (
                <a
                  href={link}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => track("plan_click", { plan: p.id })}
                  className={`btn mt-7 ${featured ? "btn-primary" : "btn-outline"}`}
                >
                  Become a founding member ↗
                </a>
              ) : (
                <button
                  className="btn mt-7 cursor-not-allowed border border-ink/15 text-muted"
                  disabled
                  onClick={() => track("plan_click", { plan: p.id })}
                >
                  Coming soon
                </button>
              )}
            </div>
          );
        })}
      </div>

      <p className="mt-8 text-center text-xs text-muted">
        Payments are processed securely by Razorpay. Prices in INR, inclusive of applicable taxes. For billing
        questions, reach out on Instagram{" "}
        <a href={SAZERI.url} target="_blank" rel="noopener noreferrer" className="underline">@{SAZERI.handle}</a>.
      </p>
    </div>
  );
}
