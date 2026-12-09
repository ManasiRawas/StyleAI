import { useSyncExternalStore } from "react";
import type { WardrobeItem } from "./api";

const KEY = "styleai_wardrobe_v1";
const EMPTY: WardrobeItem[] = [];
let cache: WardrobeItem[] | null = null;
const listeners = new Set<() => void>();

export function loadWardrobe(): WardrobeItem[] {
  if (cache) return cache;
  try {
    cache = JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch {
    cache = [];
  }
  return cache!;
}

export function saveWardrobe(items: WardrobeItem[]) {
  cache = items;
  listeners.forEach((l) => l());
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
    return true;
  } catch {
    return false;
  }
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

// Wardrobe lives in the browser; on the server it is always empty.
export function useWardrobe() {
  return useSyncExternalStore(subscribe, loadWardrobe, () => EMPTY);
}

// Resize an image file in the browser. Returns a JPEG blob and data URL.
export async function resizeImage(file: File, max: number, quality = 0.85) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    const blob = await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b!), "image/jpeg", quality));
    return { blob, dataUrl };
  } finally {
    URL.revokeObjectURL(url);
  }
}
