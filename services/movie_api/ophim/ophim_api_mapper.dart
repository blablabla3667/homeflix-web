import '../../../models/movie.dart';
import '../../../models/movie_detail.dart';

class OPhimApiMapper {
  static MovieResponse mapList(Map<String, dynamic> response) {
    final data = response['data'];
    if (data is! Map || data['items'] is! List) {
      return MovieResponse(items: const []);
    }

    var imageDomain =
        data['APP_DOMAIN_CDN_IMAGE']?.toString().trim() ??
        'https://img.ophim.live/uploads/movies';
    if (!imageDomain.contains('/uploads/movies')) {
      imageDomain = '$imageDomain/uploads/movies';
    }

    final items = (data['items'] as List)
        .whereType<Map>()
        .map(
          (raw) => Map<String, dynamic>.from(raw),
        )
        .map(
          (item) => Movie(
            name: item['name']?.toString() ?? '',
            slug: item['slug']?.toString() ?? '',
            originalName: item['origin_name']?.toString() ?? '',
            thumbUrl: resolveImage(item['thumb_url'], imageDomain),
            posterUrl: resolveImage(item['poster_url'], imageDomain),
            currentEpisode: item['episode_current']?.toString() ?? '',
            quality: item['quality']?.toString() ?? '',
            language: item['lang']?.toString() ?? '',
            type: item['type']?.toString() ?? '',
          ),
        )
        .toList();

    final pagination = data['params'] is Map
        ? (data['params'] as Map)['pagination']
        : null;
    final totalItems = _toInt(
      pagination is Map ? pagination['totalItems'] : null,
    );
    final perPage =
        _toInt(
          pagination is Map ? pagination['totalItemsPerPage'] : null,
        ) ??
        24;
    final totalPages = totalItems != null && perPage > 0
        ? (totalItems / perPage).ceil()
        : 1;

    return MovieResponse(items: items, totalPage: totalPages);
  }

  static MovieDetail mapDetail(Map<String, dynamic> response) {
    final rawMovie = response['movie'];
    if (rawMovie is! Map) {
      throw const FormatException('OPhim detail response is missing movie');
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
          return EpisodeItem(
            name: item['name']?.toString() ?? '',
            slug: item['slug']?.toString() ?? '',
            embed: m3u8.isNotEmpty
                ? m3u8
                : item['link_embed']?.toString() ?? '',
          );
        }).toList(),
      );
    }).toList();

    return MovieDetail(
      name: movie['name']?.toString() ?? '',
      slug: movie['slug']?.toString() ?? '',
      originalName: movie['origin_name']?.toString() ?? '',
      thumbUrl: resolveImage(
        movie['thumb_url'],
        'https://img.ophim.live/uploads/movies',
      ),
      posterUrl: resolveImage(
        movie['poster_url'],
        'https://img.ophim.live/uploads/movies',
      ),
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

  static String resolveImage(dynamic value, String domain) {
    final path = value?.toString().trim() ?? '';
    if (path.isEmpty) return '';
    final uri = Uri.tryParse(path);
    if (uri != null && uri.hasScheme && uri.host.isNotEmpty) return path;
    return '${domain.replaceFirst(RegExp(r'/+$'), '')}/'
        '${path.replaceFirst(RegExp(r'^/+'), '')}';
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
