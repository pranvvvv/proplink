// The listing agent: a deterministic conversational engine. It runs entirely in the
// browser, understands free text with the parsers in ./parse, and never calls a paid API.
import { activeFields, categoryById, CATEGORIES, type CategoryId, type Field, type ListingData, type MediaRef } from "./schema";
import { displayValue, makeDescription, formatPriceShort, formatArea } from "./format";
import { matchChoice, parseFor, parseYesNo, understandOpening } from "./parse";

export type Widget =
  | { type: "categories" }
  | { type: "choice"; fieldKey: string; options: string[]; optional?: boolean }
  | { type: "multi"; fieldKey: string; options: string[]; optional?: boolean }
  | { type: "media"; fieldKey: string; kind: MediaRef["kind"]; optional?: boolean }
  | { type: "description"; fieldKey: string }
  | { type: "skip"; fieldKey: string }
  | { type: "auth" }
  | { type: "profile" }
  | { type: "review" };

export type AgentMessage = {
  id: string;
  role: "assistant" | "user";
  text: string;
  widget?: Widget;
};

export type Profile = { name: string; phone?: string | null; email?: string | null; company?: string | null };

export type AgentState = {
  stage: "category" | "questions" | "review";
  category?: CategoryId;
  data: ListingData;
  skipped: string[];
  pendingKey?: string;
  editKey?: string;
  history: string[]; // answered keys in order, for "back"
  profileAsked?: boolean;
};

export const PROFILE_KEY = "__profile";

let seq = 0;
const mid = () => `m${Date.now().toString(36)}${(seq++).toString(36)}`;
export const say = (text: string, widget?: Widget): AgentMessage => ({ id: mid(), role: "assistant", text, widget });
export const userMsg = (text: string): AgentMessage => ({ id: mid(), role: "user", text });

export function initialState(): AgentState {
  return { stage: "category", data: {}, skipped: [], history: [] };
}

export function greeting(name?: string): AgentMessage[] {
  return [
    say(`Hi${name ? ` ${name.split(" ")[0]}` : ""}! 👋 I'm your listing assistant. Tell me about the property in your own words — for example *"Selling a 3 BHK in Whitefield, Bengaluru for 1.2 cr"* — or pick a type below. I'll ask the rest, collect photos, videos and documents, and build one professional link you can share on WhatsApp.`, { type: "categories" }),
  ];
}

const ACKS = ["Got it.", "Perfect.", "Noted.", "Great.", "Lovely.", "Okay!", "Done."];
const ack = (i: number) => ACKS[i % ACKS.length];

const isEmpty = (v: unknown) => v == null || v === "" || (Array.isArray(v) && v.length === 0);

export function fieldByKey(s: AgentState, key: string): Field | undefined {
  return activeFields(s.category, s.data).find((f) => f.key === key);
}

export function nextField(s: AgentState): Field | undefined {
  if (s.editKey) return fieldByKey(s, s.editKey);
  return activeFields(s.category, s.data).find((f) => isEmpty(s.data[f.key]) && !s.skipped.includes(f.key));
}

export function progress(s: AgentState): { done: number; total: number } {
  const fields = activeFields(s.category, s.data);
  const done = fields.filter((f) => !isEmpty(s.data[f.key]) || s.skipped.includes(f.key)).length;
  return { done, total: fields.length };
}

function widgetFor(f: Field): Widget | undefined {
  switch (f.type) {
    case "choice": return { type: "choice", fieldKey: f.key, options: f.options || [], optional: f.optional };
    case "yesno": return { type: "choice", fieldKey: f.key, options: ["Yes", "No"], optional: f.optional };
    case "multi": return { type: "multi", fieldKey: f.key, options: f.options || [], optional: f.optional };
    case "media": return { type: "media", fieldKey: f.key, kind: f.mediaKind!, optional: f.optional };
    default:
      if (f.key === "description") return { type: "description", fieldKey: f.key };
      return f.optional ? { type: "skip", fieldKey: f.key } : undefined;
  }
}

function sectionIntro(prev: Field | undefined, next: Field): string {
  if (prev && prev.section === next.section) return "";
  switch (next.section) {
    case "location": return "📍 Let's pin down the location. ";
    case "details": return "🏠 Now a few property details. ";
    case "pricing": return "💰 Pricing next. ";
    case "amenities": return "✨ Almost there with the details. ";
    case "story": return "📝 Let's polish how it reads. ";
    case "contact": return "📞 Last step — contact details. ";
    default: return "";
  }
}

type Ctx = { loggedIn: boolean; profile?: Profile | null };

