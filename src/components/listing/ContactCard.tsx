"use client";

import { useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { TextArea } from "@astryxdesign/core/TextArea";
import { Text } from "@astryxdesign/core/Text";
import { Avatar } from "@astryxdesign/core/Avatar";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { CheckCircle2, MessageCircle, Phone, Send } from "lucide-react";

export type Contact = { name: string; phone: string; email?: string; company?: string; rera?: string };

const digits = (p: string) => p.replace(/\D/g, "").slice(-10);

function waLink(c: Contact, title: string, url: string) {
  const text = `Hi ${c.name.split(" ")[0]}, I'm interested in "${title}". ${url}`;
  return `https://wa.me/91${digits(c.phone)}?text=${encodeURIComponent(text)}`;
}

function EnquiryForm({ slug, onDone }: { slug: string; onDone?: () => void }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("I'd like to schedule a site visit.");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const phoneOk = /^\d{10}$/.test(digits(phone));
  async function submit() {
    setTouched(true);
    if (name.trim().length < 2 || !phoneOk) return;
    setBusy(true); setErr(null);
    try {
      const r = await fetch("/api/leads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, name, phone, message }) });
      if (!r.ok) throw new Error((await r.json()).error || "Couldn't send");
      setDone(true); onDone?.();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  if (done) return (
    <span className="flex items-center gap-2 rounded-md bg-success-muted p-3 text-on-success-muted">
      <CheckCircle2 size={18} aria-hidden /><Text size="sm" weight="medium">Thanks! They&apos;ll call you back shortly.</Text>
    </span>
  );
  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); submit(); }} noValidate>
      <TextInput label="Your name" value={name} onChange={setName} autoComplete="name" size="sm"
        status={touched && name.trim().length < 2 ? { type: "error", message: "Please enter your name" } : undefined} />
      <TextInput label="Mobile number" type="tel" inputMode="tel" value={phone} onChange={setPhone} autoComplete="tel" size="sm"
        status={touched && !phoneOk ? { type: "error", message: "Enter a 10-digit number" } : undefined} />
      <TextArea label="Message" value={message} onChange={setMessage} rows={2} />
      {err && <Text size="sm" color="accent">{err}</Text>}
      <Button type="submit" label="Request a call back" icon={<Send size={16} />} isLoading={busy} width="100%" />
    </form>
  );
}

export function ContactCard({ contact, slug, title, url }: { contact: Contact; slug: string; title: string; url: string }) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-md">
      <span className="flex items-center gap-3">
        <Avatar name={contact.name} size="lg" tooltip={false} />
        <span className="flex min-w-0 flex-col">
          <Text weight="semibold" maxLines={1}>{contact.name}</Text>
          {contact.company && <Text size="sm" color="secondary" maxLines={1}>{contact.company}</Text>}
          {contact.rera && <Text type="supporting" color="secondary">RERA: {contact.rera}</Text>}
        </span>
      </span>
      <span className="grid grid-cols-2 gap-2">
        <Button label="Call" icon={<Phone size={16} />} href={`tel:+91${digits(contact.phone)}`} width="100%" />
        <Button label="WhatsApp" variant="primary" icon={<MessageCircle size={16} />} href={waLink(contact, title, url)} target="_blank" rel="noopener noreferrer" width="100%" />
      </span>
      <span className="border-t border-border pt-4"><EnquiryForm slug={slug} /></span>
    </section>
  );
}

export function MobileContactBar({ contact, slug, title, url }: { contact: Contact; slug: string; title: string; url: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <nav aria-label="Contact" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 gap-2 border-t border-border bg-card/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
        <Button label="Call" icon={<Phone size={16} />} href={`tel:+91${digits(contact.phone)}`} width="100%" />
        <Button label="WhatsApp" variant="primary" icon={<MessageCircle size={16} />} href={waLink(contact, title, url)} target="_blank" rel="noopener noreferrer" width="100%" />
        <Button label="Enquire" icon={<Send size={16} />} onClick={() => setOpen(true)} width="100%" />
      </nav>
      <Dialog isOpen={open} onOpenChange={setOpen} purpose="form" width={420}>
        <DialogHeader title={`Contact ${contact.name.split(" ")[0]}`} subtitle={title} onOpenChange={setOpen} />
        <span className="block p-4 pt-0"><EnquiryForm slug={slug} /></span>
      </Dialog>
    </>
  );
}
