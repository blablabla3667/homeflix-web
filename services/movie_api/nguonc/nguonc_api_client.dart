import 'package:dio/dio.dart';
import 'package:html/parser.dart' as html_parser;

import '../../../models/movie.dart';
import '../../../models/movie_detail.dart';
import '../movie_api_client.dart';

class NguonCApiClient implements MovieApiClient {
  NguonCApiClient({Dio? dio}) : _dio = dio ?? Dio();

  static const _apiBaseUrl = 'https://phim.nguonc.com/api';
  static const _filterToken =
      'Jebj1wXFKhwl37wNIrmwjR8pXrdS2zJfeHrpwHot';
  final Dio _dio;

  @override
  Future<MovieResponse> getNewMovies({int page = 1}) async {
    final response = await _dio.get(
      '$_apiBaseUrl/films/phim-moi-cap-nhat',
      queryParameters: {'page': page},
    );
    return MovieResponse.fromJson(_asMap(response.data));
  }

  @override
  Future<MovieResponse> getMoviesByCategory(
    String slug, {
    int page = 1,
  }) async {
    final response = await _dio.get(
      '$_apiBaseUrl/films/danh-sach/$slug',
      queryParameters: {'page': page},
    );
    return MovieResponse.fromJson(_asMap(response.data));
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
    final params = <String, String>{
      'load': '1',
      'sort_field': sort,
      'page': '$page',
      if (formatId?.isNotEmpty == true) 'cats[1]': formatId!,
      if (genreId?.isNotEmpty == true) 'cats[6]': genreId!,
      if (yearId?.isNotEmpty == true) 'cats[25]': yearId!,
      if (countryId?.isNotEmpty == true) 'cats[47]': countryId!,
    };
    final response = await _dio.getUri(
      Uri.https('phim.nguonc.com', '/danh-sach-phim', params),
      options: Options(
        headers: const {
          '_token': _filterToken,
          'X-Requested-With': 'XMLHttpRequest',
          'Accept': 'application/json',
        },
      ),
    );
    final data = _asMap(response.data);
    final viewUp = data['view_up'];
    if (viewUp is! List || viewUp.isEmpty) {
      return MovieResponse(items: const []);
    }
    final firstBlock = viewUp.first;
    final html = firstBlock is List && firstBlock.length > 1
        ? firstBlock[1]?.toString() ?? ''
        : '';
    return parseFilteredHtml(html);
  }

  @override
  Future<MovieResponse> searchMovies(String keyword, {int page = 1}) async {
    final response = await _dio.get(
      '$_apiBaseUrl/films/search',
      queryParameters: {'keyword': keyword, 'page': page},
    );
    return MovieResponse.fromJson(_asMap(response.data));
  }

  @override
  Future<MovieDetail?> getMovieDetail(String slug) async {
    final response = await _dio.get('$_apiBaseUrl/film/$slug');
    return MovieDetailResponse.fromJson(_asMap(response.data)).movie;
  }

  MovieResponse parseFilteredHtml(String html) {
    final fragment = html_parser.parseFragment(html);
    final items = <Movie>[];

    for (final row in fragment.querySelectorAll('tr')) {
      final anchor = row.querySelector('a[href*="/phim/"]');
      if (anchor == null) continue;
      final slug = _slugFromHref(anchor.attributes['href'] ?? '');
      final name = (row.querySelector('.nc-movie-copy strong') ??
              row.querySelector('h3'))
          ?.text
          .trim() ??
          '';
      if (slug.isEmpty || name.isEmpty) continue;
      final originalName = (row.querySelector('.nc-movie-copy span') ??
              row.querySelector('h4'))
          ?.text
          .trim() ??
          '';
      final image = row.querySelector('img');
      final thumbnail =
          (image?.attributes['data-src'] ?? image?.attributes['src'] ?? '')
              .trim();
      final currentEpisode = (row.querySelector('.nc-status-badge') ??
              row.querySelector('td.status'))
          ?.text
          .trim() ??
          '';
      items.add(
        Movie(
          name: name,
          slug: slug,
          originalName: originalName,
          thumbUrl: thumbnail,
          posterUrl: thumbnail,
          currentEpisode: currentEpisode,
          quality: 'HD',
          language: '',
        ),
      );
    }

    if (items.isEmpty) {
      _appendLegacyCards(html, items);
    }

    final pageNumbers = RegExp(r'page=(\d+)')
        .allMatches(html)
        .map((match) => int.tryParse(match.group(1) ?? '') ?? 0)
        .where((page) => page > 0)
        .toList();
    final totalPage = pageNumbers.isEmpty
        ? 1
        : pageNumbers.reduce((left, right) => left > right ? left : right);
    return MovieResponse(items: items, totalPage: totalPage);
  }

  void _appendLegacyCards(String html, List<Movie> target) {
    final matches = RegExp(
      r'href="https?://[^/]+/phim/([^"?#]+)"[^>]*>\s*<h3[^>]*>([^<]+)</h3>\s*<h4[^>]*>([^<]*)',
    ).allMatches(html);
    final thumbnails = RegExp(r'data-src="(https?://[^"]+)"')
        .allMatches(html)
        .map((match) => match.group(1) ?? '')
        .toList();
    final episodes = RegExp(
      r'<td[^>]*class="[^"]*status[^"]*"[^>]*>([^<]+)</td>',
    ).allMatches(html).map((match) => match.group(1)?.trim() ?? '').toList();

    var index = 0;
    for (final match in matches) {
      final slug = match.group(1) ?? '';
      final name = match.group(2)?.trim() ?? '';
      if (slug.isEmpty || name.isEmpty) continue;
      final thumbnail = index < thumbnails.length ? thumbnails[index] : '';
      final episode = index < episodes.length ? episodes[index] : '';
      target.add(
        Movie(
          name: name,
          slug: slug,
          originalName: match.group(3)?.trim() ?? '',
          thumbUrl: thumbnail,
          posterUrl: thumbnail,
          currentEpisode: episode,
          quality: 'HD',
          language: '',
        ),
      );
      index++;
    }
  }

  String _slugFromHref(String href) {
    final uri = Uri.tryParse(href);
    final segments = uri?.pathSegments ?? const <String>[];
    final phimIndex = segments.indexOf('phim');
    return phimIndex >= 0 && phimIndex + 1 < segments.length
        ? segments[phimIndex + 1]
        : '';
  }

  Map<String, dynamic> _asMap(dynamic data) {
    if (data is Map<String, dynamic>) return data;
    if (data is Map) return Map<String, dynamic>.from(data);
    throw const FormatException('NguonC response is not a JSON object');
  }
}
