import 'package:shared_preferences/shared_preferences.dart';

class PlayerPreferenceMigration {
  const PlayerPreferenceMigration._();

  static const storageKey = 'preferred_player_engine_v1';

  static Future<void> run() async {
    final preferences = await SharedPreferences.getInstance();
    final legacyValue = preferences.getString(storageKey)?.toLowerCase();
    if (legacyValue == 'media_kit' ||
        legacyValue == 'libvlc' ||
        legacyValue == 'lib_vlc') {
      await preferences.setString(storageKey, 'media3');
    }
  }
}
