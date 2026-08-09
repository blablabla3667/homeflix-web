import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

class AppErrorReporter {
  static bool _installed = false;
  static bool _reporting = false;

  static void install() {
    if (_installed) return;
    _installed = true;

    final previousFlutterHandler = FlutterError.onError;
    FlutterError.onError = (details) {
      if (previousFlutterHandler != null) {
        previousFlutterHandler(details);
      } else {
        FlutterError.presentError(details);
      }

      unawaited(
        report(
          source: 'flutter',
          error: details.exception,
          stack: details.stack,
          context: {
            'library': details.library,
            'context': details.context?.toDescription(),
          },
        ),
      );
    };

    final previousPlatformHandler = PlatformDispatcher.instance.onError;
    PlatformDispatcher.instance.onError = (error, stack) {
      unawaited(
        report(
          source: 'platform',
          error: error,
          stack: stack,
        ),
      );
      return previousPlatformHandler?.call(error, stack) ?? false;
    };
  }

  static Future<void> report({
    required String source,
    required Object error,
    StackTrace? stack,
    String level = 'error',
    Map<String, Object?> context = const {},
  }) async {
    if (_reporting) return;
    _reporting = true;

    try {
      await Supabase.instance.client.functions.invoke(
        'app-error-logs',
        body: {
          'level': level,
          'source': source,
          'message': error.toString(),
          'error': error.toString(),
          'stack': stack?.toString(),
          'platform': defaultTargetPlatform.name,
          'context': {
            ...context,
            'locale': PlatformDispatcher.instance.locale.toLanguageTag(),
          },
        },
      );
    } catch (_) {
      // Never let telemetry create another app error.
    } finally {
      _reporting = false;
    }
  }
}
