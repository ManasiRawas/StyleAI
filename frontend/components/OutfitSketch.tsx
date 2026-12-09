// A free, instant flat-lay illustration of the outfit, drawn in the outfit's own colours.
// Pieces taken from the user's wardrobe are shown as their real photos.

type Slot = "top" | "bottom" | "shoes" | "accessories";

export type SketchProps = {
  palette: Record<Slot, string>;
  onePiece: boolean;
  owned: Partial<Record<Slot, string>>; // slot -> thumbnail data URL
  labels: Record<Slot, string>;
};

function hex(c: string | undefined, fallback: string) {
  return c && /^#[0-9a-fA-F]{6}$/.test(c.slice(0, 7)) ? c.slice(0, 7) : fallback;
}

// Darken a hex colour for outlines and folds
function shade(c: string, amt = -0.28) {
  const n = parseInt(c.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v + v * amt)));
  return `rgb(${f(n >> 16)}, ${f((n >> 8) & 255)}, ${f(n & 255)})`;
}

function Photo({ href, x, y, w, h, id }: { href: string; x: number; y: number; w: number; h: number; id: string }) {
  return (
    <g>
      <clipPath id={id}>
        <rect x={x} y={y} width={w} height={h} rx={14} />
      </clipPath>
      <image href={href} x={x} y={y} width={w} height={h} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${id})`} />
      <rect x={x} y={y} width={w} height={h} rx={14} fill="none" stroke="#d9b77e" strokeWidth={2} />
      <rect x={x + 8} y={y + 8} width={46} height={18} rx={9} fill="#170d11" opacity={0.8} />
      <text x={x + 31} y={y + 21} textAnchor="middle" fontSize={10} fill="#f6efe7" fontFamily="Inter, sans-serif">Yours</text>
    </g>
  );
}

export default function OutfitSketch({ palette, onePiece, owned, labels }: SketchProps) {
  const top = hex(palette.top, "#f4efe3");
  const bottom = hex(palette.bottom, "#4b2e22");
  const shoes = hex(palette.shoes, "#2b2b2b");
  const acc = hex(palette.accessories, "#d9b77e");

  return (
    <svg viewBox="0 0 400 480" className="h-full w-full" role="img" aria-label={`Flat-lay sketch: ${Object.values(labels).join(", ")}`}>
      <defs>
        <filter id="soft" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="6" stdDeviation="7" floodColor="#000" floodOpacity="0.18" />
        </filter>
        <linearGradient id="linen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6f1e8" />
          <stop offset="1" stopColor="#ebe2d4" />
        </linearGradient>
      </defs>
      <rect width="400" height="480" rx="22" fill="url(#linen)" />

      {/* Top or one-piece */}
      {owned.top ? (
        <Photo href={owned.top} x={28} y={26} w={180} h={onePiece ? 420 : 200} id="own-top" />
      ) : onePiece ? (
        <g filter="url(#soft)">
          <path d="M88 40 Q118 58 148 40 L176 58 L162 112 Q178 220 206 440 L30 440 Q58 220 74 112 L60 58 Z" fill={top} stroke={shade(top)} strokeWidth={2} />
          <path d="M88 40 Q118 70 148 40" fill="none" stroke={shade(top)} strokeWidth={2} />
          <path d="M74 150 Q118 162 162 150" fill="none" stroke={shade(top, -0.15)} strokeWidth={3} />
        </g>
      ) : (
        <g filter="url(#soft)">
          <path d="M84 36 Q118 54 152 36 L204 62 L190 112 L168 104 L168 214 L68 214 L68 104 L46 112 L32 62 Z" fill={top} stroke={shade(top)} strokeWidth={2} />
          <path d="M84 36 Q118 66 152 36" fill="none" stroke={shade(top)} strokeWidth={2} />
          <line x1="118" y1="62" x2="118" y2="214" stroke={shade(top, -0.12)} strokeWidth={1.5} />
        </g>
      )}

      {/* Bottom */}
      {!onePiece &&
        (owned.bottom ? (
          <Photo href={owned.bottom} x={36} y={238} w={164} h={214} id="own-bottom" />
        ) : (
          <g filter="url(#soft)">
            <path d="M66 236 L172 236 L196 450 L130 450 L120 300 L110 450 L44 450 Z" fill={bottom} stroke={shade(bottom)} strokeWidth={2} />
            <rect x="66" y="236" width="106" height="14" fill={shade(bottom, -0.1)} />
            <line x1="120" y1="250" x2="120" y2="300" stroke={shade(bottom)} strokeWidth={1.5} />
          </g>
        ))}

      {/* Accessories: structured bag + necklace */}
      {owned.accessories ? (
        <Photo href={owned.accessories} x={236} y={40} w={136} h={150} id="own-acc" />
      ) : (
        <g filter="url(#soft)">
          <path d="M268 92 Q304 40 340 92" fill="none" stroke={shade(acc)} strokeWidth={5} strokeLinecap="round" />
          <rect x="246" y="92" width="116" height="86" rx="14" fill={acc} stroke={shade(acc)} strokeWidth={2} />
          <rect x="294" y="110" width="20" height="10" rx="3" fill={shade(acc, -0.4)} />
          <path d="M262 214 Q304 262 346 214" fill="none" stroke={acc} strokeWidth={3} />
          <circle cx="304" cy="240" r="7" fill={acc} stroke={shade(acc)} strokeWidth={1.5} />
        </g>
      )}

      {/* Shoes */}
      {owned.shoes ? (
        <Photo href={owned.shoes} x={236} y={292} w={136} h={150} id="own-shoes" />
      ) : (
        <g filter="url(#soft)">
          <path d="M252 318 Q262 300 276 304 L282 390 Q284 428 264 428 Q246 428 248 392 Z" fill={shoes} stroke={shade(shoes)} strokeWidth={2} />
          <path d="M312 330 Q322 312 336 316 L342 402 Q344 440 324 440 Q306 440 308 404 Z" fill={shoes} stroke={shade(shoes)} strokeWidth={2} />
          <ellipse cx="266" cy="318" rx="8" ry="5" fill={shade(shoes, -0.45)} />
          <ellipse cx="326" cy="330" rx="8" ry="5" fill={shade(shoes, -0.45)} />
        </g>
      )}
    </svg>
  );
}
