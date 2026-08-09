import 'dart:async';
import 'package:supabase_flutter/supabase_flutter.dart';

class TvSession {
  final String code;
  final String webUrl;
  final DateTime expiresAt;

  TvSession({required this.code, required this.webUrl, required this.expiresAt});
}

class QrAuthService {
  static SupabaseClient get _client => Supabase.instance.client;

  static const String _netlifyUrl = 'https://homeflixvntv.netlify.app';

  /// TV App calls this to create a new QR session (calls edge function)
  static Future<TvSession> createTvSession() async {
    final res = await _client.functions.invoke('create-tv-session', method: HttpMethod.post);

    if (res.status != 200) {
      throw Exception('Failed to create TV session');
    }

    final data = res.data as Map<String, dynamic>;
    final code = data['code'] as String;
    final webUrl = '$_netlifyUrl/tv-auth?code=$code';

    return TvSession(
      code: code,
      webUrl: webUrl,
      expiresAt: DateTime.now().add(const Duration(minutes: 5)),
    );
  }

  /// TV App polls this every 3 seconds to check status
  /// Đọc thẳng từ bảng tv_auth_sessions (SELECT cho all, không cần Edge Function)
  static Future<bool> pollTvSession(String code) async {
    final res = await _client
        .from('tv_auth_sessions')
        .select('status, access_token, refresh_token, expires_at')
        .eq('code', code)
        .maybeSingle();

    // Session không tồn tại hoặc đã bị xóa
    if (res == null) {
      throw Exception('Session không tồn tại hoặc đã hết hạn.');
    }

    // Kiểm tra hết hạn
    final expiresAtStr = res['expires_at'] as String?;
    if (expiresAtStr != null) {
      final expiresAt = DateTime.tryParse(expiresAtStr);
      if (expiresAt != null && DateTime.now().isAfter(expiresAt)) {
        throw Exception('Session expired.');
      }
    }

    if (res['status'] == 'authenticated') {
      final accessToken = res['access_token'] as String?;
      final refreshToken = res['refresh_token'] as String?;

      if (refreshToken == null || accessToken == null) {
        throw Exception('Token không hợp lệ, vui lòng thử lại.');
      }

      // Đăng nhập vào TV bằng token từ Web (Chỉ dùng refreshToken để lấy session mới)
      await _client.auth.setSession(refreshToken);

      return true;
    }

    return false; // still pending
  }
}

