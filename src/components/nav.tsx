"use client";

import { Bookmark, CalendarDays, Clapperboard, Compass, History, House, Layers, Menu, Search, Settings, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogTrigger } from "./ui/dialog";

type Item = [href: string, label: string, Icon: LucideIcon];
const MAIN: Item[] = [
  ["/", "Home", House], ["/discover", "Discover", Compass], ["/search", "Search", Search], ["/watchlist", "My Watchlist", Bookmark],
  ["/continue", "Continue Watching", History], ["/services", "Services", Layers],
];
const MORE: Item[] = [["/calendar", "Coming and going", CalendarDays], ["/party", "Watch together", Users], ["/settings", "Settings", Settings]];

const useActive = () => {
  const path = usePathname();
  return (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));
};

export const Logo = ({ compact }: { compact?: boolean }) => (
  <span className="flex items-center gap-2.5">
    <svg viewBox="0 0 24 24" aria-hidden className="size-7 shrink-0"><path d="M4 20V4l16 16V6" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinejoin="round" strokeLinecap="round" /><circle cx="20" cy="4" r="3" className="fill-lit" /></svg>
    <span className={cn("display text-xl", compact && "hidden xl:block")}>Nexum</span>
  </span>
);

export function Sidebar() {
  const active = useActive();
  const router = useRouter();
  // "/" jumps to search from anywhere, unless the viewer is typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key !== "/" || e.metaKey || e.ctrlKey || el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      e.preventDefault();
      router.push("/search");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  const link = ([href, label, Icon]: Item) => (
    <li key={href}>
      <Link href={href} title={label} aria-current={active(href) ? "page" : undefined}
        className={cn("flex h-11 items-center gap-3.5 rounded-xl px-3 text-[15px] font-medium transition max-xl:justify-center", active(href) ? "bg-white/10 text-text" : "text-muted hover:bg-white/6 hover:text-text")}>
        <Icon className="size-[21px] shrink-0" strokeWidth={active(href) ? 2.4 : 1.9} />
        <span className="max-xl:sr-only">{label}</span>
      </Link>
    </li>
  );
  return (
    <nav aria-label="Main" className="fixed inset-y-0 left-0 z-30 hidden w-[76px] flex-col overflow-y-auto border-r bg-ground/80 px-3 py-6 backdrop-blur-xl md:flex xl:w-[232px]">
      <Link href="/" aria-label="Nexum home" className="mb-8 px-2.5 max-xl:mx-auto max-xl:px-0"><Logo compact /></Link>
      <ul className="space-y-1">{MAIN.map(link)}</ul>
      <ul className="mt-auto space-y-1 pt-6">{MORE.map(link)}</ul>
    </nav>
  );
}

export function MobileNav() {
  const active = useActive();
  const [open, setOpen] = useState(false);
  const item = "flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition";
  return (
    <nav aria-label="Main" className="glass fixed inset-x-0 bottom-0 z-30 flex border-t pb-[env(safe-area-inset-bottom)] md:hidden">
      {MAIN.slice(0, 4).map(([href, label, Icon]) => (
        <Link key={href} href={href} aria-current={active(href) ? "page" : undefined} className={cn(item, active(href) ? "text-text" : "text-faint")}>
          <Icon className="size-[22px]" />{label.replace("My ", "")}
        </Link>
      ))}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger className={cn(item, "text-faint")}><Menu className="size-[22px]" />More</DialogTrigger>
        <DialogContent title="More">
          <ul className="-mx-2">
            {[...MAIN.slice(4), ...MORE].map(([href, label, Icon]) => (
              <li key={href}><Link href={href} onClick={() => setOpen(false)} className="flex h-13 items-center gap-4 rounded-xl px-3 text-base font-medium hover:bg-white/8"><Icon className="size-5 text-muted" />{label}</Link></li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </nav>
  );
}

export const EmptyState = ({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) => (
  <div className="mx-auto max-w-md py-20 text-center">
    <Clapperboard aria-hidden className="mx-auto mb-5 size-9 text-faint" strokeWidth={1.4} />
    <h2 className="display text-xl">{title}</h2>
    <p className="mt-3 text-muted">{children}</p>
    {action && <div className="mt-6 flex justify-center gap-3">{action}</div>}
  </div>
);

export const PageHeader = ({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) => (
  <header className="gutter flex flex-wrap items-end justify-between gap-5 pt-24 pb-8">
    <div>
      <h1 className="display text-3xl sm:text-[42px]">{title}</h1>
      {children && <p className="mt-3 max-w-2xl text-muted">{children}</p>}
    </div>
    {action}
  </header>
);
