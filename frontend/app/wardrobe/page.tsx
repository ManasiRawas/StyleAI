"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { api, type WardrobeItem } from "@/lib/api";
import { loadWardrobe, resizeImage, saveWardrobe, useWardrobe } from "@/lib/wardrobe";
import { track } from "@/lib/track";

type Analysis = Omit<WardrobeItem, "id" | "thumb" | "added_at">;

const CATEGORIES = ["All", "Top", "Bottom", "Dress", "Ethnic wear", "Outerwear", "Shoes", "Accessories", "Bag"];

export default function WardrobePage() {
  const items = useWardrobe();
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("All");
  const inputRef = useRef<HTMLInputElement>(null);

  function persist(next: WardrobeItem[]) {
    if (!saveWardrobe(next)) setError("Your browser storage is full. Remove a few items to add more.");
  }

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError("");
    const list = Array.from(files).slice(0, 10);
    setBusy(list.length);
    let current = loadWardrobe();
    for (const file of list) {
      try {
        if (!file.type.startsWith("image/")) throw new Error(`${file.name} is not an image.`);
        const [upload, thumb] = await Promise.all([resizeImage(file, 1024), resizeImage(file, 320, 0.75)]);
        const form = new FormData();
        form.append("file", upload.blob, "item.jpg");
        const a = await api<Analysis>("analyze-item", { method: "POST", body: form });
        if (a.category === "Not clothing") throw new Error(`${file.name} doesn't look like clothing.`);
        const item: WardrobeItem = { ...a, id: crypto.randomUUID(), thumb: thumb.dataUrl, added_at: new Date().toISOString() };
        current = [item, ...current];
        persist(current);
        track("wardrobe_item_added", { category: a.category });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not analyse that image.");
      } finally {
        setBusy((b) => b - 1);
      }
    }
    if (inputRef.current) inputRef.current.value = "";
  }

  function remove(id: string) {
    const item = items.find((i) => i.id === id);
    persist(items.filter((i) => i.id !== id));
    if (item) track("wardrobe_item_removed", { category: item.category });
  }

  function rename(id: string, name: string) {
    persist(items.map((i) => (i.id === id ? { ...i, name } : i)));
  }

  const shown = filter === "All" ? items : items.filter((i) => i.category === filter);
  const counts = items.reduce<Record<string, number>>((acc, i) => ((acc[i.category] = (acc[i.category] || 0) + 1), acc), {});

  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div>
          <p className="eyebrow">Digital wardrobe</p>
          <h1 className="mt-2 font-serif text-4xl font-bold">Your wardrobe</h1>
          <p className="mt-3 max-w-xl text-muted">
            Upload photos of your clothes. AI identifies each piece so the stylist can build outfits from what you
            already own. Photos stay on this device.
          </p>
        </div>
        {items.length > 0 && (
          <Link href="/?wardrobe=1" className="btn btn-primary">Style me from my wardrobe →</Link>
        )}
      </div>

      <label
        className="card mt-8 flex cursor-pointer flex-col items-center justify-center border-2 border-dashed border-white/15 p-10 text-center hover:border-wine"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handleFiles(e.dataTransfer.files);
        }}
      >
        <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={(e) => handleFiles(e.target.files)} />
        <p className="font-serif text-xl font-bold">{busy > 0 ? `Analysing ${busy} item${busy === 1 ? "" : "s"}…` : "Add clothes"}</p>
        <p className="mt-2 text-sm text-muted">Drop photos here or tap to choose · JPG, PNG or WebP · up to 10 at a time</p>
        <p className="mt-1 text-xs text-muted">Tip: one item per photo, on a plain background.</p>
      </label>

      {error && <p className="mt-4 rounded-lg bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</p>}

      {items.length > 0 && (
        <>
          <div className="mt-10 flex flex-wrap gap-2">
            {CATEGORIES.filter((c) => c === "All" || counts[c]).map((c) => (
              <button
                key={c}
                onClick={() => setFilter(c)}
                className={`rounded-full px-4 py-1.5 text-sm ${filter === c ? "bg-ink text-ivory" : "border border-ink/15 bg-sand"}`}
              >
                {c} {c === "All" ? items.length : counts[c]}
              </button>
            ))}
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {shown.map((item) => (
              <div key={item.id} className="card overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.thumb} alt={item.name} className="aspect-square w-full bg-sand object-cover" />
                <div className="p-4">
                  <input
                    className="w-full bg-transparent font-medium outline-none focus:border-b focus:border-wine"
                    value={item.name}
                    onChange={(e) => rename(item.id, e.target.value)}
                    maxLength={80}
                    aria-label="Item name"
                  />
                  <div className="mt-2 flex items-center gap-2 text-xs text-muted">
                    <span className="h-3 w-3 rounded-full border border-white/20" style={{ background: item.color_hex }} />
                    {item.category} · {item.color_name} · {item.pattern}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {item.style_tags.slice(0, 3).map((t) => (
                      <span key={t} className="rounded-full bg-sand px-2 py-0.5 text-[11px]">{t}</span>
                    ))}
                  </div>
                  <button onClick={() => remove(item.id)} className="mt-3 text-xs text-muted hover:text-red-300">Remove</button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
