import Link from "next/link";
import { ADDRESS, SAZERI } from "@/lib/api";

export default function Footer() {
  return (
    <footer className="mt-24 border-t border-white/10 bg-black/50 text-ink backdrop-blur">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-3">
        <div>
          <p className="font-serif text-2xl font-bold">
            Style<span className="gradient-text">AI</span>
          </p>
          <p className="mt-3 max-w-xs text-sm text-ink/70">
            An AI stylist that plans outfits around your occasion, the weather, your own wardrobe and this
            season&apos;s trends.
          </p>
        </div>
        <div className="text-sm">
          <p className="mb-3 font-semibold uppercase tracking-widest text-ink/50">Explore</p>
          <ul className="space-y-2 text-ink/80">
            <li><Link href="/wardrobe" className="hover:text-white">Wardrobe</Link></li>
            <li><Link href="/trends" className="hover:text-white">Trend report</Link></li>
            <li><Link href="/insights" className="hover:text-white">Live product insights</Link></li>
            <li><Link href="/pricing" className="hover:text-white">Pricing</Link></li>
            <li><Link href="/about#privacy" className="hover:text-white">Privacy</Link></li>
          </ul>
        </div>
        <div className="text-sm">
          <p className="mb-3 font-semibold uppercase tracking-widest text-ink/50">Contact</p>
          <p className="text-ink/80">{ADDRESS}</p>
          <p className="mt-3 text-ink/80">
            Reach out on Instagram:{" "}
            <a href={SAZERI.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-white underline-offset-4 hover:underline">
              @{SAZERI.handle}
            </a>
          </p>
        </div>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-ink/50">
        © 2026 StyleAI · Built by{" "}
        <Link href="/#hire" className="underline-offset-2 hover:underline">Manasi Rawas</Link>, open to new roles · in partnership with SAZERI Studio
      </div>
    </footer>
  );
}
