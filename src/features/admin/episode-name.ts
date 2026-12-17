const episodePrefix = /^(?:tập|episode|ep)\b[\s._:-]*/iu;

export function normalizeEpisodeName(value: string | null | undefined) {
  const normalized = String(value ?? "").trim();
  const withoutPrefix = normalized.replace(episodePrefix, "").trim();
  if (!withoutPrefix || /^full$/iu.test(withoutPrefix)) return "Tập FULL";
  return `Tập ${withoutPrefix}`;
}

