import { and, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { PageHeader } from "@/components/nav";
import { ConnectLibrary } from "@/components/connect-library";
import { ClearHistory, PasswordForm, ProfileDialog } from "@/components/settings-forms";
import { Avatar } from "@/components/top-bar";
import { LANGUAGES, MATURITY_LABELS, REGIONS, type GENRES } from "@/lib/genres";
import { catalogConnected } from "@/server/catalog";
import { db, schema } from "@/server/db";
import { LOCAL_EMAIL } from "@/server/desktop-sign-in";
import { requireViewer } from "@/server/viewer";

export const metadata: Metadata = { title: "Settings" };

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="grid grid-cols-1 gap-x-12 gap-y-5 border-t py-9 lg:grid-cols-[14rem_minmax(0,1fr)]"><h2 className="display text-lg">{title}</h2><div>{children}</div></section>
);

export default async function SettingsPage() {
  const viewer = await requireViewer();
  const { profile, user } = viewer;
  const [profiles, passwords] = await Promise.all([
    db.select().from(schema.profiles).where(eq(schema.profiles.userId, user.id)).orderBy(schema.profiles.createdAt),
    db.select({ id: schema.account.id }).from(schema.account).where(and(eq(schema.account.userId, user.id), eq(schema.account.providerId, "credential"))),
  ]);
  const live = catalogConnected();
  return (
    <>
      <PageHeader title="Settings" />
      <div className="gutter max-w-5xl">
        <Section title="Profiles">
          <ul className="space-y-5">
            {profiles.map((p) => (
              <li key={p.id} className="flex items-center gap-4">
                <Avatar name={p.name} color={p.color} className="size-12 text-lg" />
                <div className="min-w-0 flex-1"><p className="font-semibold">{p.name}{p.id === profile.id && <span className="ml-2 text-sm font-normal text-faint">Watching now</span>}</p>
                  <p className="truncate text-sm text-muted">{[p.isKids && "Kids", `Up to ${MATURITY_LABELS[p.maxMaturity]}`, REGIONS[p.region], LANGUAGES[p.language], p.pinHash && "PIN"].filter(Boolean).join(" · ")}</p></div>
                {!profile.isKids && <ProfileDialog active={p.id === profile.id} profile={{ id: p.id, name: p.name, color: p.color, isKids: p.isKids, maxMaturity: p.maxMaturity, language: p.language, region: p.region, favoriteGenres: p.favoriteGenres as (typeof GENRES)[number][], hasPin: Boolean(p.pinHash) }} />}
              </li>
            ))}
          </ul>
          {profile.isKids ? <p className="mt-6 text-sm text-muted">Switch to an adult profile to change these.</p> : profiles.length < 6 && <div className="mt-6"><ProfileDialog /></div>}
          {profiles.some((p) => p.isKids) && profiles.some((p) => !p.isKids && !p.pinHash) && !profile.isKids && <p className="mt-5 text-sm text-muted">Add a PIN to each adult profile so children can&apos;t switch to it.</p>}
        </Section>
        {!profile.isKids && (
          <>
            <Section title="Privacy">
              <p className="mb-5 max-w-xl text-muted">Nexum stores what you watch to resume titles and choose recommendations. It isn&apos;t sent to any streaming service. Playing a film inside Nexum connects you to YouTube.</p>
              <ClearHistory name={profile.name} />
            </Section>
            {user.email !== LOCAL_EMAIL && <Section title="Account"><p className="mb-6 text-muted">Signed in as {user.email}</p>{passwords.length > 0 && <PasswordForm />}</Section>}
          </>
        )}
        <Section title="Where the data comes from">
          <div className="max-w-xl space-y-3 text-muted">
            {live ? <><p>Titles, artwork and ratings come from TMDB. Streaming availability comes from JustWatch, through TMDB, and refreshes daily.</p><p className="text-sm">This product uses the TMDB API but is not endorsed or certified by TMDB.</p></>
              : <><p>Nexum gets its movies and shows from TMDB, and isn&apos;t connected to it yet.</p><ConnectLibrary /></>}
            {live && <p>The Blender open movies are real films, released under Creative Commons licenses and played from YouTube.</p>}
          </div>
        </Section>
      </div>
    </>
  );
}
