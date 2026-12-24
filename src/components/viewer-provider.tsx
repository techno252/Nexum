"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { toast } from "sonner";
import { setInWatchlist, setRating, setWatched } from "@/actions";

interface Marks {
  watchlist: string[];
  watched: string[];
  ratings: Record<string, number>;
}

interface ViewerState {
  services: string[];
  isKids: boolean;
  saved(id: string): boolean;
  watched(id: string): boolean;
  rating(id: string): number | null;
  toggleSaved(title: { id: string; name: string }): void;
  toggleWatched(title: { id: string; name: string }): void;
  rate(id: string, rating: -1 | 1 | 2 | null): void;
}

const Context = createContext<ViewerState | null>(null);

export const useViewer = () => {
  const value = useContext(Context);
  if (!value) throw new Error("useViewer needs a ViewerProvider");
  return value;
};

const toggle = (list: string[], id: string, on: boolean) => (on ? [...list, id] : list.filter((x) => x !== id));

/** Holds the marks shown on every card, so one tap updates every copy of a title at once. */
export function ViewerProvider({ marks: initial, services, isKids, children }: {
  marks: Marks; services: string[]; isKids: boolean; children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [marks, setMarks] = useState(initial);
  // Adopt fresh marks when the server sends them after a mutation elsewhere.
  const [seen, setSeen] = useState(initial);
  if (seen !== initial) {
    setSeen(initial);
    setMarks(initial);
  }

  /** Shows the change at once and undoes it if the server refuses. */
  const apply = useCallback(async (change: (m: Marks) => Marks, undo: (m: Marks) => Marks, save: () => Promise<{ ok: boolean; error?: string }>) => {
    setMarks(change);
    const result = await save().catch(() => ({ ok: false, error: "Couldn't reach Nexum. Check your connection." }));
    if (!result.ok) {
      setMarks(undo);
      toast.error(result.error);
    }
    return result.ok;
  }, []);

  const value = useMemo<ViewerState>(() => ({
    services,
    isKids,
    saved: (id) => marks.watchlist.includes(id),
    watched: (id) => marks.watched.includes(id),
    rating: (id) => marks.ratings[id] ?? null,
    async toggleSaved({ id, name }) {
      const on = !marks.watchlist.includes(id);
      const set = (v: boolean) => (m: Marks) => ({ ...m, watchlist: toggle(m.watchlist, id, v) });
      if (await apply(set(on), set(!on), () => setInWatchlist({ titleId: id, on }))) {
        toast(on ? `${name} added to your watchlist` : `${name} removed from your watchlist`);
        // Elsewhere the page keeps its order, so nothing moves under the pointer.
        if (pathname === "/watchlist") router.refresh();
      }
    },
    async toggleWatched({ id, name }) {
      const on = !marks.watched.includes(id);
      const set = (v: boolean) => (m: Marks) => ({ ...m, watched: toggle(m.watched, id, v) });
      if (await apply(set(on), set(!on), () => setWatched({ titleId: id, on }))) {
        toast(on ? `${name} marked as watched` : `${name} marked as not watched`);
        router.refresh();
      }
    },
    rate(id, rating) {
      const before = marks.ratings[id];
      const set = (v: number | null | undefined) => (m: Marks) => {
        const ratings = { ...m.ratings };
        if (v) ratings[id] = v;
        else delete ratings[id];
        return { ...m, ratings };
      };
      void apply(set(rating), set(before), () => setRating({ titleId: id, rating }));
    },
  }), [marks, services, isKids, apply, pathname, router]);

  return <Context value={value}>{children}</Context>;
}