// Ask the next question (or move to review). Mutates nothing; returns new state + messages.
export function advance(s: AgentState, ctx: Ctx, prev?: Field, prefix = ""): { state: AgentState; out: AgentMessage[] } {
  const f = nextField(s);
  if (!f) {
    return {
      state: { ...s, stage: "review", pendingKey: undefined, editKey: undefined },
      out: [say(`${prefix}🎉 That's everything! Here's a summary of your listing. Tap any row to change it, then hit **Publish** to get your shareable link.`, { type: "review" })],
    };
  }
  // Media needs an account (files are stored against it).
  if (f.type === "media" && !ctx.loggedIn) {
    return {
      state: { ...s, pendingKey: f.key },
      out: [say(`${prefix}Next we'll upload photos, videos and documents. Create your free account first — it takes 20 seconds, starts your **3-day free trial**, and I'll keep everything you've told me so far.`, { type: "auth" })],
    };
  }
  // Offer to use the profile for contact fields.
  if (f.section === "contact" && !s.profileAsked && ctx.profile && isEmpty(s.data.contactName)) {
    const p = ctx.profile;
    return {
      state: { ...s, pendingKey: PROFILE_KEY, profileAsked: true },
      out: [say(`${prefix}📞 Should buyers contact **${p.name}**${p.phone ? ` at **${p.phone}**` : ""}${p.email ? ` (${p.email})` : ""}?`, { type: "profile" })],
    };
  }
  let text = f.ask;
  const data = { ...s.data };
  if (f.key === "description" && isEmpty(data.descriptionDraft)) {
    data.descriptionDraft = makeDescription(s.category!, data);
  }
  if (s.editKey && !isEmpty(s.data[f.key])) text += `\n\nCurrent: **${displayValue(f, s.data[f.key])}**`;
  const intro = s.editKey ? "" : sectionIntro(prev, f);
  return { state: { ...s, data, pendingKey: f.key, stage: "questions" }, out: [say(prefix + intro + text, widgetFor(f))] };
}

export function chooseCategory(s: AgentState, id: CategoryId, ctx: Ctx, extra: ListingData = {}): { state: AgentState; out: AgentMessage[] } {
  const cat = categoryById(id)!;
  const ns: AgentState = { ...s, category: id, stage: "questions", data: { ...s.data, ...extra } };
  const picked = summarizePicked(extra);
  const prefix = `Great — **${cat.short}**. ${picked ? `I've noted ${picked}. ` : ""}`;
  return advance(ns, ctx, undefined, prefix);
}

function summarizePicked(d: ListingData): string {
  const bits: string[] = [];
  if (d.bhk) bits.push(String(d.bhk));
  if (d.propertyType) bits.push(String(d.propertyType));
  if (d.builtUpArea) bits.push(formatArea(d.builtUpArea));
  if (d.plotArea) bits.push(formatArea(d.plotArea));
  if (d.price) bits.push(formatPriceShort(d.price as number));
  if (d.rent) bits.push(`${formatPriceShort(d.rent as number)}/month`);
  if (d.priceFrom) bits.push(`from ${formatPriceShort(d.priceFrom as number)}`);
  if (d.locality) bits.push(String(d.locality));
  if (d.city) bits.push(String(d.city));
  if (d.furnishing) bits.push(String(d.furnishing).toLowerCase());
  return bits.map((b) => `**${b}**`).join(", ");
}

