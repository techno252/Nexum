import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/nav";
import { ProfilePicker } from "@/components/profile-picker";
import { safePath } from "@/lib/utils";
import { db, schema } from "@/server/db";
import { getSession } from "@/server/viewer";

export const metadata: Metadata = { title: "Who's watching?" };

export default async function ProfilesPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  const rows = await db.select().from(schema.profiles).where(eq(schema.profiles.userId, session.user.id)).orderBy(schema.profiles.createdAt);
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-14 px-6 py-14">
      <Logo />
      <h1 className="display animate-fade text-4xl sm:text-5xl">Who&apos;s watching?</h1>
      <ProfilePicker next={safePath((await searchParams).next)} profiles={rows.map((p) => ({ id: p.id, name: p.name, color: p.color, locked: Boolean(p.pinHash), isKids: p.isKids }))} />
    </main>
  );
}
