"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { TopNav, TopNavItem } from "@astryxdesign/core/TopNav";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Badge } from "@astryxdesign/core/Badge";
import { DropdownMenu, DropdownMenuItem, DropdownMenuDivider } from "@astryxdesign/core/DropdownMenu";
import { Avatar } from "@astryxdesign/core/Avatar";
import { Logo } from "./Logo";
import { InstallButton } from "./InstallButton";
import type { SubState } from "@/lib/plan";

export type HeaderUser = { name: string; email: string; sub: SubState; isAdmin?: boolean } | null;

export function SiteHeader({ user, active }: { user: HeaderUser; active?: "home" | "dashboard" | "billing" | "pricing" | "admin" }) {
  const router = useRouter();
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    localStorage.removeItem("pl_draft_v1");
    router.push("/");
    router.refresh();
  }
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-body/85 backdrop-blur-md">
      <TopNav
        label="Main"
        heading={<Link href="/" aria-label="PropLink home"><Logo /></Link>}
        startContent={
          <span className="hidden md:contents">
            <TopNavItem label="New listing" href="/" isSelected={active === "home"} />
            {user && <TopNavItem label="My listings" href="/dashboard" isSelected={active === "dashboard"} />}
            {!user && <TopNavItem label="Pricing" href="/#pricing" isSelected={active === "pricing"} />}
            {user?.isAdmin && <TopNavItem label="Admin" href="/admin" isSelected={active === "admin"} />}
          </span>
        }
        endContent={
          <HStack gap={2} vAlign="center">
            <InstallButton />
            {user ? (
              <>
                <span className="hidden sm:inline-flex">
                  {user.sub.status === "trial" && <Badge variant="info" label={`Trial · ${user.sub.daysLeft}d left`} />}
                  {user.sub.status === "active" && <Badge variant="success" label="Pro" />}
                  {user.sub.status === "expired" && <Badge variant="warning" label="Trial ended" />}
                </span>
                <DropdownMenu alignment="end"
                  button={{ label: user.name, variant: "ghost", icon: <Avatar name={user.name} size="sm" tooltip={false} />, isIconOnly: true }}
                >
                  <DropdownMenuItem label="My listings" onClick={() => router.push("/dashboard")} />
                  <DropdownMenuItem label="New listing" onClick={() => router.push("/?new=1")} />
                  <DropdownMenuItem label="Subscription" onClick={() => router.push("/billing")} />
                  <DropdownMenuItem label="Profile" onClick={() => router.push("/dashboard/profile")} />
                  {user.isAdmin && <DropdownMenuItem label="Admin" onClick={() => router.push("/admin")} />}
                  <DropdownMenuDivider />
                  <DropdownMenuItem label="Log out" onClick={logout} />
                </DropdownMenu>
              </>
            ) : (
              <>
                <Button label="Log in" variant="ghost" href="/login" />
                <span className="hidden sm:inline-flex"><Button label="Start free trial" variant="primary" href="/signup" /></span>
              </>
            )}
          </HStack>
        }
      />
    </header>
  );
}
