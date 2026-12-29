import { redirect } from "next/navigation";
import { Logo } from "@/components/nav";
import { renderArt } from "@/server/art";
import { getSession } from "@/server/viewer";

const WALL = ["dunes/ember", "ocean/abyss", "city/violet", "peaks/dawn", "orbit/ember", "bloom/neon", "road/dusk", "corridor/moss", "forest/honey", "storm/violet", "stage/rose", "monolith/crimson", "house/moss", "city/rain", "dunes/teal"]
  .map((look) => look.split("/"));
const src = ([scene, palette]: string[]) => `data:image/svg+xml;base64,${Buffer.from(renderArt(`wall-${scene}`, scene, palette, "poster")!).toString("base64")}`;

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getSession()) redirect("/");
  return (
    <div className="relative grid min-h-dvh overflow-hidden lg:grid-cols-[minmax(0,1fr)_minmax(26rem,34rem)]">
      <div aria-hidden className="absolute inset-0 lg:right-[30rem]">
        {/* The poster wall drifts very slowly, like a marquee seen from across the street. */}
        <div className="absolute top-1/2 left-1/2 grid w-[1100px] -translate-1/2 -rotate-8 animate-drift grid-cols-5 gap-4">
          {WALL.map((look) => <img key={look.join()} src={src(look)} alt="" className="aspect-2/3 w-full rounded-xl object-cover shadow-card ring-1 ring-white/8" />)}
        </div>
        <div className="absolute inset-0 bg-ground/72 lg:bg-ground/30" />
        <div className="absolute inset-0 hidden bg-linear-to-r from-transparent from-40% to-ground lg:block" />
        <div className="absolute inset-0 bg-linear-to-t from-ground/90 via-transparent to-ground/60" />
      </div>
      <div className="relative hidden flex-col justify-between p-12 lg:flex">
        <Logo />
        <p className="display max-w-xl animate-rise text-[clamp(2.6rem,4.6vw,4.6rem)]">Every service you pay for, in one place.</p>
      </div>
      <main className="relative flex flex-col justify-center gap-8 px-6 py-12 sm:px-14 lg:border-l lg:bg-ground"><div className="lg:hidden"><Logo /></div><div className="animate-enter">{children}</div></main>
    </div>
  );
}
