"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { AuthForm } from "../AuthForm";
import { Logo } from "../Logo";
import Link from "next/link";

export function AuthPage({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const params = useSearchParams();
  return (
    <main className="pl-gradient-hero grid min-h-dvh place-items-center px-4 py-10">
      <section className="flex w-full max-w-md flex-col gap-6">
        <Link href="/" className="self-center"><Logo /></Link>
        <span className="flex flex-col gap-1 text-center">
          <Heading level={1} justify="center">{mode === "signup" ? "Start your free trial" : "Welcome back"}</Heading>
          <Text color="secondary" justify="center">{mode === "signup" ? "3 days free, then ₹349/month. No card needed." : "Log in to manage your listings."}</Text>
        </span>
        <span className="block rounded-xl border border-border bg-card p-6 shadow-md">
          <AuthForm initialMode={mode} onDone={() => { router.push(params.get("next") || "/dashboard"); router.refresh(); }} />
        </span>
      </section>
    </main>
  );
}
