import type { Title } from "@/lib/types";
import appleTv from "./apple-tv";
import bbcIplayer from "./bbc-iplayer";
import crave from "./crave";
import crunchyroll from "./crunchyroll";
import disneyPlus from "./disney-plus";
import hulu from "./hulu";
import max from "./max";
import netflix from "./netflix";
import paramountPlus from "./paramount-plus";
import peacock from "./peacock";
import primeVideo from "./prime-video";
import tubi from "./tubi";
import youtube from "./youtube";
import type { ProviderAdapter } from "./types";

/** To add a service, write an adapter file and list it here. Nothing else changes. */
export const PROVIDERS: ProviderAdapter[] = [
  netflix, primeVideo, disneyPlus, max, appleTv, hulu, paramountPlus, peacock, crave, crunchyroll, youtube, tubi, bbcIplayer,
];

const byId = new Map(PROVIDERS.map((p) => [p.id, p]));

export const getProvider = (id: string) => byId.get(id);
export const providerName = (id: string) => byId.get(id)?.name ?? id;
export const isProviderId = (id: string) => byId.has(id);

export const providersIn = (region: string) =>
  PROVIDERS.filter((p) => (p.regions === "global" || p.regions.includes(region)) && !p.notIn.includes(region));

/**
 * Finds the adapter for a partner's provider name. Channel resellers ("Max Amazon Channel")
 * are separate subscriptions, so they must not count as the service itself.
 */
export const matchProvider = (partnerName: string) =>
  /channel|roku premium/i.test(partnerName) ? undefined : PROVIDERS.find((p) => p.matches.test(partnerName));

export const canPlayInside = (title: Pick<Title, "youtubeId">, providerId: string) =>
  Boolean(getProvider(providerId)?.embed?.(title));
