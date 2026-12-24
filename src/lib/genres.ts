export const GENRES = [
  "Action", "Adventure", "Animation", "Comedy", "Crime", "Documentary", "Drama", "Family", "Fantasy",
  "History", "Horror", "Music", "Mystery", "Reality", "Romance", "Science Fiction", "Thriller", "War", "Western",
] as const;

export const LANGUAGES: Record<string, string> = {
  en: "English", es: "Spanish", fr: "French", de: "German", it: "Italian", pt: "Portuguese",
  ja: "Japanese", ko: "Korean", hi: "Hindi", ar: "Arabic", da: "Danish", sv: "Swedish", zh: "Chinese",
};

export const REGIONS: Record<string, string> = {
  US: "United States", GB: "United Kingdom", CA: "Canada", AU: "Australia", IE: "Ireland", FR: "France",
  DE: "Germany", ES: "Spain", IT: "Italy", NL: "Netherlands", BE: "Belgium", SE: "Sweden", BR: "Brazil",
  MX: "Mexico", IN: "India", JP: "Japan", KR: "South Korea",
};

export const MATURITY_LABELS = ["All ages", "7+", "13+", "16+", "18+"] as const;
