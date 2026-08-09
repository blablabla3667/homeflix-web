// lib/services/auth_service.dart
import 'package:supabase_flutter/supabase_flutter.dart';
import '../models/user_model.dart';

class AuthException implements Exception {
  final String message;
  AuthException(this.message);
  @override
  String toString() => message;
}

class AuthService {
  static SupabaseClient get _client => Supabase.instance.client;

  // ─── Auth State ─────────────────────────────────────────────────────────────

  static AppUser? get currentUser {
    final u = _client.auth.currentUser;
    if (u == null) return null;
    return AppUser(
      id: u.id,
      email: u.email ?? '',
      displayName: u.userMetadata?['display_name'] as String? ?? 'Người dùng',
      avatarUrl: u.userMetadata?['avatar_url'] as String? ?? '',
      tier: u.userMetadata?['tier'] as String? ?? 'free',
      createdAt: DateTime.tryParse(u.createdAt) ?? DateTime.now(),
    );
  }

  static bool get isLoggedIn => _client.auth.currentUser != null;

  static Stream<AppUser?> get authStateChanges {
    return _client.auth.onAuthStateChange.map((event) {
      final u = event.session?.user;
      if (u == null) return null;
      return AppUser(
        id: u.id,
        email: u.email ?? '',
        displayName: u.userMetadata?['display_name'] as String? ?? 'Người dùng',
        avatarUrl: u.userMetadata?['avatar_url'] as String? ?? '',
        tier: u.userMetadata?['tier'] as String? ?? 'free',
        createdAt: DateTime.tryParse(u.createdAt) ?? DateTime.now(),
      );
    });
  }

  // ─── Sign Up ─────────────────────────────────────────────────────────────────

  static Future<AppUser> signUp({
    required String email,
    required String password,
    required String displayName,
  }) async {
    try {
      final res = await _client.auth.signUp(
        email: email.trim(),
        password: password,
        data: {'display_name': displayName.trim(), 'tier': 'free'},
      );
      if (res.user == null) {
        throw AuthException('Đăng ký thất bại. Vui lòng thử lại.');
      }
      
      // Đăng ký thành công, thử đăng nhập luôn nếu session chưa có
      if (res.session == null) {
        try {
          await _client.auth.signInWithPassword(
            email: email.trim(),
            password: password,
          );
        } on AuthApiException catch (e) {
          if (e.message.toLowerCase().contains('email not confirmed')) {
            throw AuthException('Vui lòng kiểm tra email để kích hoạt tài khoản.');
          }
        } catch (_) {}
      }
      return AppUser(
        id: res.user!.id,
        email: res.user!.email ?? email,
        displayName: displayName,
        tier: 'free',
        createdAt: DateTime.now(),
      );
    } on AuthException {
      rethrow;
    } on AuthApiException catch (e) {
      throw AuthException(_mapError(e.message));
    } catch (e) {
      throw AuthException('Lỗi kết nối. Kiểm tra mạng và thử lại.');
    }
  }

  // ─── Sign In ─────────────────────────────────────────────────────────────────

  static Future<AppUser> signIn({
    required String email,
    required String password,
  }) async {
    try {
      final res = await _client.auth.signInWithPassword(
        email: email.trim(),
        password: password,
      );
      if (res.user == null) {
        throw AuthException('Đăng nhập thất bại. Kiểm tra lại email và mật khẩu.');
      }
      return AppUser(
        id: res.user!.id,
        email: res.user!.email ?? email,
        displayName: res.user!.userMetadata?['display_name'] as String? ?? 'Người dùng',
        avatarUrl: res.user!.userMetadata?['avatar_url'] as String? ?? '',
        tier: res.user!.userMetadata?['tier'] as String? ?? 'free',
        createdAt: DateTime.tryParse(res.user!.createdAt) ?? DateTime.now(),
      );
    } on AuthException {
      rethrow;
    } on AuthApiException catch (e) {
      throw AuthException(_mapError(e.message));
    } catch (e) {
      throw AuthException('Lỗi kết nối. Kiểm tra mạng và thử lại.');
    }
  }

  // ─── Sign Out ────────────────────────────────────────────────────────────────

