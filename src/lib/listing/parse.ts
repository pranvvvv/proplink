// Free, offline natural-language parsing for the listing agent. No AI API needed.
import type { AreaValue, CategoryId, Field, FloorValue, ListingData } from "./schema";

const norm = (s: string) => s.toLowerCase().replace(/[₹,]/g, "").replace(/\s+/g, " ").trim();

export function parsePrice(input: string): number | null {
  const s = norm(input).replace(/rs\.?|inr|rupees?/g, "").trim();
  const m = s.match(/(\d+(?:\.\d+)?)\s*(crores?|cr|c|lakhs?|lacs?|lac|lk|l|thousand|k)?\b/);
  if (!m) return null;
  const n = parseFloat(m[1]);
  const u = m[2] || "";
  let mult = 1;
  if (/^(crores?|cr|c)$/.test(u)) mult = 1e7;
  else if (/^(lakhs?|lacs?|lac|lk|l)$/.test(u)) mult = 1e5;
  else if (/^(thousand|k)$/.test(u)) mult = 1e3;
  const v = n * mult;
  return v > 0 ? Math.round(v) : null;
}

const UNIT_ALIASES: [RegExp, string][] = [
  [/^(sq\.?\s*ft|sqft|sft|square\s*feet|sq\s*feet|ft2|feet)$/, "sqft"],
  [/^(sq\.?\s*yds?|sq\s*yards?|square\s*yards?|gaj|yards?)$/, "sq yd"],
  [/^(sq\.?\s*m|sqm|square\s*met(er|re)s?|m2)$/, "sqm"],
  [/^(acres?|ac)$/, "acre"],
  [/^(cents?)$/, "cent"],
  [/^(gunthas?|guntas?)$/, "guntha"],
  [/^(grounds?)$/, "ground"],
  [/^(bighas?)$/, "bigha"],
  [/^(hectares?|ha)$/, "hectare"],
];

export function parseArea(input: string): AreaValue | null {
  const s = norm(input);
  const dims = s.match(/(\d+(?:\.\d+)?)\s*(?:x|\*|by|×)\s*(\d+(?:\.\d+)?)/);
  if (dims) return { value: Math.round(parseFloat(dims[1]) * parseFloat(dims[2])), unit: "sqft" };
  const m = s.match(/(\d+(?:\.\d+)?)\s*([a-z.\s0-9]*)/);
  if (!m) return null;
  const value = parseFloat(m[1]);
  if (!(value > 0)) return null;
  const rawUnit = (m[2] || "").trim().replace(/\.$/, "");
  let unit = "sqft";
  for (const [re, u] of UNIT_ALIASES) {
    if (re.test(rawUnit) || re.test(rawUnit.split(" ").slice(0, 2).join(" ")) || re.test(rawUnit.split(" ")[0] || "")) { unit = u; break; }
  }
  return { value, unit };
}

export function parseFloor(input: string): FloorValue | null {
  const s = norm(input);
  const total = s.match(/(?:of|out of|\/|total)\s*(\d+)/);
  let floor: string | null = null;
  if (/\b(ground|g)\b/.test(s)) floor = "Ground";
  else if (/\b(lower ground|lg)\b/.test(s)) floor = "Lower ground";
  else if (/\bbasement\b/.test(s)) floor = "Basement";
  else {
    const m = s.match(/(\d+)/);
    if (m) floor = m[1];
  }
  if (!floor) return null;
  return { floor, total: total ? parseInt(total[1], 10) : undefined };
}

const YES = /^(y|yes|yeah|yep|yup|haan|ha|han|ji|sure|ok|okay|correct|true|allowed|of course|1)\b/;
const NO = /^(n|no|nope|nah|nahi|nahin|not|false|never|0)\b/;
export function parseYesNo(input: string): "Yes" | "No" | null {
  const s = norm(input);
  if (YES.test(s)) return "Yes";
  if (NO.test(s)) return "No";
  return null;
}

