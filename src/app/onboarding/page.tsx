import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/nav";
import { OnboardingForm } from "@/components/onboarding-form";
import { safePath } from "@/lib/utils";
import { getSession, getViewer } from "@/server/viewer";

export const metadata: Metadata = { title: "Set up" };

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safePath((await searchParams).next);
  if (!(await getSession())) redirect("/sign-in");
  const viewer = await getViewer();
  if (!viewer) redirect("/profiles");
  if (viewer.profile.onboarded) redirect(next);
  return (
    <main className="mx-auto max-w-3xl px-6 py-14">
      <Logo />
      <h1 className="display mt-14 mb-10 text-4xl sm:text-5xl">Hi {viewer.profile.name}. Let&apos;s set up your library.</h1>
      <OnboardingForm next={next} />
    </main>
  );
}
