import { Suspense } from "react";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { AuthPage } from "@/components/pages/AuthPage";

export const dynamic = "force-dynamic";
export const metadata = { title: "Log in" };

export default async function Page() {
  if (await currentUser()) redirect("/dashboard");
  return <Suspense><AuthPage mode="login" /></Suspense>;
}
