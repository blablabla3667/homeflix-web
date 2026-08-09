import { getMovieSource } from "@/sources/registry";
import { isApiSource } from "@/sources/types";
import { SourceApiError } from "@/sources/fetcher";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ source: string }> }) {
  const { source: rawSource } = await params;
  if (!isApiSource(rawSource)) return Response.json({ error: "Unknown movie source", source: rawSource }, { status: 404 });

  const url = new URL(request.url);
  const action = url.searchParams.get("action") || "new";
  const page = positiveInt(url.searchParams.get("page"));
  const client = getMovieSource(rawSource);

  try {
    switch (action) {
      case "category": {
        const slug = required(url.searchParams.get("slug"), "category slug");
        return Response.json(await client.getMoviesByCategory({ slug, page }));
      }
      case "search": {
        const keyword = required(url.searchParams.get("keyword"), "keyword");
        return Response.json(await client.searchMovies({ keyword, page }));
      }
      case "detail": {
        const slug = required(url.searchParams.get("slug"), "movie slug");
        const movie = await client.getMovieDetail({ slug });
        return movie ? Response.json(movie) : Response.json({ movie: null }, { status: 404 });
      }
      case "filter":
        return Response.json(await client.getFilteredMovies({
          formatId: url.searchParams.get("formatId") || undefined,
          genreId: url.searchParams.get("genreId") || undefined,
          countryId: url.searchParams.get("countryId") || undefined,
          yearId: url.searchParams.get("yearId") || undefined,
          sort: url.searchParams.get("sort") || undefined,
          page,
        }));
      case "new":
        return Response.json(await client.getNewMovies({ page }));
      default:
        return Response.json({ error: "Unsupported source action", action }, { status: 400 });
    }
  } catch (error) {
    const status = error instanceof SourceApiError && error.details.status && error.details.status >= 400 && error.details.status < 500 ? error.details.status : 502;
    return Response.json({ error: error instanceof Error ? error.message : "Source request failed", source: rawSource, action }, { status });
  }
}

function positiveInt(value: string | null): number {
  const parsed = Number(value || "1");
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
}

function required(value: string | null, label: string): string {
  const normalized = value?.trim();
  if (!normalized) throw new Error(`Missing ${label}`);
  return normalized;
}
