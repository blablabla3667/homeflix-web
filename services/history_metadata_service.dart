import 'dart:async';
import 'dart:ui' as ui;

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../models/watch_history.dart';
import '../providers/movie_provider.dart';
import 'api_service.dart';
import 'app_error_reporter.dart';
import 'local_storage_service.dart';

class HistoryMetadata {
  final String name;
  final String posterUrl;
  final String backdropUrl;

  const HistoryMetadata({
    required this.name,
    required this.posterUrl,
    required this.backdropUrl,
  });
}

class _HistoryCovers {
  const _HistoryCovers({this.posterUrl, this.backdropUrl});

  final String? posterUrl;
  final String? backdropUrl;
}

enum _HistoryImageShape { portrait, landscape, neutral }

class HistoryMetadataService {
  HistoryMetadataService({
    this.ttl = const Duration(hours: 12),
    this.maxEntries = 20,
    this.maxConcurrent = 3,
  });

  final Duration ttl;
  final int maxEntries;
  final int maxConcurrent;
  final Map<String, Future<HistoryMetadata?>> _inFlight = {};

  Future<Map<String, HistoryMetadata>> refreshLatest({
    required List<WatchHistory> history,
    required String userId,
    required bool syncRemote,
    required bool Function() isStillValid,
  }) async {
    final entriesByKey = <String, WatchHistory>{};
    for (final entry in history) {
      final source = apiSourceFromString(entry.apiSource);
      final key = 'covers-v4:${source.storageKey}:${entry.slug}';
      entriesByKey.putIfAbsent(key, () => entry);
      if (entriesByKey.length >= maxEntries) break;
    }

    final keys = <String>[];
    final now = DateTime.now();
    for (final key in entriesByKey.keys) {
      final entry = entriesByKey[key]!;
      final hasLocalArtwork =
          WatchHistory.isLocalArtworkReference(entry.posterUrl) ||
          WatchHistory.isLocalArtworkReference(entry.backdropUrl);
      final refreshedAt =
          await LocalStorageService.getHistoryMetadataRefreshTime(key);
      if (!hasLocalArtwork &&
          refreshedAt != null &&
          now.difference(refreshedAt) < ttl) {
        continue;
      }
      keys.add(key);
    }

    if (keys.isEmpty || !isStillValid()) return {};

    final results = <String, HistoryMetadata>{};
    var cursor = 0;

    Future<void> worker() async {
      while (cursor < keys.length && isStillValid()) {
        final index = cursor++;
        final key = keys[index];
        final entry = entriesByKey[key]!;
        final result = await _refreshOne(
          key: key,
          entry: entry,
          userId: userId,
          syncRemote: syncRemote,
          isStillValid: isStillValid,
        );
        if (result != null) results[key] = result;
      }
    }

    final workerCount = keys.length < maxConcurrent
        ? keys.length
        : maxConcurrent;
    await Future.wait([for (var i = 0; i < workerCount; i++) worker()]);
    return results;
  }

  Future<HistoryMetadata?> _refreshOne({
    required String key,
    required WatchHistory entry,
    required String userId,
    required bool syncRemote,
    required bool Function() isStillValid,
  }) {
    final existing = _inFlight[key];
    if (existing != null) return existing;

    final future = _doRefreshOne(
      key: key,
      entry: entry,
      userId: userId,
      syncRemote: syncRemote,
      isStillValid: isStillValid,
    );
    _inFlight[key] = future;
    return future.whenComplete(() => _inFlight.remove(key));
  }

