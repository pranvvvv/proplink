import type { AreaValue, Field, FloorValue, ListingData } from "./schema";
import { categoryById } from "./schema";

export function formatINR(n: number): string {
  return "₹" + Math.round(n).toLocaleString("en-IN");
}

export function formatPriceShort(n: number | undefined | null): string {
  if (n == null || !isFinite(Number(n))) return "";
  const v = Number(n);
  const trim = (x: number) => (Math.round(x * 100) / 100).toString();
  if (v >= 1e7) return `₹${trim(v / 1e7)} Cr`;
  if (v >= 1e5) return `₹${trim(v / 1e5)} Lakh`;
  if (v >= 1e3) return `₹${trim(v / 1e3)}K`;
  return formatINR(v);
}

export function formatArea(a: unknown): string {
  if (!a || typeof a !== "object") return a ? String(a) : "";
  const { value, unit } = a as AreaValue;
  return `${Number(value).toLocaleString("en-IN")} ${unit}`;
}

const TO_SQFT: Record<string, number> = {
  sqft: 1, "sq yd": 9, sqm: 10.7639, acre: 43560, cent: 435.6, guntha: 1089, ground: 2400, bigha: 27000, hectare: 107639,
};
export function areaInSqft(a: unknown): number | null {
  if (!a || typeof a !== "object") return null;
  const { value, unit } = a as AreaValue;
  const m = TO_SQFT[unit];
  return m ? value * m : null;
}

export function formatFloor(v: unknown): string {
  if (!v || typeof v !== "object") return v ? String(v) : "";
  const { floor, total } = v as FloorValue;
  const fl = /^\d+$/.test(floor) ? ordinal(Number(floor)) : floor;
  return total ? `${fl} of ${total} floors` : `${fl} floor`;
}

function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function formatDate(v: unknown): string {
  if (!v) return "";
  const s = String(v);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const d = new Date(s + "T00:00:00");
    if (d.getTime() <= Date.now()) return "Immediately";
    return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  }
  return s;
}

export function displayValue(field: Field, v: unknown): string {
  if (v == null || v === "" || (Array.isArray(v) && v.length === 0)) return "";
  switch (field.type) {
    case "price": return typeof v === "number" ? formatPriceShort(v) : String(v);
    case "area": return formatArea(v);
    case "floor": return formatFloor(v);
    case "multi": return Array.isArray(v) ? v.join(", ") : String(v);
    case "date": return formatDate(v);
    case "media": return Array.isArray(v) ? `${v.length} file${v.length === 1 ? "" : "s"}` : "";
    default: return String(v);
  }
}

export function headlinePrice(category: string, d: ListingData): { amount: string; suffix: string } {
  const cat = categoryById(category);
  if (!cat) return { amount: "", suffix: "" };
  if (cat.deal === "rent" || cat.deal === "pg") {
    const rent = d.rent as number | undefined;
    return { amount: rent ? formatINR(rent) : "Price on request", suffix: rent ? (cat.deal === "pg" ? "/ bed / month" : "/ month") : "" };
  }
  if (cat.deal === "project") {
    const from = d.priceFrom as number | undefined, to = d.priceTo as number | undefined;
    if (!from) return { amount: "Price on request", suffix: "" };
    const range = to && to > from;
    return { amount: range ? `${formatPriceShort(from)} – ${formatPriceShort(to)}` : formatPriceShort(from), suffix: range ? "" : "onwards" };
  }
  const p = d.price as number | undefined;
  return { amount: p ? formatPriceShort(p) : "Price on request", suffix: p && d.negotiable === "Yes" ? "Negotiable" : "" };
}

export function placeLine(d: ListingData): string {
  return [d.society, d.locality, d.city].filter(Boolean).join(", ");
}

