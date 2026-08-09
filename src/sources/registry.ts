import { nguoncClient } from "@/sources/nguonc/client";
import { ophimClient } from "@/sources/ophim/client";
import { kkphimClient } from "@/sources/kkphim/client";
import type { ApiSource, MovieSourceClient } from "@/sources/types";

export const movieSources: Record<ApiSource, MovieSourceClient> = {
  nguonc: nguoncClient,
  ophim: ophimClient,
  kkphim: kkphimClient,
};

export function getMovieSource(source: ApiSource): MovieSourceClient {
  return movieSources[source];
}
