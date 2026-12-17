"use client";

import { useState } from "react";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Selector } from "@astryxdesign/core/Selector";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { Banner } from "@astryxdesign/core/Banner";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";

export type AuthedUser = { id: string; name: string; email: string; phone: string | null; company: string | null };

export function AuthForm({ initialMode = "signup", onDone, compact }: { initialMode?: "signup" | "login"; onDone: (u: AuthedUser) => void; compact?: boolean }) {
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<string>("Real estate agent / broker");
  const [company, setCompany] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);

  const emailBad = touched && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const phoneBad = touched && mode === "signup" && !/^\d{10}$/.test(phone.replace(/\D/g, "").slice(-10));
  const passBad = touched && password.length < 6;
  const nameBad = touched && mode === "signup" && name.trim().length < 2;

  async function submit() {
    setTouched(true);
    setError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 6) return;
    if (mode === "signup" && (name.trim().length < 2 || phone.replace(/\D/g, "").length < 10)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mode === "signup" ? { name, email, phone, password, role, company } : { email, password }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Something went wrong");
      onDone(j.user);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <VStack gap={4}>
      <SegmentedControl label="Sign up or log in" value={mode} onChange={(v) => { setMode(v as "signup" | "login"); setError(null); setTouched(false); }} layout="fill">
        <SegmentedControlItem value="signup" label="Create account" />
        <SegmentedControlItem value="login" label="Log in" />
      </SegmentedControl>
      {error && <Banner status="error" title={error} />}
      <form onSubmit={(e) => { e.preventDefault(); submit(); }} noValidate>
        <VStack gap={3}>
          {mode === "signup" && (
            <TextInput label="Full name" value={name} onChange={setName} autoComplete="name" hasAutoFocus={!compact}
              status={nameBad ? { type: "error", message: "Please enter your name" } : undefined} />
          )}
          <TextInput label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" inputMode="email"
            status={emailBad ? { type: "error", message: "Enter a valid email" } : undefined} />
          {mode === "signup" && (
            <TextInput label="Mobile number" type="tel" value={phone} onChange={setPhone} autoComplete="tel" inputMode="tel" placeholder="98765 43210"
              description="Buyers will reach you on this number (you can change it per listing)."
              status={phoneBad ? { type: "error", message: "Enter a 10-digit mobile number" } : undefined} />
          )}
          <TextInput label="Password" type="password" value={password} onChange={setPassword} autoComplete={mode === "signup" ? "new-password" : "current-password"}
            status={passBad ? { type: "error", message: "At least 6 characters" } : undefined} />
          {mode === "signup" && !compact && (
            <HStack gap={3} wrap="wrap">
              <span className="flex-1 min-w-[12rem]">
                <Selector label="I am a" value={role} onChange={(v) => setRole(String(v))} width="100%"
                  options={["Real estate agent / broker", "Builder / developer", "Channel partner", "Property owner", "PG / co-living operator"]} />
              </span>
              <span className="flex-1 min-w-[12rem]">
                <TextInput label="Agency / company" isOptional value={company} onChange={setCompany} width="100%" />
              </span>
            </HStack>
          )}
          <Button type="submit" variant="primary" size="lg" width="100%" isLoading={busy}
            label={mode === "signup" ? "Start my 3-day free trial" : "Log in"} />
          {mode === "signup" && (
            <Text type="supporting" color="secondary" justify="center" display="block">
              No card needed. ₹349/month after the trial, paid by UPI. Cancel anytime.
            </Text>
          )}
        </VStack>
      </form>
    </VStack>
  );
}
