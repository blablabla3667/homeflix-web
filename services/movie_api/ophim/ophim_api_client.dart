import 'package:dio/dio.dart';

import '../../../models/movie.dart';
import '../../../models/movie_detail.dart';
import '../movie_api_client.dart';
import 'ophim_api_mapper.dart';

class OPhimApiClient implements MovieApiClient {
  OPhimApiClient({Dio? dio}) : _dio = dio ?? _sharedDio;

  static const _host = 'ophim1.com';
  static const _baseUrl = 'https://$_host';
  static const _cacheTtl = Duration(minutes: 5);
  static final Dio _sharedDio = Dio(
    BaseOptions(
      baseUrl: _baseUrl,
      connectTimeout: const Duration(seconds: 7),
      sendTimeout: const Duration(seconds: 7),
      receiveTimeout: const Duration(seconds: 9),
      headers: const {
        'Accept': 'application/json, text/plain, */*',
        'User-Agent':
            'Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 '
            '(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
    ),
  );
  static final Map<String, _OPhimCacheEntry<MovieResponse>> _listCache = {};
  static final Map<String, Future<MovieResponse>> _listInFlight = {};
  static final Map<String, _OPhimCacheEntry<MovieDetail?>> _detailCache = {};
  static final Map<String, Future<MovieDetail?>> _detailInFlight = {};

  final Dio _dio;

  @override
  Future<MovieResponse> getNewMovies({int page = 1}) async {
    return _getList(
      '/v1/api/danh-sach/phim-moi-cap-nhat',
      queryParameters: {'page': page},
    );
  }

  @override
  Future<MovieResponse> getMoviesByCategory(
    String slug, {
    int page = 1,
  }) async {
    return _getList(
      '/v1/api/danh-sach/$slug',
      queryParameters: {'page': page},
    );
  }

  @override
  Future<MovieResponse> getFilteredMovies({
    String? formatId,
    String? genreId,
    String? countryId,
    String? yearId,
    String sort = 'new',
    int page = 1,
  }) async {
    final supportedSorts = {'modified.time', 'year', '_id'};
    final params = <String, dynamic>{
      'page': page,
      'sort_field': supportedSorts.contains(sort) ? sort : 'modified.time',
      'sort_type': 'desc',
      if (genreId?.isNotEmpty == true) 'category': genreId,
      if (countryId?.isNotEmpty == true) 'country': countryId,
      if (formatId?.isNotEmpty == true) 'type': formatId,
      if (yearId?.isNotEmpty == true) 'year': yearId,
    };
    return _getList(
      '/v1/api/danh-sach/phim-moi-cap-nhat',
      queryParameters: params,
    );
  }

  @override
  Future<MovieResponse> searchMovies(String keyword, {int page = 1}) async {
    return _getList(
      '/v1/api/tim-kiem',
      queryParameters: {'keyword': keyword, 'page': page},
    );
  }

  @override
  Future<MovieDetail?> getMovieDetail(String slug) async {
    final path = '/phim/$slug';
    final key = _cacheKey(path, const <String, dynamic>{});
    final cached = _detailCache[key];
    if (cached?.isFresh == true) return cached!.value;
    final inFlight = _detailInFlight[key];
    if (inFlight != null) return inFlight;

    final request = _dio.get(_requestPath(path)).then((response) {
      final detail = OPhimApiMapper.mapDetail(_asMap(response.data));
      _detailCache[key] = _OPhimCacheEntry(detail, _cacheTtl);
      return detail;
    }).whenComplete(() {
      _detailInFlight.remove(key);
    });
    _detailInFlight[key] = request;
    return request;
  }

  Future<MovieResponse> _getList(
    String path, {
    required Map<String, dynamic> queryParameters,
  }) {
    final params = _cleanParams(queryParameters);
    final key = _cacheKey(path, params);
    final cached = _listCache[key];
    if (cached?.isFresh == true) return Future.value(cached!.value);
    final inFlight = _listInFlight[key];
    if (inFlight != null) return inFlight;

    final request = _dio
        .get(_requestPath(path), queryParameters: params)
        .then((response) {
          final movies = OPhimApiMapper.mapList(_asMap(response.data));
          _listCache[key] = _OPhimCacheEntry(movies, _cacheTtl);
          return movies;
        }).whenComplete(() {
          _listInFlight.remove(key);
        });
    _listInFlight[key] = request;
    return request;
  }

  Map<String, dynamic> _asMap(dynamic data) {
    if (data is Map<String, dynamic>) return data;
    if (data is Map) return Map<String, dynamic>.from(data);
    throw const FormatException('OPhim response is not a JSON object');
  }

  String _requestPath(String path) {
    return _dio.options.baseUrl.trim().isEmpty ? '$_baseUrl$path' : path;
  }

  Map<String, dynamic> _cleanParams(Map<String, dynamic> raw) {
    final clean = <String, dynamic>{};
    for (final entry in raw.entries) {
      final value = entry.value;
      if (value == null) continue;
      if (value is String && value.trim().isEmpty) continue;
      clean[entry.key] = value;
    }
    return clean;
  }

  String _cacheKey(String path, Map<String, dynamic> queryParameters) {
    final entries = queryParameters.entries.toList()
      ..sort((a, b) => a.key.compareTo(b.key));
    final query = Uri(
      queryParameters: {
        for (final entry in entries) entry.key: entry.value.toString(),
      },
    ).query;
    return query.isEmpty ? path : '$path?$query';
  }
}

class _OPhimCacheEntry<T> {
  _OPhimCacheEntry(this.value, Duration ttl)
      : expiresAt = DateTime.now().add(ttl);

  final T value;
  final DateTime expiresAt;

  bool get isFresh => DateTime.now().isBefore(expiresAt);
}