  static Future<void> signOut() async {
    try {
      await _client.auth.signOut();
    } catch (_) {}
  }

  // ─── Reset Password ──────────────────────────────────────────────────────────

  static Future<void> resetPassword(String email) async {
    try {
      await _client.auth.resetPasswordForEmail(email.trim());
    } on AuthApiException catch (e) {
      throw AuthException(_mapError(e.message));
    } catch (e) {
      throw AuthException('Lỗi kết nối. Kiểm tra mạng và thử lại.');
    }
  }

  // ─── Update Display Name ─────────────────────────────────────────────────────

  static Future<void> updateDisplayName(String name) async {
    await _client.auth.updateUser(
      UserAttributes(data: {'display_name': name.trim()}),
    );
  }

  static Future<AppUser> updateProfile({
    required String displayName,
    required String avatarUrl,
  }) async {
    try {
      final current = _client.auth.currentUser;
      if (current == null) {
        throw AuthException('Bạn cần đăng nhập để chỉnh sửa hồ sơ.');
      }
      final res = await _client.auth.updateUser(
        UserAttributes(
          data: {
            'display_name': displayName.trim(),
            'avatar_url': avatarUrl.trim(),
          },
        ),
      );
      final user = res.user ?? _client.auth.currentUser;
      if (user == null) {
        throw AuthException('Không thể cập nhật hồ sơ. Vui lòng thử lại.');
      }
      return AppUser(
        id: user.id,
        email: user.email ?? '',
        displayName:
            user.userMetadata?['display_name'] as String? ?? displayName.trim(),
        avatarUrl: user.userMetadata?['avatar_url'] as String? ?? avatarUrl.trim(),
        tier: user.userMetadata?['tier'] as String? ?? 'free',
        createdAt: DateTime.tryParse(user.createdAt) ?? DateTime.now(),
      );
    } on AuthException {
      rethrow;
    } on AuthApiException catch (e) {
      throw AuthException(_mapError(e.message));
    } catch (_) {
      throw AuthException('Lỗi kết nối. Kiểm tra mạng và thử lại.');
    }
  }

  // ─── Error Mapping (English → Vietnamese) ───────────────────────────────────

  static String _mapError(String msg) {
    final m = msg.toLowerCase();
    if (m.contains('invalid login')) return 'Email hoặc mật khẩu không đúng.';
    if (m.contains('email not confirmed')) return 'Vui lòng xác nhận email trước khi đăng nhập.';
    if (m.contains('already registered') || m.contains('already exists')) return 'Email này đã được đăng ký.';
    if (m.contains('weak password')) return 'Mật khẩu quá yếu. Hãy dùng ít nhất 8 ký tự.';
    if (m.contains('rate limit')) return 'Quá nhiều yêu cầu. Vui lòng thử lại sau.';
    if (m.contains('network')) return 'Lỗi kết nối mạng.';
    return 'Đã có lỗi xảy ra. Vui lòng thử lại.';
  }

  // ─── Validation ──────────────────────────────────────────────────────────────

  static String? validateEmail(String? email) {
    if (email == null || email.trim().isEmpty) return 'Vui lòng nhập email.';
    final re = RegExp(r'^[\w\.-]+@[\w\.-]+\.\w{2,}$');
    if (!re.hasMatch(email.trim())) return 'Email không hợp lệ.';
    return null;
  }

  static String? validatePassword(String? pw) {
    if (pw == null || pw.isEmpty) return 'Vui lòng nhập mật khẩu.';
    if (pw.length < 8) return 'Mật khẩu tối thiểu 8 ký tự.';
    if (!pw.contains(RegExp(r'[0-9]'))) return 'Mật khẩu cần có ít nhất 1 số.';
    if (!pw.contains(RegExp(r'[A-Z]'))) return 'Mật khẩu cần có ít nhất 1 chữ hoa.';
    return null;
  }

  static String? validateDisplayName(String? name) {
    if (name == null || name.trim().isEmpty) return 'Vui lòng nhập tên hiển thị.';
    if (name.trim().length < 2) return 'Tên tối thiểu 2 ký tự.';
    if (name.trim().length > 30) return 'Tên tối đa 30 ký tự.';
    return null;
  }
}
