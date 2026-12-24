import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/nav";
import { TitleGrid } from "@/components/title-card";
import { accessFor } from "@/lib/access";
import { toCard } from "@/lib/card";
import { getCollection } from "@/server/catalog";
import { requireViewer } from "@/server/viewer";

export const metadata: Metadata = { title: "Collection" };

export default async function CollectionPage({ params }: { params: Promise<{ id: string }> }) {
  const [viewer, { id }] = await Promise.all([requireViewer(), params]);
  const collection = await getCollection(id, viewer.audience);
  if (!collection?.titles.length) notFound();
  const ready = collection.titles.filter((t) => accessFor(t, viewer.audience.services).watchable).length;
  return (
    <>
      <PageHeader title={collection.name}>{collection.titles.length} titles in release order. You can watch {ready || "none"} of them now.</PageHeader>
      <div className="gutter"><TitleGrid titles={collection.titles.map(toCard)} /></div>
    </>
  );
}
