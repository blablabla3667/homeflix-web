import 'package:dio/dio.dart';

import '../../../models/movie.dart';
import '../../../models/movie_detail.dart';
import '../movie_api_client.dart';
import 'kkphim_api_mapper.dart';

class KkPhimApiClient implements MovieApiClient {
  KkPhimApiClient({Dio? dio}) : _dio = dio ?? Dio();

  static const _baseUrl = 'https://phimapi.com';
  static const _legacyListTypes = {
    'phim-bo',
    'phim-le',
    'tv-shows',
    'hoat-hinh',
  };
  final Dio _dio;

  @override
  Future<MovieResponse> getNewMovies({int page = 1}) async {
    final response = await _dio.get(
      '$_baseUrl/danh-sach/phim-moi-cap-nhat-v3',
      queryParameters: {'page': page},
    );
    return KkPhimApiMapper.mapLegacyList(_asMap(response.data));
  }

  @override
  Future<MovieResponse> getMoviesByCategory(
    String slug, {
    int page = 1,
  }) async {
    if (slug == 'phim-moi-cap-nhat') return getNewMovies(page: page);
    final response = await _dio.get(
      '$_baseUrl/danh-sach/$slug',
      queryParameters: {'page': page},
    );
    return KkPhimApiMapper.mapLegacyList(_asMap(response.data));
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
    final normalizedType = formatId?.trim();
    final path =
        normalizedType != null && _legacyListTypes.contains(normalizedType)
        ? '/v1/api/danh-sach/$normalizedType'
        : '/v1/api/danh-sach';
    final supportedSorts = {'modified.time', 'year', '_id'};
    final response = await _dio.get(
      '$_baseUrl$path',
      queryParameters: {
        'page': page,
        'sort_field': supportedSorts.contains(sort) ? sort : 'modified.time',
        'sort_type': 'desc',
        if (genreId?.isNotEmpty == true) 'category': genreId,
        if (countryId?.isNotEmpty == true) 'country': countryId,
        if (yearId?.isNotEmpty == true) 'year': yearId,
      },
    );
    return KkPhimApiMapper.mapV1List(_asMap(response.data));
  }

  @override
  Future<MovieResponse> searchMovies(String keyword, {int page = 1}) async {
    final response = await _dio.get(
      '$_baseUrl/v1/api/tim-kiem',
      queryParameters: {'keyword': keyword, 'page': page},
    );
    return KkPhimApiMapper.mapV1List(_asMap(response.data));
  }

  @override
  Future<MovieDetail?> getMovieDetail(String slug) async {
    final response = await _dio.get('$_baseUrl/phim/$slug');
    return KkPhimApiMapper.mapDetail(_asMap(response.data));
  }

  Map<String, dynamic> _asMap(dynamic data) {
    if (data is Map<String, dynamic>) return data;
    if (data is Map) return Map<String, dynamic>.from(data);
    throw const FormatException('KKPhim response is not a JSON object');
  }
}