const SYNONYMS: Record<string, string[]> = {
  "Fully furnished": ["full", "fully", "furnished"],
  "Semi-furnished": ["semi"],
  Unfurnished: ["un", "unfurnished", "not furnished", "empty", "bare"],
  "Ready to move": ["ready", "rtm", "completed"],
  "Under construction": ["uc", "under", "construction", "ongoing"],
  "Included in rent": ["included", "inclusive", "yes"],
  Extra: ["extra", "excluded", "separate", "no"],
  "Co-living (Anyone)": ["co-living", "coliving", "anyone", "both", "unisex"],
  "No restriction": ["no", "any", "none", "no restriction"],
  "Vegetarian only": ["veg", "vegetarian"],
  None: ["none", "no", "nil", "0", "zero"],
};

export function matchChoice(input: string, options: string[], loose = true): string | null {
  const s = norm(input);
  if (!s) return null;
  const n = (o: string) => norm(o);
  let hit = options.find((o) => n(o) === s);
  if (hit) return hit;
  // numeric shorthand: "3" -> "3 BHK"
  if (/^\d+(\.\d+)?$/.test(s)) {
    hit = options.find((o) => n(o).startsWith(s + " ") || n(o) === s + "+" || n(o).startsWith(s + "+"));
    if (hit) return hit;
    const num = parseFloat(s);
    hit = options.find((o) => /\+/.test(o) && num >= parseFloat(o));
    if (hit) return hit;
  }
  const bhk = s.match(/(\d+)\s*bhk/);
  if (bhk) { hit = options.find((o) => n(o).startsWith(bhk[1] + " bhk") || (/\+/.test(o) && parseInt(bhk[1]) >= parseInt(o))); if (hit) return hit; }
  for (const o of options) {
    const syn = SYNONYMS[o];
    if (syn && syn.some((w) => s === w || s.startsWith(w + " ") || s.includes(w) && w.length > 3)) return o;
  }
  hit = options.find((o) => n(o).includes(s) && s.length >= 2);
  if (hit) return hit;
  hit = options.find((o) => s.includes(n(o)));
  if (hit) return hit;
  if (!loose) return null;
  const words = s.split(" ").filter((w) => w.length > 2);
  hit = options.find((o) => words.some((w) => n(o).split(/[\s/()-]+/).includes(w)));
  return hit || null;
}

export function parseMulti(input: string, options: string[], allowCustom = false): string[] {
  const parts = input.split(/,|\n|;|\band\b|&|\+(?!\s*bhk)/i).map((x) => x.trim()).filter(Boolean);
  const out: string[] = [];
  for (const p of parts) {
    const m = matchChoice(p, options, !allowCustom);
    if (m) { if (!out.includes(m)) out.push(m); }
    else if (allowCustom) {
      const t = p.replace(/^./, (c) => c.toUpperCase());
      if (!out.includes(t)) out.push(t);
    }
  }
  return out;
}

export function parseDate(input: string): string | null {
  const s = norm(input);
  if (/^(now|immediate|immediately|asap|today|ready|right away)/.test(s)) return new Date().toISOString().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const d = new Date(input);
  if (!isNaN(d.getTime()) && /\d/.test(input)) {
    // "Dec 2027" style — keep as text if no day given
    if (!/\b\d{1,2}\b.*\b\d{4}\b|\d{1,2}[/-]\d{1,2}/.test(input)) return input.trim();
    return d.toISOString().slice(0, 10);
  }
  return input.trim() || null;
}

export function parsePhone(input: string): string | null {
  const digits = input.replace(/[^\d+]/g, "");
  const m = digits.match(/^(\+?91)?(\d{10})$/);
  if (m) return `+91 ${m[2].slice(0, 5)} ${m[2].slice(5)}`;
  if (/^\+\d{8,15}$/.test(digits)) return digits;
  return null;
}

