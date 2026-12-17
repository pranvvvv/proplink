import { Suspense } from "react";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { Button } from "@astryxdesign/core/Button";
import { Collapsible, CollapsibleGroup } from "@astryxdesign/core/Collapsible";
import { Camera, FileCheck2, Link2, MessageSquareText, Smartphone, Users, Check, BarChart3, Lock } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { ChatAgent } from "@/components/agent/ChatAgent";
import { viewer, prettyPhone } from "@/lib/session-view";
import { PLAN } from "@/lib/plan";

export const dynamic = "force-dynamic";

const STEPS = [
  { icon: MessageSquareText, title: "Chat, don't fill forms", body: "Describe the property in plain words. The assistant understands “3 BHK, 1.2 cr, Whitefield” and only asks what's missing." },
  { icon: Camera, title: "Drop every file once", body: "Photos, walkthrough videos, floor plans, brochures, sale deeds and approvals — all in one place, auto-optimised." },
  { icon: Link2, title: "Share one link", body: "Get a polished page with gallery, details, map, documents and a WhatsApp button. Send it to every buyer in a second." },
];

const FEATURES = [
  { icon: FileCheck2, title: "9 listing types", body: "Flats, villas, plots, offices, shops, PGs and new projects — each with its own questions." },
  { icon: Users, title: "Leads in one place", body: "Buyers enquire right from the page. See every lead with their number in your dashboard." },
  { icon: BarChart3, title: "View counts", body: "Know how many times each link was opened." },
  { icon: Lock, title: "Private notes", body: "Keep owner numbers, keys and commission notes next to the listing — never shown publicly." },
  { icon: Smartphone, title: "Works as an app", body: "Install PropLink on your phone's home screen. Upload straight from your gallery." },
  { icon: MessageSquareText, title: "No AI bills", body: "The assistant runs on your device. No API keys, no per-message costs." },
];

const FAQ = [
  ["Do my clients need to install anything?", "No. They open the link in any browser — WhatsApp, SMS, email, anywhere."],
  ["What happens after the 3-day trial?", `Subscribe for ₹${PLAN.priceRupees}/month by UPI (GPay, PhonePe, Paytm, any bank app). If you don't, your links pause until you do — nothing is deleted.`],
  ["Can I edit a listing after sharing it?", "Yes. Change the price, add photos or mark it sold — the same link updates instantly."],
  ["Is there a limit on listings or photos?", "No listing limit on the Pro plan. Photos up to 15 MB each, videos up to 300 MB, documents up to 30 MB."],
];

export default async function Home() {
  const { user, header } = await viewer();
  const chatUser = user ? { name: user.name, phone: prettyPhone(user.phone), email: user.email, company: user.company, expired: header?.sub.status === "expired" } : null;
  return (
    <>
      <SiteHeader user={header} active="home" />
      <main>
        <Suspense>
          <ChatAgent user={chatUser} />
        </Suspense>

        <span data-marketing className="block">
          <section className="border-t border-border bg-surface">
            <span className="mx-auto grid max-w-6xl gap-6 px-4 py-16 md:grid-cols-3">
              {STEPS.map((s, i) => (
                <span key={s.title} className="flex flex-col gap-3">
                  <span className="flex items-center gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-full bg-accent-muted text-accent"><s.icon size={20} aria-hidden /></span>
                    <Text type="label" color="secondary">Step {i + 1}</Text>
                  </span>
                  <Heading level={3}>{s.title}</Heading>
                  <Text color="secondary">{s.body}</Text>
                </span>
              ))}
            </span>
          </section>

          <section className="mx-auto max-w-6xl px-4 py-16">
            <span className="mb-10 flex max-w-2xl flex-col gap-3">
              <Heading level={2} type="display-3">Everything a buyer asks for, on one page</Heading>
              <Text color="secondary" type="large">No more “send the floor plan again?” or “which photo was the kitchen?”.</Text>
            </span>
            <ul className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f) => (
                <li key={f.title} className="flex gap-4">
                  <f.icon size={22} className="mt-0.5 shrink-0 text-accent" aria-hidden />
                  <span className="flex flex-col gap-1">
                    <Text weight="semibold">{f.title}</Text>
                    <Text color="secondary">{f.body}</Text>
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section id="pricing" className="border-y border-border bg-surface">
            <span className="mx-auto flex max-w-6xl flex-col items-center gap-8 px-4 py-16">
              <span className="flex flex-col items-center gap-2 text-center">
                <Heading level={2} type="display-3">Simple pricing</Heading>
                <Text color="secondary" type="large">One plan. Every feature. Start free.</Text>
              </span>
              <article className="w-full max-w-md rounded-xl border border-border bg-card p-8 shadow-md">
                <span className="flex flex-col gap-6">
                  <span className="flex flex-col gap-1">
                    <Text weight="semibold" color="accent">{PLAN.name}</Text>
                    <span className="flex items-baseline gap-2">
                      <span className="text-5xl font-semibold tracking-tight text-primary">₹{PLAN.priceRupees}</span>
                      <Text color="secondary">/ month</Text>
                    </span>
                    <Text color="secondary">after a {PLAN.trialDays}-day free trial · pay by UPI</Text>
                  </span>
                  <ul className="flex flex-col gap-3">
                    {["Unlimited listings & share links", "Photos, videos, floor plans & documents", "Lead capture with WhatsApp & call buttons", "View counts and private notes", "Install as an app on Android & iPhone"].map((x) => (
                      <li key={x} className="flex items-center gap-3"><Check size={18} className="text-accent" aria-hidden /><Text>{x}</Text></li>
                    ))}
                  </ul>
                  <Button label={user ? "Manage subscription" : "Start your free trial"} variant="primary" size="lg" width="100%" href={user ? "/billing" : "/signup"} />
                </span>
              </article>
            </span>
          </section>

          <section className="mx-auto max-w-3xl px-4 py-16">
            <Heading level={2} type="display-3">Questions</Heading>
            <span className="mt-6 block">
              <CollapsibleGroup>
                {FAQ.map(([q, a]) => (
                  <span key={q} className="block border-b border-border py-2"><Collapsible value={q} defaultIsOpen={false} trigger={<span className="block py-2"><Text weight="semibold">{q}</Text></span>}><span className="block pb-3"><Text color="secondary">{a}</Text></span></Collapsible></span>
                ))}
              </CollapsibleGroup>
            </span>
          </section>

          <footer className="border-t border-border">
            <span className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-8 sm:flex-row">
              <Text type="supporting" color="secondary">© {new Date().getFullYear()} PropLink · Made in India for real estate professionals</Text>
              <Text type="supporting" color="secondary">Payments by UPI · No commission</Text>
            </span>
          </footer>
        </span>
      </main>
    </>
  );
}
