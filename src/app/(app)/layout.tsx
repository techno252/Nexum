import { MobileNav, Sidebar } from "@/components/nav";
import { PreviewLayer } from "@/components/title-card";
import { TopBar } from "@/components/top-bar";
import { ViewerProvider } from "@/components/viewer-provider";
import { catalogMode } from "@/server/catalog";
import { getMarks } from "@/server/library";
import { requireViewer } from "@/server/viewer";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const viewer = await requireViewer();
  const { profile, audience } = viewer;
  return (
    <ViewerProvider key={profile.id} marks={await getMarks(profile.id)} services={audience.services} isKids={profile.isKids}>
      <PreviewLayer>
        <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-text focus:px-4 focus:py-2 focus:text-ground">Skip to content</a>
        <Sidebar />
        <div className="relative min-h-dvh pb-28 md:pb-16 md:pl-[76px] xl:pl-[232px]">
          <TopBar profile={{ name: profile.name, color: profile.color }} onlyMine={profile.onlyMyServices} sample={catalogMode() === "sample"} />
          <main id="content">{children}</main>
        </div>
        <MobileNav />
      </PreviewLayer>
    </ViewerProvider>
  );
}
