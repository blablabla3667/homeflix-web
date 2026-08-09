import 'package:shared_preferences/shared_preferences.dart';

import '../models/api_source.dart';
import '../models/app_settings.dart';

class AppSettingsService {
  const AppSettingsService._();

  static const _defaultSourceKey = 'settings.default_source.v1';
  static const _autoPlayNextKey = 'settings.auto_play_next.v1';
  static const _askBeforeResumeKey = 'settings.ask_before_resume.v1';
  static const _keepScreenAwakeKey = 'settings.keep_screen_awake.v1';
  static const _blurBottomNavigationKey = 'settings.blur_bottom_nav.v1';

  static Future<AppSettings> load() async {
    final prefs = await SharedPreferences.getInstance();
    return AppSettings(
      defaultSource: apiSourceFromString(
        prefs.getString(_defaultSourceKey),
      ),
      autoPlayNextEpisode: prefs.getBool(_autoPlayNextKey) ?? true,
      askBeforeResume: prefs.getBool(_askBeforeResumeKey) ?? true,
      keepScreenAwake: prefs.getBool(_keepScreenAwakeKey) ?? true,
      blurBottomNavigation: prefs.getBool(_blurBottomNavigationKey) ?? true,
    );
  }

  static Future<void> save(AppSettings settings) async {
    final prefs = await SharedPreferences.getInstance();
    await Future.wait([
      prefs.setString(_defaultSourceKey, settings.defaultSource.storageKey),
      prefs.setBool(_autoPlayNextKey, settings.autoPlayNextEpisode),
      prefs.setBool(_askBeforeResumeKey, settings.askBeforeResume),
      prefs.setBool(_keepScreenAwakeKey, settings.keepScreenAwake),
      prefs.setBool(_blurBottomNavigationKey, settings.blurBottomNavigation),
    ]);
  }

  static Future<void> saveDefaultSource(ApiSource source) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_defaultSourceKey, source.storageKey);
  }
}
