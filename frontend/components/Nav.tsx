"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { track } from "@/lib/track";

const LINKS = [
  { href: "/", label: "Stylist" },
  { href: "/wardrobe", label: "Wardrobe" },
  { href: "/trends", label: "Trends" },
  { href: "/insights", label: "Insights" },
  { href: "/pricing", label: "Pricing" },
  { href: "/about", label: "About" },
];

export default function Nav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    track("page_view", { path: pathname });
  }, [pathname]);

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-ivory/70 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
        <Link href="/" className="font-serif text-2xl font-bold tracking-tight">
          Style<span className="gradient-text">AI</span>
        </Link>
        <nav className="hidden gap-7 text-sm font-medium md:flex">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={pathname === l.href ? "text-wine" : "text-ink/70 hover:text-ink"}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <Link
          href="/#hire"
          onClick={() => track("recruiter_click", { channel: "nav", source: pathname })}
          className="hidden rounded-full bg-gradient-to-r from-[#f2a7c0] to-[#d9b77e] px-4 py-1.5 text-sm font-semibold text-[#170d11] md:inline-block"
        >
          Hire Manasi
        </Link>
        <button
          className="rounded-full border border-white/20 px-4 py-1.5 text-sm md:hidden"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-label="Menu"
        >
          {open ? "Close" : "Menu"}
        </button>
      </div>
      {open && (
        <nav className="flex flex-col border-t border-white/10 px-5 py-3 md:hidden">
          <Link href="/#hire" onClick={() => setOpen(false)} className="py-2 font-semibold text-wine">Hire Manasi</Link>
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className={`py-2 ${pathname === l.href ? "text-wine" : "text-ink/80"}`}
            >
              {l.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