export function parseEmail(input: string): string | null {
  const m = input.trim().match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
  return m ? m[0].toLowerCase() : null;
}

export type ParseResult = { ok: true; value: unknown; pretty?: string } | { ok: false; error: string };

export function parseFor(field: Field, input: string): ParseResult {
  const t = input.trim();
  switch (field.type) {
    case "price": {
      const v = parsePrice(t);
      return v ? { ok: true, value: v } : { ok: false, error: "I couldn't read that amount. Try something like *85 lakh*, *1.2 cr* or *35000*." };
    }
    case "area": {
      const v = parseArea(t);
      return v ? { ok: true, value: v } : { ok: false, error: "Please share the area with a number, like *1450 sqft*, *200 sq yd* or *2 acres*." };
    }
    case "floor": {
      const v = parseFloor(t);
      return v ? { ok: true, value: v } : { ok: false, error: "Tell me the floor like *7 of 14* or *ground of 4*." };
    }
    case "number": {
      const m = t.replace(/,/g, "").match(/\d+(\.\d+)?/);
      return m ? { ok: true, value: parseFloat(m[0]) } : { ok: false, error: "Please enter a number." };
    }
    case "yesno": {
      const v = parseYesNo(t);
      return v ? { ok: true, value: v } : { ok: false, error: "Just a *yes* or *no* is fine." };
    }
    case "choice": {
      const v = matchChoice(t, field.options || []);
      return v ? { ok: true, value: v } : { ok: false, error: `Please pick one: ${(field.options || []).join(" · ")}` };
    }
    case "multi": {
      const v = parseMulti(t, field.options || [], field.allowCustom);
      return v.length ? { ok: true, value: v } : { ok: false, error: "Pick one or more options, or type them separated by commas." };
    }
    case "date": {
      const v = parseDate(t);
      return v ? { ok: true, value: v } : { ok: false, error: "Try a date like *15 Jan 2027* or say *immediately*." };
    }
    case "phone": {
      const v = parsePhone(t);
      return v ? { ok: true, value: v } : { ok: false, error: "That doesn't look like a valid phone number. Use 10 digits, e.g. *98765 43210*." };
    }
    case "email": {
      const v = parseEmail(t);
      return v ? { ok: true, value: v } : { ok: false, error: "That email doesn't look right — try again or say *skip*." };
    }
    default:
      return t.length >= 1 ? { ok: true, value: t } : { ok: false, error: "Please type an answer." };
  }
}

// ---------- Opening-message understanding ----------
export const CITIES = [
  "Mumbai", "Navi Mumbai", "Thane", "Pune", "Bengaluru", "Bangalore", "Hyderabad", "Secunderabad", "Chennai", "Delhi", "New Delhi",
  "Gurugram", "Gurgaon", "Noida", "Greater Noida", "Ghaziabad", "Faridabad", "Kolkata", "Ahmedabad", "Surat", "Vadodara", "Jaipur",
  "Lucknow", "Kanpur", "Indore", "Bhopal", "Nagpur", "Nashik", "Chandigarh", "Mohali", "Kochi", "Trivandrum", "Thiruvananthapuram",
  "Coimbatore", "Madurai", "Mysuru", "Mysore", "Mangaluru", "Visakhapatnam", "Vijayawada", "Bhubaneswar", "Patna", "Ranchi",
  "Dehradun", "Goa", "Panaji", "Raipur", "Ludhiana", "Amritsar", "Guwahati", "Agra", "Varanasi", "Rajkot",
];
const CITY_CANON: Record<string, string> = { bangalore: "Bengaluru", gurgaon: "Gurugram", mysore: "Mysuru", "new delhi": "Delhi", trivandrum: "Thiruvananthapuram" };

export type Intent = { category?: CategoryId; data: ListingData };

