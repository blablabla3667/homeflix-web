import '../../models/movie.dart';
import '../../models/movie_detail.dart';

abstract interface class MovieApiClient {
  Future<MovieResponse> getNewMovies({int page = 1});

  Future<MovieResponse> getMoviesByCategory(String slug, {int page = 1});

  Future<MovieResponse> getFilteredMovies({
    String? formatId,
    String? genreId,
    String? countryId,
    String? yearId,
    String sort = 'new',
    int page = 1,
  });

  Future<MovieResponse> searchMovies(String keyword, {int page = 1});

  Future<MovieDetail?> getMovieDetail(String slug);
}