const SKIP = /^(skip|na|n\/a|none|nothing|no thanks|later|pass|-)$/i;
const BACK = /^(back|go back|undo|previous)$/i;
const RESTART = /^(restart|start over|reset|new listing)$/i;
const DONE = /^(done|next|continue|that'?s it|finished|ok|okay|uploaded)$/i;
const KEEP = /^(use this|keep|keep it|looks good|good|fine|perfect|yes|ok|okay|use it)$/i;

export function reply(s: AgentState, text: string, ctx: Ctx): { state: AgentState; out: AgentMessage[] } {
  const t = text.trim();
  if (RESTART.test(t)) {
    const ns = initialState();
    return { state: ns, out: [say("Starting fresh. What would you like to list?", { type: "categories" })] };
  }

  if (s.stage === "category") {
    const direct = CATEGORIES.find((c) => [c.label, c.short, c.id].some((x) => x.toLowerCase() === t.toLowerCase()));
    if (direct) return chooseCategory(s, direct.id, ctx);
    const intent = understandOpening(t);
    if (intent.category) return chooseCategory(s, intent.category, ctx, intent.data);
    const m = matchChoice(t, CATEGORIES.map((c) => c.label));
    if (m) return chooseCategory(s, CATEGORIES.find((c) => c.label === m)!.id, ctx);
    return { state: s, out: [say("I can help with sales, rentals, plots, commercial spaces, PGs and new projects. Which one is this? (or describe it, e.g. *2 BHK flat for rent in Andheri*)", { type: "categories" })] };
  }

  if (s.stage === "review") {
    return { state: s, out: [say("Your listing is ready to publish. Tap a row in the summary to change it, or hit **Publish**.", { type: "review" })] };
  }

  if (BACK.test(t)) {
    const last = s.history[s.history.length - 1];
    if (!last) return { state: s, out: [say("We're at the first question already.")] };
    const data = { ...s.data };
    delete data[last];
    const ns: AgentState = { ...s, data, history: s.history.slice(0, -1), skipped: s.skipped.filter((k) => k !== last), editKey: undefined };
    return advance(ns, ctx, undefined, "Sure, let's redo that. ");
  }

  // Profile confirmation for contact details
  if (s.pendingKey === PROFILE_KEY) {
    const yn = parseYesNo(t);
    if (yn === "Yes" && ctx.profile) {
      const p = ctx.profile;
      const data = { ...s.data, contactName: p.name, contactPhone: p.phone || s.data.contactPhone, contactEmail: p.email || undefined, contactCompany: p.company || undefined };
      return advance({ ...s, data }, ctx, fieldByKey(s, "contactName"), "Perfect. ");
    }
    return advance(s, ctx, undefined, "No problem. ");
  }

  const f = s.pendingKey ? fieldByKey(s, s.pendingKey) : nextField(s);
  if (!f) return advance(s, ctx);

  const isOption = (f.options || []).some((o) => o.toLowerCase() === t.toLowerCase());
  if (SKIP.test(t) && !isOption) {
    if (!f.optional) return { state: s, out: [say(`I need this one to make the listing complete. ${f.ask}`, widgetFor(f))] };
    const data = { ...s.data };
    delete data[f.key];
    const ns: AgentState = { ...s, data, skipped: [...s.skipped.filter((k) => k !== f.key), f.key], history: [...s.history, f.key] };
    return finishAnswer(ns, f, ctx, "Skipped. ");
  }

  if (f.type === "media") {
    const files = (s.data[f.key] as MediaRef[] | undefined) || [];
    if (DONE.test(t) || /^skip/i.test(t)) {
      if (!files.length && !f.optional) return { state: s, out: [say("Please add at least one photo — listings with photos get far more replies. You can drag them in or tap **Add files**.", widgetFor(f))] };
      if (!files.length) return finishAnswer({ ...s, skipped: [...s.skipped, f.key], history: [...s.history, f.key] }, f, ctx, "Skipped. ");
      return finishAnswer({ ...s, history: [...s.history, f.key] }, f, ctx, `${files.length} ${files.length === 1 ? f.label.toLowerCase().replace(/s$/, "") : f.label.toLowerCase()} added. `);
    }
    return { state: s, out: [say("Use the uploader above to add files, then tap **Done**.", widgetFor(f))] };
  }

  if (f.key === "description") {
    const draft = String(s.data.descriptionDraft || "");
    const value = KEEP.test(t) && draft ? draft : t;
    if (value.length < 20) return { state: s, out: [say("That's a bit short for a description. Tap **Use this** to keep my draft, or write a few lines.", widgetFor(f))] };
    return finishAnswer({ ...s, data: { ...s.data, description: value }, history: [...s.history, f.key] }, f, ctx, "Lovely. ");
  }

  const r = parseFor(f, t);
  if (!r.ok) return { state: s, out: [say(r.error, widgetFor(f))] };
  const data = { ...s.data, [f.key]: r.value };
  const ns: AgentState = { ...s, data, skipped: s.skipped.filter((k) => k !== f.key), history: [...s.history, f.key] };
  const shown = displayValue(f, r.value);
  const echo = ["price", "area", "floor", "date", "phone"].includes(f.type) && shown ? `**${shown}** — ${ack(ns.history.length).toLowerCase()} ` : `${ack(ns.history.length)} `;
  return finishAnswer(ns, f, ctx, echo);
}

function finishAnswer(s: AgentState, f: Field, ctx: Ctx, prefix: string) {
  if (s.editKey) {
    // Re-generate the description draft if facts changed and the user kept the auto one.
    return advance({ ...s, editKey: undefined }, ctx, f, prefix);
  }
  return advance(s, ctx, f, prefix);
}

export function startEdit(s: AgentState, key: string, ctx: Ctx) {
  const ns: AgentState = { ...s, editKey: key, stage: "questions" };
  return advance(ns, ctx, undefined, "Sure — ");
}

export function setMedia(s: AgentState, key: string, files: MediaRef[]): AgentState {
  return { ...s, data: { ...s.data, [key]: files } };
}