export function understandOpening(text: string): Intent {
  const s = norm(text);
  const data: ListingData = {};
  const rent = /\b(rent|rental|lease|tenant|to let|let out)\b/.test(s);
  const sell = /\b(sell|sale|resale|selling|buyer)\b/.test(s);
  let category: CategoryId | undefined;
  if (/\b(pg|paying guest|co-?living|hostel)\b/.test(s)) category = "pg";
  else if (/\b(project|launch|developer|builder|tower|township)\b/.test(s) && !rent) category = "project";
  else if (/\b(plot|land|site|acre|guntha|farm ?land)\b/.test(s)) category = "plot-sale";
  else if (/\b(office|shop|showroom|warehouse|godown|commercial|retail|co-working|coworking|shed)\b/.test(s)) category = rent ? "commercial-rent" : "commercial-sale";
  else if (/\b(villa|independent house|house|bungalow|row ?house|duplex)\b/.test(s)) category = rent ? "house-rent" : "house-sale";
  else if (/\b(flat|apartment|bhk|rk|penthouse|studio)\b/.test(s) || rent || sell) category = rent ? "apartment-rent" : "apartment-sale";

  const bhk = s.match(/(\d)\s*(?:\.5)?\s*bhk/);
  if (bhk) data.bhk = parseInt(bhk[1]) >= 5 ? "5+ BHK" : `${bhk[1]} BHK`;
  if (/\b1\s*rk\b/.test(s)) data.bhk = "1 RK";

  const priceM = s.match(/(\d+(?:\.\d+)?)\s*(crores?|cr|lakhs?|lacs?|lac|l|k|thousand)\b/);
  if (priceM) {
    const v = parsePrice(priceM[0]);
    if (v) {
      if (rent || category === "pg") data.rent = v; else if (category === "project") data.priceFrom = v; else data.price = v;
    }
  }
  const areaM = s.match(/(\d+(?:\.\d+)?)\s*(sq\.?\s*ft|sqft|sft|square feet|sq\.?\s*yds?|sq yards?|gaj|acres?|guntha|cents?)\b/);
  if (areaM) {
    const a = parseArea(areaM[0]);
    if (a) {
      if (category === "plot-sale") data.plotArea = a;
      else if (category === "project") data.landArea = a;
      else data.builtUpArea = a;
    }
  }
  for (const c of CITIES) {
    const re = new RegExp(`\\b${c.toLowerCase()}\\b`);
    if (re.test(s)) { data.city = CITY_CANON[c.toLowerCase()] || c; break; }
  }
  // locality: "in X" / "at X" — first chunk that is not the city
  const loc = text.match(/\b(?:in|at|near)\s+([A-Z][\w.'-]*(?:\s+[A-Z][\w.'-]*){0,3})/);
  if (loc) {
    const cand = loc[1].trim();
    if (!data.city || cand.toLowerCase() !== String(data.city).toLowerCase()) {
      const parts = cand.split(/\s+/);
      const cityIdx = parts.findIndex((p) => CITIES.some((c) => c.toLowerCase() === p.toLowerCase()));
      const l = cityIdx > 0 ? parts.slice(0, cityIdx).join(" ") : cityIdx === 0 ? "" : cand;
      if (l) data.locality = l;
    }
  }
  if (/\bfully furnished\b/.test(s)) data.furnishing = "Fully furnished";
  else if (/\bsemi[- ]?furnished\b/.test(s)) data.furnishing = "Semi-furnished";
  else if (/\bunfurnished\b/.test(s)) data.furnishing = "Unfurnished";
  if (/\bvilla\b/.test(s)) data.propertyType = "Villa";
  else if (/\bpenthouse\b/.test(s)) data.propertyType = "Penthouse";
  else if (/\b(flat|apartment)\b/.test(s) && category?.startsWith("apartment")) data.propertyType = "Apartment";
  else if (/\boffice\b/.test(s) && category?.startsWith("commercial")) data.propertyType = "Office Space";
  else if (/\bshop\b/.test(s) && category?.startsWith("commercial")) data.propertyType = "Shop";
  return { category, data };
}
