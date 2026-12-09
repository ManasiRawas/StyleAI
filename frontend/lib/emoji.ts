// Pick an emoji that matches a clothing description, e.g. "Burgundy pointed kitten heels" -> 👠
const RULES: [RegExp, string][] = [
  [/saree|sari|lehenga/, "🥻"],
  [/kimono|kurta|kurti|anarkali|sherwani|tunic/, "👘"],
  [/dress|gown|jumpsuit|playsuit|romper|skirt/, "👗"],
  [/swim|bikini/, "👙"],
  [/hoodie|sweatshirt|sweater|cardigan|jumper|knit/, "🧥"],
  [/coat|jacket|blazer|shacket|trench|parka/, "🧥"],
  [/t-shirt|tee|tank|camisole|crop top/, "👕"],
  [/shirt|blouse|top|polo/, "👚"],
  [/shorts/, "🩳"],
  [/jeans|trouser|pant|palazzo|chino|jogger|legging|denim|culotte/, "👖"],
  [/heel|stiletto|pump|kitten/, "👠"],
  [/sandal|kolhapuri|juttis?|mojari/, "👡"],
  [/boot/, "👢"],
  [/flat|loafer|mule|mary jane|ballet/, "🥿"],
  [/sneaker|trainer|running/, "👟"],
  [/oxford|brogue|derby|monk|dress shoe/, "👞"],
  [/clutch|purse|wallet/, "👛"],
  [/backpack/, "🎒"],
  [/bag|tote|handbag|satchel|sling|crossbody/, "👜"],
  [/sunglass|shades/, "🕶️"],
  [/watch/, "⌚"],
  [/necklace|pendant|chain|pearl/, "📿"],
  [/earring|hoop|stud|jhumka|chandbali|\bring|bangle|bracelet|jewel/, "💍"],
  [/\bcap\b|beanie/, "🧢"],
  [/\bhat\b|fedora/, "👒"],
  [/scarf|stole|dupatta|shawl/, "🧣"],
  [/\btie\b/, "👔"],
  [/belt|brooch|hair clip|hairpin/, "✨"],
];

const SLOT_DEFAULT: Record<string, string> = { top: "👚", bottom: "👖", shoes: "👟", accessories: "👜" };

export function emojiFor(text: string, slot: string): string {
  const t = text.toLowerCase();
  for (const [re, e] of RULES) if (re.test(t)) return e;
  return SLOT_DEFAULT[slot] || "✨";
}

// Accessories often list two things ("gold hoops and a tote"): return up to two emoji
export function emojisFor(text: string, slot: string): string[] {
  if (slot !== "accessories") return [emojiFor(text, slot)];
  const parts = text.split(/\s(?:and|&|\+|with)\s|,/i).map((p) => p.trim()).filter(Boolean);
  const found = [...new Set(parts.map((p) => emojiFor(p, slot)))];
  return found.slice(0, 2);
}
