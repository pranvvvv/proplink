"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { Heading } from "@astryxdesign/core/Heading";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Banner } from "@astryxdesign/core/Banner";
import { CheckCircle2, Loader2, QrCode, Smartphone } from "lucide-react";

type Checkout =
  | { mode: "upi-qr"; orderId: string; amountPaise: number; qrImage: string; upiUri: string; links: { generic: string; phonepe: string; gpay: string; paytm: string }; configured: boolean }
  | { mode: "phonepe" | "paytm"; orderId: string; paymentUrl: string };

const POLL_MS = 4000;
const FALLBACK_AFTER_MS = 4 * 60_000; // only then offer manual UTR entry
const STOP_AFTER_MS = 20 * 60_000;

export function BillingClient({ price, hasPending }: { price: number; hasPending: boolean }) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [co, setCo] = useState<Checkout | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [paid, setPaid] = useState(false);
  const [showManual, setShowManual] = useState(false);
  const [utr, setUtr] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const orderId = co?.orderId;

  // Watch the order: the server flips it to "success" the moment the bank credit is detected.
  const upi = co?.mode === "upi-qr";
  const started = useRef(0);
  useEffect(() => {
    if (!upi || !orderId || paid) return;
    started.current = Date.now();
    let stop = false;
    const tick = async () => {
      if (stop || document.hidden) return; // pause while the tab is in the background (saves free-tier requests)
      const waited = Date.now() - started.current;
      if (waited > FALLBACK_AFTER_MS) setShowManual(true);
      if (waited > STOP_AFTER_MS) return;
      try {
        const j = await (await fetch(`/api/billing/status?order=${encodeURIComponent(orderId)}`, { cache: "no-store" })).json();
        if (j.status === "success") { setPaid(true); setTimeout(() => router.push("/billing?status=success"), 1800); router.refresh(); }
      } catch { /* keep polling */ }
    };
    const t = setInterval(tick, POLL_MS);
    return () => { stop = true; clearInterval(t); };
  }, [upi, orderId, paid, router]);

  async function start() {
    setBusy(true); setErr(null);
    try {
      const r = await fetch("/api/billing/checkout", { method: "POST" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      if (j.mode !== "upi-qr") { window.location.href = j.paymentUrl; return; }
      setCo(j);
    } catch (e) { setErr((e as Error).message || "Could not start payment"); } finally { setBusy(false); }
  }

  async function sendUtr() {
    setBusy(true); setErr(null);
    try {
      const r = await fetch("/api/billing/utr", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId: co?.orderId, utr }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setSubmitted(true);
      router.refresh();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  if (paid) {
    return (
      <motion.span initial={reduce ? false : { opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center gap-3 py-6 text-center" role="status">
        <CheckCircle2 size={48} className="text-accent" aria-hidden />
        <Heading level={3}>Payment received!</Heading>
        <Text color="secondary">Your PropLink Pro plan is now active.</Text>
      </motion.span>
    );
  }

  if (submitted || (hasPending && !co)) {
    return <Banner status="success" title="Payment submitted — we're verifying it" description="We match your UPI reference with our bank records, usually within a few hours. Your listings stay live meanwhile." />;
  }

  if (!co) {
    return (
      <span className="flex flex-col gap-3">
        {err && <Banner status="error" title={err} />}
        <Button label={`Pay ₹${price} with UPI`} variant="primary" size="lg" width="100%" icon={<QrCode size={18} />} isLoading={busy} onClick={start} />
        <Text type="supporting" color="secondary" justify="center" display="block">GPay · PhonePe · Paytm · BHIM · any bank app. 0% fees.</Text>
      </span>
    );
  }

  if (co.mode !== "upi-qr") return null;
  const amount = (co.amountPaise / 100).toFixed(2);
  return (
    <span className="flex flex-col gap-5">
      {!co.configured && <Banner status="warning" title="Demo UPI ID" description="The site owner hasn't set UPI_VPA yet, so this QR points to a placeholder. Don't pay it." />}
      <span className="flex flex-col items-center gap-3 text-center">
        <Heading level={3}>Scan to pay ₹{amount}</Heading>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={co.qrImage} alt="UPI QR code" className="h-56 w-56 rounded-lg border border-border bg-white p-2" />
        <Text type="supporting" color="secondary">Pay exactly ₹{amount} — the paise let us recognise your payment.</Text>
      </span>
      <span className="flex flex-col gap-2 md:hidden">
        <Text size="sm" weight="medium"><Smartphone size={14} className="mr-1 inline" aria-hidden />On this phone? Open your UPI app:</Text>
        <span className="grid grid-cols-2 gap-2">
          <Button label="Google Pay" href={co.links.gpay} width="100%" />
          <Button label="PhonePe" href={co.links.phonepe} width="100%" />
          <Button label="Paytm" href={co.links.paytm} width="100%" />
          <Button label="Other UPI app" href={co.links.generic} width="100%" />
        </span>
      </span>
      <span className="flex items-center justify-center gap-2 rounded-lg bg-muted px-3 py-3" role="status" aria-live="polite">
        <Loader2 size={16} className={reduce ? "" : "animate-spin"} aria-hidden />
        <Text size="sm" color="secondary">Waiting for your payment — your plan activates automatically.</Text>
      </span>
      <AnimatePresence>
        {showManual && (
          <motion.span initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex flex-col gap-3 border-t border-border pt-5">
            <Text size="sm" color="secondary">Paid but nothing happened? Enter the 12-digit UPI reference (UTR) from your app and we&apos;ll verify it by hand.</Text>
            <TextInput label="UTR number" isLabelHidden inputMode="numeric" placeholder="e.g. 412345678901" value={utr} onChange={(v) => setUtr(v.replace(/\D/g, "").slice(0, 12))}
              status={err ? { type: "error", message: err } : undefined} width="100%" />
            <Button label="Send for manual check" variant="secondary" width="100%" isDisabled={utr.length !== 12} isLoading={busy} onClick={sendUtr} />
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
