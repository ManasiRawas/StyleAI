"use client";

import { MANASI } from "@/lib/api";
import { track } from "@/lib/track";

const ROLES = [
  "Product Analyst (E-commerce / Fashion)",
  "Consumer Insights Analyst",
  "Data / BI Analyst · Power BI",
  "AI/ML Analyst · Junior AI Engineer",
  "Analytics Engineer",
  "Business Analyst",
];

export default function HireMe({ source }: { source: string }) {
  const subject = encodeURIComponent("Saw StyleAI – let's talk about a role");
  return (
    <section id="hire" className="mx-auto mt-20 max-w-6xl scroll-mt-24 px-5">
      <div className="card relative overflow-hidden p-8 md:p-12">
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#e58fab]/20 blur-3xl" />
        <p className="eyebrow">For recruiters & hiring teams</p>
        <h2 className="mt-3 max-w-3xl font-serif text-3xl leading-tight font-bold md:text-4xl">
          StyleAI was designed, built and shipped by <span className="gradient-text">Manasi Rawas</span>, and she&apos;s open to new roles.
        </h2>
        <p className="mt-4 max-w-2xl text-muted">
          5 years across business analysis, data analytics and AI/ML, plus founder of the clothing label SAZERI Studio.
          Open to remote, hybrid and relocation opportunities worldwide, available to join immediately.
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          {ROLES.map((r) => (
            <span key={r} className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-sm text-ink/85">{r}</span>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap gap-3">
          <a
            href={MANASI.linkedin}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track("recruiter_click", { channel: "linkedin", source })}
            className="btn btn-primary px-7"
          >
            Connect on LinkedIn ↗
          </a>
          <a
            href={`mailto:${MANASI.email}?subject=${subject}`}
            onClick={() => track("recruiter_click", { channel: "email", source })}
            className="btn btn-outline px-7"
          >
            Email Manasi
          </a>
          <a
            href={MANASI.github}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track("recruiter_click", { channel: "github", source })}
            className="btn btn-outline px-7"
          >
            More projects ↗
          </a>
        </div>
      </div>
    </section>
  );
}
