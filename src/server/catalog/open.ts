import type { Maturity, Title } from "@/lib/types";
import { artwork } from "../art";
import { memorySource, slug } from "./sample";

/**
 * Real films released under Creative Commons licences by the Blender Foundation and published
 * on its official YouTube channel. They give Nexum genuine in-app playback, with or without TMDB.
 */
type Row = [name: string, date: string, minutes: number, genres: string, youtubeId: string, by: string, age: Maturity, look: string, tags: string, synopsis: string];

const ROWS: Row[] = [
  ["Sintel", "2010-09-30", 15, "Animation,Fantasy,Adventure", "eRsGyueVLvQ", "Colin Levy", 2, "peaks/ember/serif", "dragon,quest,loneliness", "A lone traveller searches a harsh and changing world for the young dragon she once raised, and pays more for the journey than she knows."],
  ["Big Buck Bunny", "2008-04-10", 10, "Animation,Comedy,Family", "aqz-KE-bpKQ", "Sacha Goedegebure", 0, "forest/dawn/wide", "rabbit,forest,revenge", "A gentle giant of a rabbit has a perfect morning ruined by three small bullies, and sets about planning a very elaborate reply."],
  ["Tears of Steel", "2012-09-26", 12, "Science Fiction,Action", "R6MlUcmOul8", "Ian Hubert", 2, "city/teal/wide", "robots,amsterdam,time", "In a ruined Amsterdam, a group of fighters and scientists stage a moment from the past to save the future from destructive robots."],
  ["Spring", "2019-04-04", 8, "Animation,Fantasy", "WhWc3b3KhnY", "Andy Goralczyk", 0, "forest/moss/serif", "spirits,mountains,seasons", "A shepherd girl and her dog face ancient spirits in the mountains so that the cycle of life can go on and winter can end."],
  ["Cosmos Laundromat", "2015-08-10", 12, "Animation,Drama,Fantasy", "Y-rmzh0PI3c", "Mathieu Auvray", 2, "dunes/moss/tall", "sheep,multiverse,despair", "On a desolate island, a despairing sheep named Franck meets a quirky salesman who offers him the gift of a lifetime."],
  ["Elephants Dream", "2006-03-24", 11, "Animation,Science Fiction", "TLkA0RELQ1g", "Bassam Kurdali", 1, "corridor/rust/tall", "machine,surreal,mentor", "Two men explore a strange and seemingly infinite machine. Only one of them is sure of what they are seeing."],
  ["Sprite Fright", "2021-10-29", 10, "Animation,Comedy,Horror", "_cMxraX_5RE", "Matthew Luhn", 2, "forest/crimson/wide", "sprites,teenagers,1980s", "A group of rowdy teenagers trek into an isolated forest and meet peaceful mushroom creatures who turn out to be an unexpected force of nature."],
];

const TITLES: Title[] = ROWS.map(([name, date, minutes, genres, youtubeId, by, maturity, look, tags, synopsis]) => {
  const id = `open-${slug(name)}`;
  return {
    id,
    source: "open",
    kind: "movie",
    name,
    year: Number(date.slice(0, 4)),
    releaseDate: date,
    synopsis,
    genres: genres.split(","),
    runtime: minutes,
    rating: null,
    votes: 0,
    popularity: 40,
    maturity,
    certification: null,
    language: "en",
    cast: [],
    makers: [by],
    collection: { id: "open-blender-open-movies", name: "Blender Open Movies" },
    keywords: tags.split(","),
    trailer: null,
    youtubeId,
    seasons: [],
    art: artwork(id, look),
    offers: [{ providerId: "youtube", type: "free", url: `https://www.youtube.com/watch?v=${youtubeId}` }],
  };
});

export const openSource = memorySource("open", () => TITLES);
