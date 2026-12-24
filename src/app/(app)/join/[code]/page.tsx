import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { EmptyState } from "@/components/nav";
import { JoinButton } from "@/components/join-button";
import { db, schema } from "@/server/db";
import { requireViewer } from "@/server/viewer";

export const metadata: Metadata = { title: "Join a list" };

export default async function JoinPage({ params }: { params: Promise<{ code: string }> }) {
  const [{ code }] = await Promise.all([params, requireViewer()]);
  const [list] = await db.select({ name: schema.lists.name, owner: schema.profiles.name }).from(schema.lists)
    .innerJoin(schema.profiles, eq(schema.profiles.id, schema.lists.ownerId)).where(eq(schema.lists.shareCode, code));
  return (
    <div className="gutter pt-24">
      {list ? <EmptyState title={`${list.owner} shared "${list.name}"`} action={<JoinButton kind="list" code={code} />}>Join to see the list, add your own picks, and find out which of your services has each title.</EmptyState>
        : <EmptyState title="This invite has expired">Ask whoever sent it for a new link.</EmptyState>}
    </div>
  );
}
