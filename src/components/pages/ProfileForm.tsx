"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";

export function ProfileForm({ initial }: { initial: { name: string; phone: string; company: string; email: string } }) {
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const router = useRouter();
  async function save() {
    setBusy(true);
    const r = await fetch("/api/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(v) });
    setBusy(false);
    if (!r.ok) toast({ body: (await r.json()).error, type: "error" }); else { toast({ body: "Profile saved" }); router.refresh(); }
  }
  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <TextInput label="Email" value={v.email} isReadOnly width="100%" />
      <TextInput label="Full name" value={v.name} onChange={(name) => setV({ ...v, name })} width="100%" />
      <TextInput label="Mobile number" type="tel" value={v.phone} onChange={(phone) => setV({ ...v, phone })} width="100%" description="Used as the default contact on new listings." />
      <TextInput label="Agency / company" isOptional value={v.company} onChange={(company) => setV({ ...v, company })} width="100%" />
      <Button type="submit" label="Save profile" variant="primary" isLoading={busy} />
    </form>
  );
}
