import { describe, expect, it } from "vitest";
import { episodeExists, nextEpisode, resumePoint } from "@/lib/resume";

const show = { kind: "tv" as const, seasons: [{ number: 1, name: "Season 1", episodeCount: 3 }, { number: 2, name: "Season 2", episodeCount: 2 }] };
const film = { kind: "movie" as const, seasons: [] };
const at = (season: number, episode: number, completed: boolean) => ({ season, episode, completed, positionSec: 100, durationSec: 1000, updatedAt: "2026-01-02T00:00:00.000Z" });
const before = new Date("2026-01-01"), after = new Date("2026-01-03");

describe("resuming", () => {
  it("knows which episodes exist", () => {
    expect(episodeExists(show, 2, 2)).toBe(true);
    for (const [s, e] of [[2, 3], [99, 1], [1, 0]]) expect(episodeExists(show, s, e)).toBe(false);
  });
  it("moves to the next season, then stops", () => {
    expect(nextEpisode(show, 1, 3)).toEqual({ season: 2, episode: 1 });
    expect(nextEpisode(show, 2, 2)).toBeNull();
  });
  it("skips episodes already watched", () => {
    expect(resumePoint(show, at(1, 1, true), new Set(["1:1", "1:2", "1:3"]), null)).toMatchObject({ season: 2, episode: 1 });
  });
  it("returns to an unfinished episode", () => {
    expect(resumePoint(show, at(1, 2, false), new Set(["1:1"]), null)).toMatchObject({ season: 1, episode: 2, positionSec: 100 });
  });
  it("drops a title marked as watched until it is started again", () => {
    const seen = new Set(["1:1", "1:2", "1:3", "2:1", "2:2"]);
    expect(resumePoint(show, at(1, 1, true), seen, after)).toBeNull();
    expect(resumePoint(show, at(1, 1, true), seen, before)).toMatchObject({ season: 1, episode: 2 });
  });
  it("has nothing after a finished film", () => {
    expect(resumePoint(film, at(0, 0, true), new Set(["0:0"]), null)).toBeNull();
  });
});
