import Image from "next/image";
import Link from "next/link";
import { Play } from "@phosphor-icons/react/dist/ssr";
import type { Movie } from "@/sources/types";
import { getOptimizedImageUrl } from "@/lib/image-optimizer";
import { Badge } from "@/components/ui/badge";
import { CornerFrame } from "@/components/ui/corner-frame";

export function MovieCard({ movie }: { movie: Movie }) {
  const optimizedPoster = getOptimizedImageUrl(movie.posterUrl || movie.thumbUrl, { width: 480, quality: 88 });
  const metadata = [movie.episodeCurrent, movie.year].filter(Boolean).join(" • ");
  const useNextImageOptimizer = optimizedPoster.startsWith("/");

  return (
    <Link href={`/movie/${movie.source}/${movie.slug}`} className="hf-movie-card group">
      <div className="hf-movie-card__poster">
        <Image
          src={optimizedPoster}
          alt={`Poster ${movie.name}`}
          fill
          sizes="(max-width: 680px) 48vw, (max-width: 1100px) 180px, 200px"
          quality={85}
          unoptimized={!useNextImageOptimizer}
        />
        <span className="hf-movie-card__shade" aria-hidden="true" />
        {movie.quality ? <span className="hf-movie-card__badge"><Badge tone="quality">{movie.quality}</Badge></span> : null}
        <span className="hf-card__play" aria-hidden="true"><Play size={14} weight="fill" /></span>
        <CornerFrame />
      </div>
      <div className="hf-movie-card__meta">
        <h3>{movie.name}</h3>
        {metadata ? <p>{metadata}</p> : null}
      </div>
    </Link>
  );
}
