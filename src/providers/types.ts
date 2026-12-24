import type { Title } from "@/lib/types";

/**
 * - `native`:  Nexum does this through an official, public API.
 * - `partner`: comes from a licensed metadata partner, not the service itself.
 * - `manual`:  the viewer tells Nexum, because the service offers no public way to ask.
 * - `none`:    not possible today.
 */
export type Support = "native" | "partner" | "manual" | "none";

export const CAPABILITIES = [
  "authentication", "subscription", "discovery", "search", "availability", "playback", "progress",
] as const;
export type Capability = (typeof CAPABILITIES)[number];

export interface DeepLink {
  url: string;
  /** How close the link lands: a page for this title, search results for it, or just the app. */
  lands: "title" | "search" | "app";
}

export interface ProviderAdapter {
  id: string;
  name: string;
  /** Up to three characters for the compact badge. */
  mark: string;
  color: string;
  /** Text colour on top of `color`. */
  ink: string;
  /** False for services that are free to use and need no plan. */
  paid: boolean;
  regions: "global" | string[];
  /** Countries a global service is not sold in under its own name. */
  notIn: string[];
  capabilities: Record<Capability, Support>;
  /** Recognises this service in a metadata partner's provider list. */
  matches: RegExp;
  deepLink(title: Pick<Title, "name" | "youtubeId">): DeepLink;
  /** Present only when the service officially allows playback inside other apps. */
  embed?(title: Pick<Title, "youtubeId">): { kind: "youtube"; videoId: string } | null;
}

type Spec = Omit<ProviderAdapter, "capabilities" | "deepLink" | "ink" | "paid" | "regions" | "notIn"> &
  Partial<Pick<ProviderAdapter, "ink" | "paid" | "regions" | "notIn" | "deepLink">> & {
    capabilities?: Partial<Record<Capability, Support>>;
    /** Official web address, used when the service has no linkable search. */
    home: string;
    /** Builds the official search address for a query. */
    searchUrl?: (query: string) => string;
  };

/**
 * The defaults describe a typical subscription service: no public API, so metadata comes from
 * a partner and account details from the viewer. An adapter overrides only what it can do.
 */
export function defineProvider({ home, searchUrl, capabilities, ...spec }: Spec): ProviderAdapter {
  return {
    ink: "#fff",
    paid: true,
    regions: "global",
    notIn: [],
    deepLink: (title) =>
      searchUrl
        ? { url: searchUrl(encodeURIComponent(title.name)), lands: "search" }
        : { url: home, lands: "app" },
    ...spec,
    capabilities: {
      authentication: "none",
      subscription: "manual",
      discovery: "partner",
      search: "partner",
      availability: "partner",
      playback: "none",
      progress: "manual",
      ...capabilities,
    },
  };
}
