// lib/services/local_storage_service.dart
// SharedPreferences + JSON — thay thế Isar để tránh codegen conflict
import 'dart:async';
import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';
import '../models/favorite.dart';
import '../models/watch_history.dart';

class LocalStorageService {
  static const _favKey = 'favorites_v1';
  static const _histKey = 'watch_history_v1';
  static const _historyMetaRefreshPrefix = 'history_meta_refreshed_at_v1';

  // ─── Favorites ──────────────────────────────────────────────────────────────

  static Future<List<Favorite>> getFavorites(String userId) async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_favKey);
    if (raw == null) return [];
    final list = (jsonDecode(raw) as List)
        .map((e) => Favorite.fromJson(e as Map<String, dynamic>))
        .where((f) => f.userId == userId)
        .toList();
    list.sort((a, b) => b.savedAt.compareTo(a.savedAt));
    return list;
  }

  static Future<bool> isFavorite(
    String slug,
    String userId, {
    required String apiSource,
  }) async {
    final favs = await getFavorites(userId);
    return favs.any(
      (f) => f.slug == slug && f.apiSource == apiSource,
    );
  }

  static Future<bool> toggleFavorite(Favorite fav) async {
    final prefs = await SharedPreferences.getInstance();
    final all = await _getAllFavorites(prefs);
    final idx = all.indexWhere(
      (f) =>
          f.slug == fav.slug &&
          f.userId == fav.userId &&
          f.apiSource == fav.apiSource,
    );

    if (idx >= 0) {
      all.removeAt(idx);
      await _saveFavorites(prefs, all);
      return false; // removed
    } else {
      all.insert(0, fav);
      await _saveFavorites(prefs, all);
      return true; // added
    }
  }

  static Future<void> upsertFavorite(Favorite fav) async {
    final prefs = await SharedPreferences.getInstance();
    final all = await _getAllFavorites(prefs);
    all.removeWhere(
      (f) =>
          f.slug == fav.slug &&
          f.userId == fav.userId &&
          f.apiSource == fav.apiSource,
    );
    all.insert(0, fav);
    await _saveFavorites(prefs, all);
  }

  static Future<void> deleteFavorite(
    String slug,
    String userId, {
    required String apiSource,
  }) async {
    final prefs = await SharedPreferences.getInstance();
    final all = await _getAllFavorites(prefs);
    all.removeWhere(
      (f) =>
          f.slug == slug &&
          f.userId == userId &&
          f.apiSource == apiSource,
    );
    await _saveFavorites(prefs, all);
  }

  static Future<List<Favorite>> _getAllFavorites(SharedPreferences prefs) async {
    final raw = prefs.getString(_favKey);
    if (raw == null) return [];
    return (jsonDecode(raw) as List)
        .map((e) => Favorite.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  static Future<void> _saveFavorites(SharedPreferences prefs, List<Favorite> list) async {
    await prefs.setString(_favKey, jsonEncode(list.map((f) => f.toJson()).toList()));
  }

  // ─── Watch History ───────────────────────────────────────────────────────────

  static List<WatchHistory>? _historyCache;
  static Timer? _historyFlushTimer;
  static SharedPreferences? _prefs;

  static Future<SharedPreferences> _getPrefs() async {
    return _prefs ??= await SharedPreferences.getInstance();
  }

  static Future<List<WatchHistory>> getHistory(String userId, {int limit = 50}) async {
    final all = await _getAllHistory();
    final list = all.where((h) => h.userId == userId).toList();
    list.sort(
      (a, b) => b.effectiveWatchedAt.compareTo(a.effectiveWatchedAt),
    );
    return list.take(limit).toList();
  }

  static Future<void> upsertHistory(WatchHistory entry) async {
    await upsertHistoryEntries([entry]);
  }

  static Future<void> upsertHistoryEntries(List<WatchHistory> entries) async {
    if (entries.isEmpty) return;
    final all = await _getAllHistory();
    for (final entry in entries) {
      bool matches(WatchHistory candidate) =>
          candidate.slug == entry.slug &&
          WatchHistory.canonicalApiSource(
                candidate.apiSource,
                embedUrl: candidate.embedUrl,
              ) ==
              WatchHistory.canonicalApiSource(
                entry.apiSource,
                embedUrl: entry.embedUrl,
              ) &&
          candidate.userId == entry.userId &&
          candidate.matchesEpisode(
            name: entry.episodeName,
            embedUrl: entry.embedUrl,
          );

      WatchHistory? newestStored;
      for (final candidate in all.where(matches)) {
        final isNewer = newestStored == null ||
            candidate.effectiveWatchedAt.isAfter(
              newestStored.effectiveWatchedAt,
            );
        final winsTie = newestStored != null &&
            candidate.effectiveWatchedAt.isAtSameMomentAs(
              newestStored.effectiveWatchedAt,
            ) &&
            newestStored.localActivityAt == null &&
            candidate.localActivityAt != null;
        if (isNewer || winsTie) {
          newestStored = candidate;
        }
      }
      // Async Supabase responses may complete out of order. Never let an old
      // response replace a newer local progress revision.
      final storedIsNewer = newestStored != null &&
          newestStored.effectiveWatchedAt.isAfter(entry.effectiveWatchedAt);
      final storedWinsTie = newestStored != null &&
          newestStored.effectiveWatchedAt.isAtSameMomentAs(
            entry.effectiveWatchedAt,
          ) &&
          newestStored.localActivityAt != null &&
          entry.localActivityAt == null;
      if (storedIsNewer || storedWinsTie) {
        continue;
      }

      all.removeWhere(matches);
      all.add(entry);
    }
    all.sort(
      (a, b) => b.effectiveWatchedAt.compareTo(a.effectiveWatchedAt),
    );
    // Limit to 200 total entries
    if (all.length > 200) all.removeRange(200, all.length);
    _scheduleFlush();
  }

  static Future<void> deleteHistory(
    String slug,
    String apiSource,
    String userId, {
    String? episodeName,
  }) async {
    final all = await _getAllHistory();
    bool matches(WatchHistory history) =>
        history.slug == slug &&
        WatchHistory.canonicalApiSource(
              history.apiSource,
              embedUrl: history.embedUrl,
            ) ==
            WatchHistory.canonicalApiSource(apiSource) &&
        history.userId == userId &&
        (episodeName == null || history.episodeName == episodeName);
    final removed = all.where(matches).toList();
    all.removeWhere(matches);
    await _removeResumePositions(removed);
    await flushHistoryNow();
  }

  static Future<void> clearUserHistory(String userId) async {
    final all = await _getAllHistory();
    all.removeWhere((history) => history.userId == userId);
    // Resume keys predate user-scoped history and contain no user id. Clearing
    // all watch history on this device must also remove orphaned legacy keys.
    await _clearAllResumePositions();
    await flushHistoryNow();
  }

  static Future<void> _removeResumePositions(
    Iterable<WatchHistory> history,
  ) async {
    final baseKeys = <String>{};
    for (final entry in history) {
      final embedUrl = entry.embedUrl.trim();
      if (embedUrl.isEmpty) continue;
      baseKeys.add('pos_$embedUrl');
      final hash = Uri.tryParse(embedUrl)?.queryParameters['hash']?.trim();
      if (hash != null && hash.isNotEmpty) baseKeys.add('pos_$hash');
    }

    final prefs = await _getPrefs();
    for (final key in baseKeys) {
      await prefs.remove(key);
      await prefs.remove('${key}_total');
      await prefs.remove('${key}_saved_at');
    }
  }

  static Future<void> _clearAllResumePositions() async {
    final prefs = await _getPrefs();
    final resumeKeys = prefs.getKeys().where((key) => key.startsWith('pos_'));
    for (final key in resumeKeys.toList()) {
      await prefs.remove(key);
    }
  }

  static Future<List<WatchHistory>> _getAllHistory() async {
    if (_historyCache != null) return _historyCache!;
    final prefs = await _getPrefs();
    final raw = prefs.getString(_histKey);
    if (raw == null) {
      _historyCache = [];
      return _historyCache!;
    }
    _historyCache = (jsonDecode(raw) as List)
        .map((e) => WatchHistory.fromJson(e as Map<String, dynamic>))
        .toList();
    return _historyCache!;
  }

  static void _scheduleFlush() {
    _historyFlushTimer?.cancel();
    _historyFlushTimer = Timer(const Duration(seconds: 2), flushHistoryNow);
  }

  static Future<void> flushHistoryNow() async {
    _historyFlushTimer?.cancel();
    final cache = _historyCache;
    if (cache == null) return;
    final prefs = await _getPrefs();
    await prefs.setString(
      _histKey,
      jsonEncode(cache.map((h) => h.toJson()).toList()),
    );
  }

  // ─── History metadata refresh TTL ──────────────────────────────────────────

  static Future<DateTime?> getHistoryMetadataRefreshTime(String key) async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString('$_historyMetaRefreshPrefix:$key');
    if (raw == null) return null;
    return DateTime.tryParse(raw);
  }

  static Future<void> setHistoryMetadataRefreshTime(String key, DateTime value) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(
      '$_historyMetaRefreshPrefix:$key',
      value.toIso8601String(),
    );
  }

  // ─── Migration: Guest → Logged in user ────────────────────────────────────

  static Future<void> migrateGuestData(String newUserId) async {
    final prefs = await SharedPreferences.getInstance();

    // Migrate favorites
    final favs = await _getAllFavorites(prefs);
    final migrated = favs.map((f) => f.userId == 'guest' ? f.copyWith(userId: newUserId) : f).toList();
    await _saveFavorites(prefs, migrated);

    // Migrate history
    final hist = await _getAllHistory();
    final migratedH = hist.map((h) => h.userId == 'guest' ? h.copyWith(userId: newUserId) : h).toList();
    _historyCache = migratedH;
    _scheduleFlush();
  }
}
