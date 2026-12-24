"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

/** The server can't know the viewer's time zone, so the time appears once the page is running. */
export function LocalTime({ iso }: { iso: string }) {
  const text = useSyncExternalStore(never, () => new Date(iso).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }), () => "");
  return <time dateTime={iso}>{text}</time>;
}
