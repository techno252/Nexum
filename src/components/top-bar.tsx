"use client";

import { Bell, Check, Info, LogOut, Settings, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Popover } from "radix-ui";
import { useCallback, useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { markNotificationsRead, setOnlyMine } from "@/actions";
import { signOut } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { ConnectLibrary } from "./connect-library";
import { Logo } from "./nav";
import { Switch } from "./ui/field";

export const Avatar = ({ name, color, className }: { name: string; color: string; className?: string }) => (
  <span aria-hidden style={{ background: `linear-gradient(145deg, ${color}, color-mix(in oklab, ${color} 45%, #000))` }}
    className={cn("grid size-10 shrink-0 place-items-center rounded-full text-base font-bold text-white", className)}>
    {name.slice(0, 1).toUpperCase()}
  </span>
);

const panel = "glass z-50 animate-pop rounded-2xl border shadow-2xl";
const chrome = "glass grid size-10 shrink-0 place-items-center rounded-full border text-text transition hover:bg-white/14";

export function TopBar({ profile, onlyMine, sample }: { profile: { name: string; color: string }; onlyMine: boolean; sample: boolean }) {
  const [pending, start] = useTransition();
  const [shown, setShown] = useState<boolean | null>(null);
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-20 md:left-[76px] xl:left-[232px]">
      <div className="gutter flex h-20 items-center gap-1.5 sm:gap-3 *:pointer-events-auto">
        <Link href="/" aria-label="Nexum home" className="md:hidden"><Logo compact /></Link>
        {sample && <SampleNotice />}
        <label className="glass ml-auto flex h-10 items-center gap-3 rounded-full border pr-2 pl-3 text-sm font-medium sm:pl-4">
          <span aria-hidden><span className="max-sm:hidden">Only my services</span><span className="sm:hidden">Mine</span></span>
          <Switch lit aria-label="Only my services" checked={pending && shown !== null ? shown : onlyMine}
            onCheckedChange={(on) => { setShown(on); start(async () => { const r = await setOnlyMine(on); if (!r.ok) toast.error(r.error); }); }} />
        </label>
        <Notifications />
        <Popover.Root>
          <Popover.Trigger aria-label={`${profile.name}'s menu`}><Avatar {...profile} /></Popover.Trigger>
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

const menuItem = "flex h-10 w-full items-center gap-3 rounded-lg px-3 transition hover:bg-white/10 [&_svg]:size-[18px] [&_svg]:text-muted";
const MenuLink = ({ href, icon, children }: { href: string; icon: React.ReactNode; children: React.ReactNode }) => (
  <Popover.Close asChild><Link href={href} className={menuItem}>{icon}{children}</Link></Popover.Close>
);

const SampleNotice = () => (
  <Popover.Root>
    <Popover.Trigger aria-label="About this sample library" className="glass flex h-10 items-center gap-2 rounded-full border px-3 text-sm font-medium text-muted hover:text-text sm:px-4">
      <Info className="size-4" /><span className="sm:hidden">Sample</span><span className="max-sm:hidden">Sample library</span>
    </Popover.Trigger>
    <Popover.Portal>
      <Popover.Content align="start" sideOffset={10} className={cn(panel, "w-80 p-5 text-sm text-muted")}>
        <p className="mb-2 font-semibold text-text">These titles are fictional</p>
        Nexum isn&apos;t connected to a metadata service yet, so most of this library, and where it streams, is made up for testing.
        The exceptions are the films under &ldquo;Plays right here&rdquo;: they are real and play in Nexum.
        <ConnectLibrary className="mt-4" />
      </Popover.Content>
    </Popover.Portal>
  </Popover.Root>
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
        {data.unread > 0 && <span className="absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-text px-1 text-[11px] font-bold text-ground">{data.unread}</span>}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={10} className={cn(panel, "w-[min(22rem,92vw)]")}>
          <div className="flex items-center justify-between px-5 pt-4 pb-2">
            <h2 className="font-semibold">Notifications</h2>
            {data.unread > 0 && (
              <button type="button" className="flex items-center gap-1.5 text-sm text-muted hover:text-text"
                onClick={async () => { const r = await markNotificationsRead(); if (r.ok) void load(); }}><Check className="size-4" />Mark all read</button>
            )}
          </div>
          <ul className="max-h-96 overflow-y-auto px-2 pb-2">
            {data.items.map((n) => (
              <li key={n.id}>
                <Popover.Close asChild>
                  <button type="button" onClick={() => router.push(n.href)} className={cn("block w-full rounded-lg px-3 py-2.5 text-left text-sm hover:bg-white/8", n.readAt && "text-faint")}>{n.body}</button>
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
