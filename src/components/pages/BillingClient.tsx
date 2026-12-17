"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { Heading } from "@astryxdesign/core/Heading";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Banner } from "@astryxdesign/core/Banner";
import { QrCode, Smartphone } from "lucide-react";

type Checkout =
  | { mode: "upi-qr"; orderId: string; qrImage: string; upiUri: string; links: { generic: string; phonepe: string; gpay: string; paytm: string }; configured: boolean }
  | { mode: "phonepe" | "paytm"; orderId: string; paymentUrl: string };

export function BillingClient({ price, hasPending }: { price: number; hasPending: boolean }) {
  const router = useRouter();
  const [co, setCo] = useState<Checkout | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [utr, setUtr] = useState("");
  const [submitted, setSubmitted] = useState(false);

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
  return (
    <span className="flex flex-col gap-5">
      {!co.configured && <Banner status="warning" title="Demo UPI ID" description="The site owner hasn't set UPI_VPA yet, so this QR points to a placeholder. Don't pay it." />}
      <span className="flex flex-col items-center gap-3 text-center">
        <Heading level={3}>Scan to pay ₹{price}</Heading>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={co.qrImage} alt="UPI QR code" className="h-56 w-56 rounded-lg border border-border bg-white p-2" />
        <Text type="supporting" color="secondary">Order {co.orderId} · amount is fixed</Text>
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
      <span className="flex flex-col gap-3 border-t border-border pt-5">
        <Text weight="semibold">After paying, enter the 12-digit UTR / UPI reference number</Text>
        <Text size="sm" color="secondary">You&apos;ll find it on the payment success screen in your UPI app (also called “UPI Ref No.” or “Transaction ID”).</Text>
        <TextInput label="UTR number" isLabelHidden inputMode="numeric" placeholder="e.g. 412345678901" value={utr} onChange={(v) => setUtr(v.replace(/\D/g, "").slice(0, 12))}
          status={err ? { type: "error", message: err } : undefined} width="100%" />
        <Button label="I've paid — activate my plan" variant="primary" width="100%" isDisabled={utr.length !== 12} isLoading={busy} onClick={sendUtr} />
      </span>
    </span>
  );
}
