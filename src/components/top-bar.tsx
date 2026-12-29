"use client";

import { Bell, Check, LogOut, Settings, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Popover } from "radix-ui";
import { useCallback, useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { markNotificationsRead, setOnlyMine } from "@/actions";
import { signOut } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { Logo } from "./nav";
import { Switch } from "./ui/field";

export const Avatar = ({ name, color, className }: { name: string; color: string; className?: string }) => (
  <span aria-hidden style={{ background: `linear-gradient(145deg, ${color}, color-mix(in oklab, ${color} 45%, #000))` }}
    className={cn("grid size-10 shrink-0 place-items-center rounded-full text-base font-bold text-white", className)}>
    {name.slice(0, 1).toUpperCase()}
  </span>
);

/* Panels grow out of the button that opened them, and shrink back into it when they close. */
const panel = "glass z-50 origin-(--radix-popover-content-transform-origin) animate-pop rounded-2xl border shadow-float data-[state=closed]:animate-pop-out";
const chrome = "glass grid size-10 shrink-0 place-items-center rounded-full border text-text shadow-[inset_0_1px_0_#ffffff12] transition hover:border-white/20 hover:bg-white/14 active:scale-95";

export function TopBar({ profile, onlyMine }: { profile: { name: string; color: string }; onlyMine: boolean }) {
  const [pending, start] = useTransition();
  const [shown, setShown] = useState<boolean | null>(null);
  const scrolled = useScrolled();
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-20 md:left-[76px] xl:left-[232px]">
      {/* Clear over artwork at the top of a page; frosted once content slides underneath. */}
      <div aria-hidden className={cn("absolute inset-0 border-b bg-ground/70 backdrop-blur-xl backdrop-saturate-150 transition-opacity duration-300", scrolled ? "opacity-100" : "opacity-0")} />
      <div className="gutter relative flex h-20 items-center gap-1.5 sm:gap-3 *:pointer-events-auto">
        <Link href="/" aria-label="Nexum home" className="md:hidden"><Logo compact /></Link>
        <label className="glass ml-auto flex h-10 items-center gap-3 rounded-full border pr-2 pl-3 text-sm font-medium sm:pl-4">
          <span aria-hidden><span className="max-sm:hidden">Only my services</span><span className="sm:hidden">Mine</span></span>
          <Switch lit aria-label="Only my services" checked={pending && shown !== null ? shown : onlyMine}
            onCheckedChange={(on) => { setShown(on); start(async () => { const r = await setOnlyMine(on); if (!r.ok) toast.error(r.error); }); }} />
        </label>
        <Notifications />
        <Popover.Root>
          <Popover.Trigger aria-label={`${profile.name}'s menu`} className="rounded-full transition active:scale-95"><Avatar {...profile} className="ring-1 ring-white/15 transition hover:ring-white/40" /></Popover.Trigger>
          <Popover.Portal>
            <Popover.Content align="end" sideOffset={10} className={cn(panel, "w-56 p-2 text-sm font-medium")}>
              <p className="truncate px-3 pt-2 pb-3 text-muted">{profile.name}</p>
              <MenuLink href="/profiles" icon={<UserRound />}>Switch profile</MenuLink>
              <MenuLink href="/settings" icon={<Settings />}>Settings</MenuLink>
              <button type="button" className={menuItem} onClick={async () => { await signOut(); window.location.assign("/sign-in"); }}><LogOut />Sign out</button>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      </div>
    </div>
  );
}

/** True once the page has scrolled past the top, checked at most once a frame. */
function useScrolled(offset = 24) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    let frame = 0;
    const check = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setScrolled(window.scrollY > offset));
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    return () => { cancelAnimationFrame(frame); window.removeEventListener("scroll", check); };
  }, [offset]);
  return scrolled;
}

const menuItem = "flex h-10 w-full items-center gap-3 rounded-lg px-3 transition hover:bg-white/10 [&_svg]:size-[18px] [&_svg]:text-muted";
const MenuLink = ({ href, icon, children }: { href: string; icon: React.ReactNode; children: React.ReactNode }) => (
  <Popover.Close asChild><Link href={href} className={menuItem}>{icon}{children}</Link></Popover.Close>
);

interface Note { id: string; body: string; href: string; readAt: string | null; createdAt: string }

function Notifications() {
  const [data, setData] = useState<{ items: Note[]; unread: number }>({ items: [], unread: 0 });
  const router = useRouter();
  const load = useCallback(async () => {
    const res = await fetch("/api/notifications").catch(() => null);
    if (res?.ok) setData(await res.json());
  }, []);
  useEffect(() => {
    const first = setTimeout(load, 0);
    const timer = setInterval(() => { if (!document.hidden) void load(); }, 120_000);
    return () => { clearTimeout(first); clearInterval(timer); };
  }, [load]);

  return (
    <Popover.Root>
      <Popover.Trigger aria-label={data.unread ? `Notifications, ${data.unread} unread` : "Notifications"} className={cn(chrome, "relative")}>
        <Bell className="size-[18px]" />
        {data.unread > 0 && <span key={data.unread} className="absolute -top-1 -right-1 grid h-5 min-w-5 animate-pop place-items-center rounded-full bg-text px-1 text-[11px] font-bold text-ground tabular-nums ring-2 ring-ground">{data.unread}</span>}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={10} className={cn(panel, "w-[min(22rem,92vw)]")}>
          <div className="flex items-center justify-between px-5 pt-4 pb-2">
            <h2 className="font-semibold">Notifications</h2>
            {data.unread > 0 && (
              <button type="button" className="flex items-center gap-1.5 text-sm text-muted transition hover:text-text"
                onClick={async () => { const r = await markNotificationsRead(); if (r.ok) void load(); }}><Check className="size-4" />Mark all read</button>
            )}
          </div>
          <ul className="max-h-96 overflow-y-auto px-2 pb-2">
            {data.items.map((n) => (
              <li key={n.id}>
                <Popover.Close asChild>
                  <button type="button" onClick={() => router.push(n.href)} className={cn("flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition hover:bg-white/8", n.readAt && "text-faint")}><span aria-hidden className={cn("mt-2 size-1.5 shrink-0 rounded-full", n.readAt ? "bg-transparent" : "bg-text")} />{n.body}</button>
                </Popover.Close>
              </li>
            ))}
            {!data.items.length && <li className="px-3 pt-2 pb-5 text-sm text-muted">Nothing yet. Add titles to your watchlist and Nexum will tell you when they arrive on your services or are about to leave.</li>}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
