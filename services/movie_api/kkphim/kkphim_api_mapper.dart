import '../../../models/movie.dart';
import '../../../models/movie_detail.dart';

class KkPhimApiMapper {
  static const _fallbackImageDomain =
      'https://phimapi.com/uploads/movies';

  static MovieResponse mapLegacyList(Map<String, dynamic> response) {
    _requireSuccess(response);
    final rawItems = response['items'];
    if (rawItems is! List) {
      throw const FormatException('KKPhim list response is missing items');
    }
    final pagination = response['pagination'];
    final imageDomain =
        response['pathImage']?.toString().trim().isNotEmpty == true
        ? response['pathImage'].toString()
        : _fallbackImageDomain;
    return MovieResponse(
      items: _mapMovies(rawItems, imageDomain),
      totalPage: _readTotalPages(pagination),
    );
  }

  static MovieResponse mapV1List(Map<String, dynamic> response) {
    final status = response['status']?.toString().toLowerCase();
    if (status != 'success' && status != 'true') {
      throw FormatException(
        response['message']?.toString() ??
            response['msg']?.toString() ??
            'KKPhim request failed',
      );
    }
    final rawData = response['data'];
    if (rawData is! Map || rawData['items'] is! List) {
      throw const FormatException('KKPhim v1 response is missing data.items');
    }
    final domain =
        rawData['APP_DOMAIN_CDN_IMAGE']?.toString().trim().isNotEmpty == true
        ? rawData['APP_DOMAIN_CDN_IMAGE'].toString()
        : _fallbackImageDomain;
    final params = rawData['params'];
    final pagination = params is Map ? params['pagination'] : null;
    return MovieResponse(
      items: _mapMovies(rawData['items'] as List, domain),
      totalPage: _readTotalPages(pagination),
    );
  }

  static MovieDetail mapDetail(Map<String, dynamic> response) {
    _requireSuccess(response);
    final rawMovie = response['movie'];
    if (rawMovie is! Map) {
      throw const FormatException('KKPhim detail response is missing movie');
    }
    final movie = Map<String, dynamic>.from(rawMovie);
    final rawServers = response['episodes'] is List
        ? response['episodes'] as List
        : const [];
    final servers = rawServers.whereType<Map>().map((rawServer) {
      final server = Map<String, dynamic>.from(rawServer);
      final rawItems = server['server_data'] is List
          ? server['server_data'] as List
          : const [];
      return EpisodeServer(
        serverName: server['server_name']?.toString() ?? '',
        items: rawItems.whereType<Map>().map((rawItem) {
          final item = Map<String, dynamic>.from(rawItem);
          final m3u8 = item['link_m3u8']?.toString().trim() ?? '';
          final embed = item['link_embed']?.toString().trim() ?? '';
          return EpisodeItem(
            name: item['name']?.toString() ?? '',
            slug: item['slug']?.toString() ?? '',
            embed: m3u8.isNotEmpty ? m3u8 : embed,
          );
        }).toList(),
      );
    }).toList();

    return MovieDetail(
      name: movie['name']?.toString() ?? '',
      slug: movie['slug']?.toString() ?? '',
      originalName: movie['origin_name']?.toString() ?? '',
      // KKPhim names the vertical 2:3 cover `poster_url` and the horizontal
      // 16:9 backdrop `thumb_url`. The app's internal convention is opposite:
      // thumbUrl is portrait, posterUrl is landscape.
      thumbUrl: _resolveFirst(movie['poster_url'], movie['thumb_url']),
      posterUrl: _resolveFirst(movie['thumb_url'], movie['poster_url']),
      description:
          movie['content']?.toString() ??
          movie['description']?.toString() ??
          '',
      totalEpisodes: movie['episode_total'],
      currentEpisode: movie['episode_current']?.toString() ?? '',
      time: movie['time']?.toString() ?? '',
      quality: movie['quality']?.toString() ?? '',
      language: movie['lang']?.toString() ?? '',
      director: _joinValues(movie['director']),
      casts: _joinValues(movie['actor']),
      episodes: servers,
    );
  }

  static String resolveImage(dynamic value, [String? domain]) {
    final path = value?.toString().trim() ?? '';
    if (path.isEmpty) return '';
    final uri = Uri.tryParse(path);
    if (uri != null && uri.hasScheme && uri.host.isNotEmpty) return path;
    final base = (domain?.trim().isNotEmpty == true
            ? domain!
            : _fallbackImageDomain)
        .replaceFirst(RegExp(r'/+$'), '');
    return '$base/${path.replaceFirst(RegExp(r'^/+'), '')}';
  }

  static List<Movie> _mapMovies(List rawItems, String imageDomain) {
    return rawItems.whereType<Map>().map((raw) {
      final item = Map<String, dynamic>.from(raw);
      return Movie(
        name: item['name']?.toString() ?? '',
        slug: item['slug']?.toString() ?? '',
        originalName: item['origin_name']?.toString() ?? '',
        thumbUrl: _resolveFirst(
          item['poster_url'],
          item['thumb_url'],
          imageDomain,
        ),
        posterUrl: _resolveFirst(
          item['thumb_url'],
          item['poster_url'],
          imageDomain,
        ),
        currentEpisode: item['episode_current']?.toString() ?? '',
        quality: item['quality']?.toString() ?? '',
        language: item['lang']?.toString() ?? '',
        type: item['type']?.toString() ?? '',
      );
    }).toList();
  }

  static int _readTotalPages(dynamic pagination) {
    if (pagination is! Map) return 1;
    final explicit = _toInt(pagination['totalPages']);
    if (explicit != null && explicit > 0) return explicit;
    final totalItems = _toInt(pagination['totalItems']);
    final perPage = _toInt(pagination['totalItemsPerPage']) ?? 24;
    return totalItems != null && perPage > 0
        ? (totalItems / perPage).ceil()
        : 1;
  }

  static String _resolveFirst(
    dynamic preferred,
    dynamic fallback, [
    String? domain,
  ]) {
    final preferredPath = preferred?.toString().trim() ?? '';
    return resolveImage(
      preferredPath.isNotEmpty ? preferredPath : fallback,
      domain,
    );
  }

  static void _requireSuccess(Map<String, dynamic> response) {
    final status = response['status'];
    if (status == true || status?.toString().toLowerCase() == 'success') {
      return;
    }
    throw FormatException(
      response['msg']?.toString() ??
          response['message']?.toString() ??
          'KKPhim request failed',
    );
  }

  static int? _toInt(dynamic value) =>
      value is int ? value : int.tryParse(value?.toString() ?? '');

  static String _joinValues(dynamic value) {
    if (value is List) {
      return value.map((item) => item.toString()).join(', ');
    }
    return value?.toString() ?? '';
  }
}
