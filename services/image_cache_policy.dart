import 'dart:ui' show FlutterView, PlatformDispatcher;

import 'package:flutter/foundation.dart';
import 'package:flutter/painting.dart';

enum ImageCacheDeviceClass { compact, tablet, wideTvLike }

class ImageCachePolicy {
  final ImageCacheDeviceClass deviceClass;
  final int maximumSize;
  final int maximumSizeBytes;

  const ImageCachePolicy({
    required this.deviceClass,
    required this.maximumSize,
    required this.maximumSizeBytes,
  });

  static const _mb = 1024 * 1024;

  static ImageCachePolicy fromStartupView([FlutterView? view]) {
    final views = PlatformDispatcher.instance.views;
    final resolvedView = view ?? (views.isEmpty ? null : views.first);
    if (resolvedView == null) {
      return const ImageCachePolicy(
        deviceClass: ImageCacheDeviceClass.compact,
        maximumSize: 70,
        maximumSizeBytes: 56 * _mb,
      );
    }

    final logicalSize = resolvedView.physicalSize / resolvedView.devicePixelRatio;
    final width = logicalSize.width;
    final shortestSide = logicalSize.shortestSide;

    // Conservative until Phase 8 adds true Android TV capability detection.
    if (width >= 1200 && shortestSide >= 600) {
      return const ImageCachePolicy(
        deviceClass: ImageCacheDeviceClass.wideTvLike,
        maximumSize: 50,
        maximumSizeBytes: 40 * _mb,
      );
    }

    if (shortestSide >= 600) {
      return const ImageCachePolicy(
        deviceClass: ImageCacheDeviceClass.tablet,
        maximumSize: 90,
        maximumSizeBytes: 72 * _mb,
      );
    }

    return const ImageCachePolicy(
      deviceClass: ImageCacheDeviceClass.compact,
      maximumSize: 70,
      maximumSizeBytes: 56 * _mb,
    );
  }

  void apply() {
    final cache = PaintingBinding.instance.imageCache;
    cache.maximumSize = maximumSize;
    cache.maximumSizeBytes = maximumSizeBytes;

    if (kDebugMode) {
      debugPrint(
        'Image cache policy: $deviceClass, '
        'items=$maximumSize, bytes=${maximumSizeBytes ~/ _mb}MB',
      );
    }
  }
}
