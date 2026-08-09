import 'dart:async';

import '../models/api_source.dart';
import '../models/movie.dart';
import '../models/movie_detail.dart';
import 'app_error_reporter.dart';
import 'movie_api/kkphim/kkphim_api_client.dart';
import 'movie_api/movie_api_client.dart';
import 'movie_api/nguonc/nguonc_api_client.dart';
import 'movie_api/ophim/ophim_api_client.dart';

class ApiService {
  ApiService({this.source = ApiSource.nguonC, MovieApiClient? client})
    : _client = client ?? _clientFor(source);

  final ApiSource source;
  final MovieApiClient _client;

  static MovieApiClient _clientFor(ApiSource source) => switch (source) {
    ApiSource.nguonC => NguonCApiClient(),
    ApiSource.ophim => OPhimApiClient(),
    ApiSource.kkphim => KkPhimApiClient(),
  };

  Future<MovieResponse> getNewMovies({int page = 1}) => _guard(
    operation: 'get_new_movies',
    context: {'page': page},
    run: () => _client.getNewMovies(page: page),
  );

  Future<MovieResponse> getMoviesByCategory(
    String slug, {
    int page = 1,
  }) => _guard(
    operation: 'get_movies_by_category',
    context: {'slug': slug, 'page': page},
    run: () => _client.getMoviesByCategory(slug, page: page),
  );

  Future<MovieResponse> getFilteredMovies({
    String? formatId,
    String? genreId,
    String? countryId,
    String? yearId,
    String sort = 'new',
    int page = 1,
  }) => _guard(
    operation: 'get_filtered_movies',
    context: {
      'formatId': formatId,
      'genreId': genreId,
      'countryId': countryId,
      'yearId': yearId,
      'sort': sort,
      'page': page,
    },
    run: () => _client.getFilteredMovies(
      formatId: formatId,
      genreId: genreId,
      countryId: countryId,
      yearId: yearId,
      sort: sort,
      page: page,
    ),
  );

  Future<MovieResponse> searchMovies(String keyword, {int page = 1}) => _guard(
    operation: 'search_movies',
    context: {'keyword': keyword, 'page': page},
    run: () => _client.searchMovies(keyword, page: page),
  );

  Future<MovieDetail?> getMovieDetail(String slug) => _guard(
    operation: 'get_movie_detail',
    context: {'slug': slug},
    run: () => _client.getMovieDetail(slug),
  );

  Future<T> _guard<T>({
    required String operation,
    required Map<String, Object?> context,
    required Future<T> Function() run,
  }) async {
    try {
      return await run();
    } catch (error, stackTrace) {
      unawaited(
        AppErrorReporter.report(
          source: 'api_service.$operation',
          error: error,
          stack: stackTrace,
          level: 'warning',
          context: {
            'apiSource': source.storageKey,
            ...context,
          },
        ),
      );
      rethrow;
    }
  }
}