  Future<HistoryMetadata?> _doRefreshOne({
    required String key,
    required WatchHistory entry,
    required String userId,
    required bool syncRemote,
    required bool Function() isStillValid,
  }) async {
    final source = apiSourceFromString(entry.apiSource);
    try {
      final movie = await ApiService(source: source).getMovieDetail(entry.slug);
      if (!isStillValid()) return null;

      final covers = await _resolveCovers([
        movie?.thumbUrl ?? '',
        movie?.posterUrl ?? '',
        entry.posterUrl,
        entry.backdropUrl,
      ]);
      final refreshedName = movie != null && movie.name.isNotEmpty
          ? movie.name
          : entry.name;
      final metadata = HistoryMetadata(
        name: refreshedName,
        posterUrl: covers.posterUrl ?? entry.portraitPosterUrl,
        backdropUrl: covers.backdropUrl ?? entry.landscapePosterUrl,
      );

      await LocalStorageService.setHistoryMetadataRefreshTime(
        key,
        DateTime.now(),
      );

      final hasChanged =
          metadata.name != entry.name ||
          metadata.posterUrl != entry.posterUrl ||
          metadata.backdropUrl != entry.backdropUrl;
      if (!isStillValid()) return null;

      if (syncRemote) {
        try {
          await Supabase.instance.client
              .from('watch_history')
              .update({
                if (metadata.name.isNotEmpty) 'name': metadata.name,
                if (metadata.posterUrl.isNotEmpty)
                  'poster_url': metadata.posterUrl,
                if (metadata.backdropUrl.isNotEmpty)
                  'backdrop_url': metadata.backdropUrl,
              })
              .eq('user_id', userId)
              .eq('slug', entry.slug)
              .eq('api_source', source.storageKey);
        } catch (error, stackTrace) {
          debugPrint('HISTORY METADATA REMOTE UPDATE ERROR [$key]: $error');
          unawaited(
            AppErrorReporter.report(
              source: 'history_metadata.remote_update',
              error: error,
              stack: stackTrace,
              level: 'warning',
              context: {
                'key': key,
                'userId': userId,
                'slug': entry.slug,
                'apiSource': source.storageKey,
              },
            ),
          );
        }
      }

      if (!hasChanged) return null;
      return metadata;
    } catch (error, stackTrace) {
      await LocalStorageService.setHistoryMetadataRefreshTime(
        key,
        DateTime.now(),
      );
      debugPrint('HISTORY METADATA REFRESH ERROR [$key]: $error');
      unawaited(
        AppErrorReporter.report(
          source: 'history_metadata.refresh',
          error: error,
          stack: stackTrace,
          level: 'warning',
          context: {
            'key': key,
            'userId': userId,
            'slug': entry.slug,
            'apiSource': source.storageKey,
          },
        ),
      );
      return null;
    }
  }

  Future<_HistoryCovers> _resolveCovers(List<String> candidates) async {
    final checked = <String>{};
    final dio = Dio(
      BaseOptions(
        connectTimeout: const Duration(seconds: 3),
        receiveTimeout: const Duration(seconds: 3),
        validateStatus: (status) => status != null && status < 500,
      ),
    );

    String? firstValidImage;
    String? portraitImage;
    String? landscapeImage;
    for (final value in candidates) {
      final url = value.trim();
      final uri = Uri.tryParse(url);
      if (url.isEmpty ||
          !checked.add(url) ||
          uri == null ||
          !uri.hasScheme ||
          uri.host.isEmpty) {
        continue;
      }
      try {
        final response = await dio.get<List<int>>(
          url,
          options: Options(responseType: ResponseType.bytes),
        );
        final contentType = response.headers.value('content-type');
        if ((response.statusCode ?? 500) < 400 &&
            contentType?.toLowerCase().startsWith('image/') == true) {
          final bytes = response.data;
          if (bytes == null) continue;
          final shape = await _imageShape(bytes);
          if (shape == null) continue;
          firstValidImage ??= url;
          switch (shape) {
            case _HistoryImageShape.portrait:
              portraitImage ??= url;
            case _HistoryImageShape.landscape:
              landscapeImage ??= url;
            case _HistoryImageShape.neutral:
              break;
          }
          if (portraitImage != null && landscapeImage != null) break;
        }
      } catch (_) {
        // Try the next cover. Invalid images should not replace a good poster.
      }
    }
    return _HistoryCovers(
      posterUrl: portraitImage ?? firstValidImage,
      backdropUrl: landscapeImage ?? firstValidImage,
    );
  }

  Future<_HistoryImageShape?> _imageShape(List<int> bytes) async {
    ui.ImmutableBuffer? buffer;
    ui.ImageDescriptor? descriptor;
    try {
      buffer = await ui.ImmutableBuffer.fromUint8List(
        Uint8List.fromList(bytes),
      );
      descriptor = await ui.ImageDescriptor.encoded(buffer);
      if (descriptor.height >= descriptor.width * 1.12) {
        return _HistoryImageShape.portrait;
      }
      if (descriptor.width >= descriptor.height * 1.12) {
        return _HistoryImageShape.landscape;
      }
      return _HistoryImageShape.neutral;
    } catch (_) {
      return null;
    } finally {
      descriptor?.dispose();
      buffer?.dispose();
    }
  }
}
