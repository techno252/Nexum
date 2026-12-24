import "server-only";

const BASE = "https://api.themoviedb.org/3";

export const tmdbEnabled = () => Boolean(process.env.TMDB_ACCESS_TOKEN);

/** Runs `fn` over `items` with bounded parallelism, to stay inside TMDB's rate limit. */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>) {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}

export async function tmdb<T>(path: string, params: Record<string, string | number | undefined> = {}, revalidate = 3600): Promise<T> {
  const url = new URL(BASE + path);
  url.searchParams.set("language", "en-US");
  for (const [k, v] of Object.entries(params)) if (v !== undefined) url.searchParams.set(k, String(v));

  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${process.env.TMDB_ACCESS_TOKEN}`, Accept: "application/json" },
      next: { revalidate },
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return res.json() as Promise<T>;
    if (res.status === 429 && attempt < 3) {
      await new Promise((r) => setTimeout(r, (Number(res.headers.get("retry-after")) || 1) * 1000));
      continue;
    }
    throw new TmdbError(res.status, path);
  }
}

export class TmdbError extends Error {
  constructor(public status: number, path: string) {
    super(`TMDB responded ${status} for ${path}`);
  }
}
