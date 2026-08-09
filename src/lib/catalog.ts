import type { Movie } from "@/sources/types";

const images = {
  hero: "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=1800&q=85",
  one: "https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=760&q=84",
  two: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=760&q=84",
  three: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=760&q=84",
  four: "https://images.unsplash.com/photo-1515630278258-407f66498911?auto=format&fit=crop&w=760&q=84",
  five: "https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=760&q=84",
  six: "https://images.unsplash.com/photo-1524985069026-dd778a71c7b4?auto=format&fit=crop&w=760&q=84",
  seven: "https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=760&q=84",
  eight: "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=760&q=84",
};

export const featuredMovie: Movie = {
  source: "nguonc",
  slug: "the-last-of-us",
  name: "The Last of Us",
  originName: "The Last of Us",
  posterUrl: images.hero,
  backdropUrl: images.hero,
  episodeCurrent: "Mùa 2 đang phát",
  quality: "4K",
  language: "Phụ đề",
  year: "2025",
  type: "Series",
};

export const continueWatching: Movie[] = [
  { source: "nguonc", slug: "the-last-of-us", name: "The Last of Us", posterUrl: images.hero, episodeCurrent: "Tập 04", year: "2025", quality: "4K" },
  { source: "ophim", slug: "severance", name: "Severance", posterUrl: images.one, episodeCurrent: "Tập 07", year: "2025", quality: "HD" },
  { source: "kkphim", slug: "the-wild-robot", name: "The Wild Robot", posterUrl: images.two, episodeCurrent: "01:12:45", year: "2024", quality: "4K" },
  { source: "nguonc", slug: "dune-part-two", name: "Dune: Part Two", posterUrl: images.three, episodeCurrent: "00:46:10", year: "2024", quality: "4K" },
  { source: "ophim", slug: "arcane", name: "Arcane", posterUrl: images.four, episodeCurrent: "Tập 03", year: "2024", quality: "HD" },
];

export const trendingMovies: Movie[] = [
  { source: "nguonc", slug: "black-mirror", name: "Black Mirror", posterUrl: images.five, episodeCurrent: "Mùa mới", year: "2025", quality: "4K" },
  { source: "ophim", slug: "the-studio", name: "The Studio", posterUrl: images.six, episodeCurrent: "Tập 06", year: "2025", quality: "HD" },
  { source: "kkphim", slug: "mickey-17", name: "Mickey 17", posterUrl: images.seven, episodeCurrent: "Phim lẻ", year: "2025", quality: "4K" },
  { source: "nguonc", slug: "andor", name: "Andor", posterUrl: images.eight, episodeCurrent: "Tập 10", year: "2025", quality: "4K" },
  { source: "ophim", slug: "the-penguin", name: "The Penguin", posterUrl: images.one, episodeCurrent: "Tập 08", year: "2024", quality: "HD" },
];

export const newReleases: Movie[] = [
  { source: "kkphim", slug: "the-accountant-2", name: "The Accountant 2", posterUrl: images.three, episodeCurrent: "Phim lẻ", year: "2025", quality: "4K" },
  { source: "nguonc", slug: "sinners", name: "Sinners", posterUrl: images.four, episodeCurrent: "Phim lẻ", year: "2025", quality: "4K" },
  { source: "ophim", slug: "a-minecraft-movie", name: "A Minecraft Movie", posterUrl: images.two, episodeCurrent: "Phim lẻ", year: "2025", quality: "HD" },
  { source: "kkphim", slug: "the-amateur", name: "The Amateur", posterUrl: images.six, episodeCurrent: "Phim lẻ", year: "2025", quality: "4K" },
  { source: "nguonc", slug: "flow", name: "Flow", posterUrl: images.seven, episodeCurrent: "Phim lẻ", year: "2024", quality: "HD" },
];