export function makeTitle(category: string, d: ListingData): string {
  const cat = categoryById(category);
  if (!cat) return "Property listing";
  const where = [d.locality, d.city].filter(Boolean).join(", ");
  const inWhere = where ? ` in ${where}` : "";
  switch (cat.kind) {
    case "residential": {
      const bhk = d.bhk ? `${d.bhk} ` : "";
      const type = String(d.propertyType || (cat.id.startsWith("house") ? "House" : "Apartment"));
      return `${bhk}${type} for ${cat.deal === "sale" ? "Sale" : "Rent"}${inWhere}`;
    }
    case "plot": {
      const area = d.plotArea ? `${formatArea(d.plotArea)} ` : "";
      return `${area}${d.propertyType || "Plot"} for Sale${inWhere}`;
    }
    case "commercial":
      return `${d.propertyType || "Commercial Space"} for ${cat.deal === "sale" ? "Sale" : "Lease"}${inWhere}`;
    case "pg":
      return `${d.pgName || "PG"} — ${d.gender === "Co-living (Anyone)" ? "Co-living" : `PG for ${d.gender || "All"}`}${inWhere}`;
    case "project":
      return `${d.projectName || "New Project"}${d.developer ? ` by ${d.developer}` : ""}${where ? ` — ${where}` : ""}`;
  }
}

const join = (xs: string[]) => xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;

export function makeDescription(category: string, d: ListingData): string {
  const cat = categoryById(category);
  if (!cat) return "";
  const where = [d.locality, d.city].filter(Boolean).join(", ");
  const am = Array.isArray(d.amenities) ? (d.amenities as string[]) : [];
  const p: string[] = [];
  switch (cat.kind) {
    case "residential": {
      const type = String(d.propertyType || "home").toLowerCase();
      p.push(`Presenting a well-planned ${d.bhk || ""} ${type}${d.society ? ` in ${d.society}` : ""}${where ? `, ${where}` : ""}, available for ${cat.deal === "sale" ? "sale" : "rent"}.`.replace(/\s+/g, " "));
      const facts: string[] = [];
      if (d.builtUpArea) facts.push(`${formatArea(d.builtUpArea)} of built-up space`);
      if (d.bathrooms) facts.push(`${d.bathrooms} bathroom${d.bathrooms === "1" ? "" : "s"}`);
      if (d.balconies && d.balconies !== "0") facts.push(`${d.balconies} balcon${d.balconies === "1" ? "y" : "ies"}`);
      if (facts.length) p.push(`The home offers ${join(facts)}.`);
      const more: string[] = [];
      if (d.floor) more.push(`it sits on the ${formatFloor(d.floor)}`);
      if (d.facing) more.push(`faces ${d.facing}`);
      if (d.furnishing) more.push(`comes ${String(d.furnishing).toLowerCase()}`);
      if (more.length) p.push(`${join(more).replace(/^./, (c) => c.toUpperCase())}.`);
      if (Array.isArray(d.furnishingItems) && d.furnishingItems.length) p.push(`Included: ${join(d.furnishingItems as string[])}.`);
      if (d.parking && d.parking !== "None") p.push(`Parking: ${d.parking}.`);
      if (cat.deal === "sale" && d.status) p.push(d.status === "Ready to move" ? "It is ready to move in." : `Possession is expected by ${formatDate(d.possessionDate) || "the committed date"}.`);
      if (cat.deal === "rent" && Array.isArray(d.tenants)) p.push(`Ideal for ${join((d.tenants as string[]).map((t) => t.toLowerCase()))}.`);
      break;
    }
    case "plot":
      p.push(`A ${d.plotArea ? formatArea(d.plotArea) + " " : ""}${String(d.propertyType || "plot").toLowerCase()}${d.society ? ` in ${d.society}` : ""}${where ? `, ${where}` : ""} is available for sale.`);
      if (d.facing) p.push(`The plot is ${d.facing}-facing${d.roadWidth ? ` on a ${d.roadWidth} road` : ""}${d.corner === "Yes" ? " and is a corner plot" : ""}.`);
      if (Array.isArray(d.approval) && d.approval.length) p.push(`Approvals: ${join(d.approval as string[])}.`);
      break;
    case "commercial":
      p.push(`${d.propertyType || "Commercial space"}${where ? ` in ${where}` : ""} available for ${cat.deal === "sale" ? "sale" : "lease"}${d.builtUpArea ? `, with ${formatArea(d.builtUpArea)} of built-up area` : ""}.`);
      if (d.floor) p.push(`Located on the ${formatFloor(d.floor)}, ${String(d.furnishing || "").toLowerCase()}.`);
      if (d.suitableFor) p.push(`Well suited for ${d.suitableFor}.`);
      if (d.preLeased === "Yes") p.push(`The property is pre-leased${d.currentRent ? `, currently earning ${formatPriceShort(d.currentRent as number)} a month` : ""}.`);
      break;
    case "pg":
      p.push(`${d.pgName || "This PG"} offers comfortable ${d.gender === "Co-living (Anyone)" ? "co-living" : `stay for ${String(d.gender || "").toLowerCase()}`}${where ? ` in ${where}` : ""}.`);
      if (Array.isArray(d.sharing)) p.push(`Room options: ${join((d.sharing as string[]).map((s) => s.toLowerCase()))}.`);
      if (d.meals && d.meals !== "No meals") p.push(`Meals: ${String(d.meals).toLowerCase()}.`);
      break;
    case "project":
      p.push(`${d.projectName || "This project"}${d.developer ? ` by ${d.developer}` : ""} is a ${String(d.status || "new").toLowerCase()} ${String(d.propertyType || "residential").toLowerCase()} project${where ? ` in ${where}` : ""}.`);
      if (Array.isArray(d.configurations)) p.push(`It offers ${join(d.configurations as string[])} homes${d.sizeRange ? ` ranging from ${d.sizeRange}` : ""}.`);
      if (d.landArea || d.towers) p.push(`Spread across ${[d.landArea ? formatArea(d.landArea) : "", d.towers ? String(d.towers) : ""].filter(Boolean).join(" with ")}.`);
      if (d.possessionDate) p.push(`Possession is planned for ${formatDate(d.possessionDate)}.`);
      if (d.reraId) p.push(`RERA registered: ${d.reraId}.`);
      break;
  }
  if (am.length) p.push(`Amenities include ${join(am.slice(0, 8).map((a) => a.toLowerCase()))}${am.length > 8 ? " and more" : ""}.`);
  if (d.landmark) p.push(`Close to ${String(d.landmark).replace(/^(near|close to|opp\.?|opposite|next to)\s+/i, "")}.`);
  p.push(`Photos, videos and documents are all on this page — reach out to schedule a visit.`);
  return p.join(" ").replace(/\s+/g, " ").replace(/ \./g, ".").trim();
}

