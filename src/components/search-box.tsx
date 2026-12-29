"use client";

import { LoaderCircle, Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

export function SearchBox() {
  const router = useRouter();
  const params = useSearchParams();
  const query = params.get("q") ?? "";
  const [text, setText] = useState(query);
  const [synced, setSynced] = useState(query);
  const [pending, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Follow the URL when it changes some other way, such as clicking a person or going back.
  if (query !== synced) {
    setSynced(query);
    if (query !== text.trim()) setText(query);
  }
  useEffect(() => () => clearTimeout(timer.current), []);

  const go = (value: string) => {
    clearTimeout(timer.current);
    const next = new URLSearchParams(params);
    if (value.trim()) next.set("q", value.trim());
    else next.delete("q");
    start(() => router.replace(`/search?${next}`, { scroll: false }));
  };
  return (
    <form role="search" onSubmit={(e) => { e.preventDefault(); go(text); }} className="group relative">
      {pending ? <LoaderCircle className="absolute top-1/2 left-0 size-7 -translate-y-1/2 animate-spin text-faint" /> : <Search className="absolute top-1/2 left-0 size-7 -translate-y-1/2 text-faint transition-colors group-focus-within:text-muted" />}
      <input
        autoFocus type="search" name="q" autoComplete="off" aria-label="Search every service" placeholder="Title, person, genre or franchise" value={text}
        onChange={(e) => { setText(e.target.value); clearTimeout(timer.current); const v = e.target.value; timer.current = setTimeout(() => go(v), 280); }}
        className="peer display h-20 w-full border-b bg-transparent pl-12 text-2xl transition-colors outline-none placeholder:text-faint/70 sm:text-4xl [&::-webkit-search-cancel-button]:hidden"
      />
      {/* The underline draws out from the left when the box is focused. */}
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-px origin-left scale-x-0 bg-text/70 transition-transform duration-500 ease-out-expo peer-focus:scale-x-100" />
    </form>
  );
}
