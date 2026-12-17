import { redirect } from "next/navigation";
import { Heading } from "@astryxdesign/core/Heading";
import { SiteHeader } from "@/components/SiteHeader";
import { ProfileForm } from "@/components/pages/ProfileForm";
import { viewer } from "@/lib/session-view";

export const dynamic = "force-dynamic";
export const metadata = { title: "Profile" };

export default async function Profile() {
  const { user, header } = await viewer();
  if (!user) redirect("/login?next=/dashboard/profile");
  return (
    <>
      <SiteHeader user={header} active="dashboard" />
      <main className="mx-auto flex max-w-lg flex-col gap-6 px-4 py-10">
        <Heading level={1}>Profile</Heading>
        <section className="rounded-xl border border-border bg-card p-6">
          <ProfileForm initial={{ name: user.name, phone: user.phone || "", company: user.company || "", email: user.email }} />
        </section>
      </main>
    </>
  );
}
