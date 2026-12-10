export type Outfit = {
  top: string;
  bottom: string;
  shoes: string;
  accessories: string;
  palette: { top: string; bottom: string; shoes: string; accessories: string };
  one_piece: boolean;
  style_score: number;
  reason: string;
  trend_tags: string[];
  wardrobe_items_used: string[];
  shop_items: { label: string; query: string }[];
};

export type WardrobeItem = {
  id: string;
  name: string;
  category: string;
  color_name: string;
  color_hex: string;
  pattern: string;
  style_tags: string[];
  season: string;
  occasions: string[];
  thumb: string;
  added_at: string;
};

export type Trends = {
  season: string;
  updated: string;
  source_note: string;
  colors: { name: string; hex: string; signal: number; direction: string; pairs_with: string[] }[];
  silhouettes: { name: string; signal: number; direction: string }[];
  pieces: { name: string; category: string; signal: number }[];
  themes: { name: string; description: string }[];
};

export type AppConfig = {
  payment_links: { premium: string; pro: string };
  brand: { instagram_handle: string; instagram_url: string };
  contact: { address: string };
  features?: { look_photos: boolean; ai_preview: boolean };
};

export type LookPhoto = {
  slot: string;
  query: string;
  photo: { image: string; alt: string; photographer: string; photographer_url: string; page_url: string } | null;
};

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/${path}`, init);
  if (!res.ok) {
    let msg = "Something went wrong. Please try again.";
    try {
      const data = await res.json();
      if (typeof data.detail === "string") msg = data.detail;
    } catch {}
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export const SAZERI = {
  handle: "sazeristudio",
  url: "https://www.instagram.com/sazeristudio/",
};

export const MANASI = {
  linkedin: "https://www.linkedin.com/in/manasi-rawas-analytics",
  email: "manasirawas26@gmail.com",
  github: "https://github.com/ManasiRawas",
};

export const ADDRESS = "1305 Kasba Peth, Pune, Maharashtra, India";

export function shopLinks(query: string) {
  const q = encodeURIComponent(query);
  return [
    { store: "Myntra", url: `https://www.myntra.com/${query.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}` },
    { store: "Ajio", url: `https://www.ajio.com/search/?text=${q}` },
    { store: "Amazon", url: `https://www.amazon.in/s?k=${q}` },
  ];
}
