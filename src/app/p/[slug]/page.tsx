import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Markdown } from "@astryxdesign/core/Markdown";
import { BadgeCheck, CheckCircle2, Download, Eye, FileText, MapPin, ShieldCheck, Sparkles, StickyNote } from "lucide-react";
import { getPublicListing, getOwnListingBySlug, bumpViews, publicData } from "@/lib/listings";
import { currentUser } from "@/lib/auth";
import { subState } from "@/lib/plan";
import { activeFields, categoryById, SECTION_LABELS, type ListingData, type MediaRef, type Section } from "@/lib/listing/schema";
import { areaInSqft, displayValue, formatINR, headlinePrice, keyFacts, placeLine } from "@/lib/listing/format";
import { Gallery, PlanGallery } from "@/components/listing/Gallery";
import { ContactCard, MobileContactBar } from "@/components/listing/ContactCard";
import { ShareButton } from "@/components/listing/ShareButton";
import { EmiCalculator } from "@/components/listing/EmiCalculator";
import { Logo } from "@/components/Logo";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  const pub = await getPublicListing(slug);
  if (pub) {
    const { listing: l, owner } = pub;
    return { l, owner, live: owner.active, data: publicData(l.data) };
  }
  // Paused listings are not public — but the owner can still preview them.
  const me = await currentUser();
  const own = me && (await getOwnListingBySlug(slug));
  if (!me || !own) return null;
  return { l: own, owner: { name: me.name, phone: me.phone, company: me.company, role: me.role, active: subState(me).status !== "expired" }, live: false, data: publicData(own.data) };
}

async function origin() {
  const h = await headers();
  if (process.env.APP_BASE_URL) return process.env.APP_BASE_URL.replace(/\/$/, "");
  return `${h.get("x-forwarded-proto") || "http"}://${h.get("host")}`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await load((await params).slug);
  if (!r || !r.live) return { title: "Listing unavailable", robots: { index: false } };
  const o = await origin();
  const price = headlinePrice(r.l.category, r.data);
  const cover = r.data.photos?.[0];
  const desc = `${price.amount} ${price.suffix} · ${placeLine(r.data)} · ${(r.data.photos || []).length} photos${(r.data.videos || []).length ? `, ${(r.data.videos || []).length} videos` : ""}`;
  return {
    title: r.l.title,
    description: desc,
    metadataBase: new URL(o),
    openGraph: { title: `${r.l.title} — ${price.amount}`, description: desc, type: "website", url: `/p/${r.l.slug}`, images: cover ? [{ url: cover.url, alt: r.l.title }] : [] },
    twitter: { card: "summary_large_image", title: r.l.title, description: desc, images: cover ? [cover.url] : [] },
  };
}

const AMENITY_ICON = <CheckCircle2 size={18} className="shrink-0 text-accent" aria-hidden />;