export type KeyFact = { label: string; value: string };

export function keyFacts(category: string, d: ListingData): KeyFact[] {
  const cat = categoryById(category);
  const out: KeyFact[] = [];
  const push = (label: string, v: unknown, fmt?: (x: unknown) => string) => {
    const s = v == null || v === "" ? "" : fmt ? fmt(v) : String(v);
    if (s) out.push({ label, value: s });
  };
  if (!cat) return out;
  switch (cat.kind) {
    case "residential":
      push("Configuration", d.bhk); push("Area", d.builtUpArea, formatArea); push("Furnishing", d.furnishing);
      push(cat.deal === "sale" ? "Status" : "Available", cat.deal === "sale" ? d.status : d.availableFrom, cat.deal === "sale" ? undefined : formatDate);
      break;
    case "plot":
      push("Plot area", d.plotArea, formatArea); push("Facing", d.facing); push("Road width", d.roadWidth); push("Type", d.propertyType);
      break;
    case "commercial":
      push("Type", d.propertyType); push("Area", d.builtUpArea, formatArea); push("Floor", d.floor, formatFloor); push("Furnishing", d.furnishing);
      break;
    case "pg":
      push("For", d.gender); push("Meals", d.meals); push("Deposit", d.deposit); push("Available", d.availableFrom, formatDate);
      break;
    case "project":
      push("Configurations", d.configurations, (x) => (x as string[]).join(", ")); push("Sizes", d.sizeRange); push("Status", d.status); push("Possession", d.possessionDate, formatDate);
      break;
  }
  return out.slice(0, 4);
}
