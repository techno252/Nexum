import { ConnectLibrary } from "@/components/connect-library";
import { EmptyState } from "@/components/nav";
import { catalogConnected } from "@/server/catalog";
import { requireViewer } from "@/server/viewer";

/** Every page that shows titles lives in this folder, so none of them can appear before TMDB is connected. */
export default async function LibraryLayout({ children }: { children: React.ReactNode }) {
  if (catalogConnected()) return children;
  const { profile } = await requireViewer();
  return (
    <div className="gutter pt-24">
      <EmptyState title="Connect TMDB to see movies and shows" action={<ConnectLibrary />}>
        {profile.isKids
          ? "Ask a grown-up to connect Nexum from their profile."
          : "Nexum gets every title, and where it streams, from TMDB. Nothing shows here until you add your token. Your services and settings already work."}
      </EmptyState>
    </div>
  );
}