function fileSize(n: number) { return n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`; }

function Block({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 border-t border-border py-8">
      <span className="mb-5 block"><Heading level={2}>{title}</Heading></span>
      {children}
    </section>
  );
}

export default async function ListingPage({ params }: Props) {
  const r = await load((await params).slug);
  if (!r) notFound();
  const { l, owner, live, data } = r;
  const viewer = await currentUser();
  const isOwner = viewer?.id === l.user_id;

  if (!live && !isOwner) {
    return (
      <main className="grid min-h-dvh place-items-center px-4">
        <section className="flex max-w-md flex-col items-center gap-4 text-center">
          <Logo />
          <Heading level={1}>This listing is not available right now</Heading>
          <Text color="secondary">It may have been sold, rented out or paused by the agent. Please contact them for similar options.</Text>
          <Button label="Create your own listing page" variant="primary" href="/" />
        </section>
      </main>
    );
  }
  if (!isOwner) await bumpViews(l.slug, ((await headers()).get("x-forwarded-for") || "local") + (await headers()).get("user-agent"));
  const pageUrl = `${await origin()}/p/${l.slug}`;

  const cat = categoryById(l.category)!;
  const price = headlinePrice(l.category, data);
  const facts = keyFacts(l.category, data);
  const fields = activeFields(l.category, data);
  const detailSections: Section[] = ["basics", "location", "details", "pricing"];
  const skipKeys = new Set(["city", "locality", "price", "rent", "priceFrom", "priceTo"]);
  const photos = data.photos || [], videos = data.videos || [], plans = data.floorplans || [], docs = data.documents || [];
  const amenities = (data.amenities as string[] | undefined) || [];
  const sqft = areaInSqft(data.builtUpArea || data.plotArea);
  const perSqft = cat.deal === "sale" && data.price && sqft ? Math.round(Number(data.price) / sqft) : null;
  const mapQuery = [data.society || data.address, data.landmark, data.locality, data.city].filter(Boolean).join(", ");
  const contact = {
    name: String(data.contactName || owner?.name || "Agent"),
    phone: String(data.contactPhone || owner?.phone || ""),
    email: data.contactEmail ? String(data.contactEmail) : undefined,
    company: data.contactCompany ? String(data.contactCompany) : owner?.company || undefined,
    rera: data.contactRera ? String(data.contactRera) : undefined,
  };
  const dealLabel = cat.deal === "sale" ? "For Sale" : cat.deal === "rent" ? (cat.kind === "commercial" ? "For Lease" : "For Rent") : cat.deal === "pg" ? "PG / Co-living" : "New Project";


  const tabs = [
    ["overview", "Overview"], ["description", "Description"], amenities.length ? ["amenities", "Amenities"] : null,
    videos.length ? ["videos", "Videos"] : null, plans.length ? ["plans", "Floor plans"] : null, docs.length ? ["documents", "Documents"] : null,
    mapQuery ? ["location", "Location"] : null,
  ].filter(Boolean) as [string, string][];

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-border bg-body/90 backdrop-blur-md">
        <span className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5">
          <Link href="/" aria-label="PropLink"><Logo /></Link>
          <span className="flex items-center gap-2">
            {isOwner && <Button label="Edit listing" size="sm" variant="ghost" href={`/dashboard/listings/${l.id}`} />}
            <ShareButton title={l.title} />
          </span>
        </span>
      </header>

      {isOwner && !live && (
        <span className="mx-auto block max-w-6xl px-4 pt-4">
          <span className="block rounded-md bg-warning-muted px-4 py-3 text-on-warning-muted">
            <Text size="sm" weight="medium">Only you can see this page right now — it is {l.status === "paused" ? "paused" : "hidden because your subscription has ended"}.</Text>
          </span>
        </span>
      )}

      <main className="mx-auto max-w-6xl px-4 pb-32 pt-4 lg:pb-16">
        <Gallery photos={photos} title={l.title} />

        <span className="mt-6 grid gap-10 lg:grid-cols-[1fr_360px]">
          <article className="min-w-0">
            <span className="flex flex-col gap-3">
              <span className="flex flex-wrap gap-2">
                <Badge variant="info" label={dealLabel} />
                {data.propertyType ? <Badge label={String(data.propertyType)} /> : null}
                {data.status ? <Badge variant="success" label={String(data.status)} /> : null}
                {data.reraId ? <Badge variant="purple" icon={<ShieldCheck size={12} />} label="RERA registered" /> : null}
              </span>
              <Heading level={1} type="display-3" textWrap="balance">{l.title}</Heading>
              {placeLine(data) && (
                <span className="flex items-center gap-1.5 text-secondary"><MapPin size={16} aria-hidden /><Text color="secondary">{[placeLine(data), data.landmark ? `near ${String(data.landmark).replace(/^(near|close to)\s+/i, "")}` : ""].filter(Boolean).join(" · ")}</Text></span>
              )}
              <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-3xl font-semibold tracking-tight text-primary sm:text-4xl">{price.amount}</span>
                {price.suffix && <Text color="secondary">{price.suffix}</Text>}
                {perSqft && <Text color="secondary" size="sm">· {formatINR(perSqft)}/sqft</Text>}
              </span>
              <span className="flex items-center gap-4 text-secondary">
                <span className="flex items-center gap-1"><Eye size={14} aria-hidden /><Text type="supporting" color="secondary">{l.views + (isOwner ? 0 : 1)} views</Text></span>
                <Text type="supporting" color="secondary">Updated {new Date(l.updated_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</Text>
              </span>
            </span>

            {facts.length > 0 && (
              <dl className="mt-6 grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-card sm:grid-cols-4">
                {facts.map((f, i) => (
                  <span key={f.label} className={`flex flex-col gap-1 p-4 ${i % 2 ? "border-l border-border" : ""} ${i >= 2 ? "border-t border-border sm:border-t-0" : ""} ${i === 2 ? "sm:border-l" : ""}`}>
                    <dt><Text type="supporting" color="secondary">{f.label}</Text></dt>
                    <dd><Text weight="semibold">{f.value}</Text></dd>
                  </span>
                ))}
              </dl>
            )}

            <nav aria-label="Sections" className="pl-scroll-x sticky top-[53px] z-20 -mx-4 mt-6 flex gap-1 overflow-x-auto border-b border-border bg-body/95 px-4 backdrop-blur">
              {tabs.map(([id, label]) => (
                <a key={id} href={`#${id}`} className="whitespace-nowrap border-b-2 border-transparent px-3 py-3 text-sm font-medium text-secondary hover:border-accent hover:text-primary">{label}</a>
              ))}
            </nav>

            <Block id="overview" title="Property details">
              {detailSections.map((s) => {
                const rows = fields.filter((f) => f.section === s && !skipKeys.has(f.key) && f.type !== "longtext").map((f) => ({ f, v: displayValue(f, data[f.key]) })).filter((x) => x.v);
                if (!rows.length) return null;
                return (
                  <span key={s} className="mb-6 block last:mb-0">
                    <Text type="label" color="secondary"><span className="mb-2 block text-xs uppercase tracking-wide">{SECTION_LABELS[s]}</span></Text>
                    <dl className="grid gap-x-8 sm:grid-cols-2">
                      {rows.map(({ f, v }) => (
                        <span key={f.key} className="flex justify-between gap-4 border-b border-border py-2.5">
                          <dt><Text color="secondary" size="sm">{f.label}</Text></dt>
                          <dd className="text-right"><Text weight="medium" size="sm">{v}</Text></dd>
                        </span>
                      ))}
                    </dl>
                  </span>
                );
              })}
              {(data.rules as string) && (
                <span className="mt-4 block rounded-lg bg-surface p-4"><Text weight="semibold">House rules</Text><span className="mt-1 block"><Text color="secondary">{String(data.rules)}</Text></span></span>
              )}
            </Block>

            <Block id="description" title="About this property">
              <span className="pl-prose block"><Markdown>{String(data.description || "")}</Markdown></span>
              {data.publicNotes ? (
                <span className="mt-5 flex gap-3 rounded-lg border border-border bg-surface p-4">
                  <StickyNote size={20} className="shrink-0 text-accent" aria-hidden />
                  <span className="flex flex-col gap-1"><Text weight="semibold">Things to know</Text><Text color="secondary">{String(data.publicNotes)}</Text></span>
                </span>
              ) : null}
              {data.paymentPlan ? (
                <span className="mt-4 flex gap-3 rounded-lg bg-accent-muted p-4">
                  <Sparkles size={20} className="shrink-0 text-accent" aria-hidden />
                  <span className="flex flex-col gap-1"><Text weight="semibold">Payment plan & offers</Text><Text>{String(data.paymentPlan)}</Text></span>
                </span>
              ) : null}
            </Block>

            {amenities.length > 0 && (
              <Block id="amenities" title="Amenities">
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {amenities.map((a) => <li key={a} className="flex items-center gap-2.5 rounded-lg border border-border bg-card px-3 py-2.5">{AMENITY_ICON}<Text size="sm">{a}</Text></li>)}
                </ul>
                {Array.isArray(data.furnishingItems) && (data.furnishingItems as string[]).length > 0 && (
                  <span className="mt-6 block">
                    <Text weight="semibold">Furnishing includes</Text>
                    <span className="mt-2 flex flex-wrap gap-2">{(data.furnishingItems as string[]).map((x) => <Badge key={x} label={x} />)}</span>
                  </span>
                )}
              </Block>
            )}

            {videos.length > 0 && (
              <Block id="videos" title="Video walkthrough">
                <span className="grid gap-4">
                  {videos.map((v) => (
                    <video key={v.id} src={v.url} controls preload="metadata" playsInline className="aspect-video w-full rounded-xl bg-black" aria-label={v.label || v.name} />
                  ))}
                </span>
              </Block>
            )}

            {plans.length > 0 && <Block id="plans" title="Floor plans"><PlanGallery plans={plans} title={l.title} /></Block>}

            {docs.length > 0 && (
              <Block id="documents" title="Documents">
                <ul className="flex flex-col gap-2">
                  {docs.map((d: MediaRef) => (
                    <li key={d.id} className="flex items-center gap-3 rounded-lg border border-border bg-card p-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-accent-muted text-accent"><FileText size={20} aria-hidden /></span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <Text weight="medium" maxLines={1}>{d.label || d.name}</Text>
                        <Text type="supporting" color="secondary" maxLines={1}>{d.label ? `${d.name} · ` : ""}{fileSize(d.size)}</Text>
                      </span>
                      <Button label="View" size="sm" variant="ghost" href={d.url} target="_blank" />
                      <Button label="Download" size="sm" isIconOnly icon={<Download size={16} />} href={`${d.url}?download=1`} />
                    </li>
                  ))}
                </ul>
              </Block>
            )}

            {mapQuery && (
              <Block id="location" title="Location">
                <span className="mb-3 flex items-center gap-2"><MapPin size={16} className="text-accent" aria-hidden /><Text>{mapQuery}</Text></span>
                <iframe title="Map" src={`https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&z=15&output=embed`} loading="lazy" referrerPolicy="no-referrer-when-downgrade"
                  className="h-80 w-full rounded-xl border border-border" />
                <span className="mt-3 block"><Button label="Open in Google Maps" size="sm" variant="ghost" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`} target="_blank" rel="noopener noreferrer" /></span>
              </Block>
            )}

            {cat.deal === "sale" && typeof data.price === "number" && (
              <Block id="emi" title="EMI calculator"><EmiCalculator price={data.price} /></Block>
            )}
          </article>

          <aside className="hidden lg:block">
            <span className="sticky top-20 flex flex-col gap-4">
              <ContactCard contact={contact} slug={l.slug} title={l.title} url={pageUrl} />
              <span className="flex items-center gap-2 px-1 text-secondary"><BadgeCheck size={16} aria-hidden /><Text type="supporting" color="secondary">Shared securely via PropLink</Text></span>
            </span>
          </aside>
        </span>
      </main>

      <footer className="border-t border-border pb-24 lg:pb-0">
        <span className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 sm:flex-row">
          <Text type="supporting" color="secondary">Listed by {contact.name}{contact.company ? ` · ${contact.company}` : ""}. Details provided by the lister.</Text>
          <Link href="/" className="text-sm font-medium text-accent">Make your own listing page with PropLink →</Link>
        </span>
      </footer>
      {contact.phone && <MobileContactBar contact={contact} slug={l.slug} title={l.title} url={pageUrl} />}
    </>
  );
}

export type { ListingData };
