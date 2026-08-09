import 'package:dio/dio.dart';

class HlsStream {
  final String resolution;
  final int bandwidth;
  final String url;

  HlsStream({
    required this.resolution,
    required this.bandwidth,
    required this.url,
  });
}

class HlsParserService {
  /// Fetches an M3U8 file and extracts available qualities.
  static Future<List<HlsStream>> getAvailableQualities(String m3u8Url, {Map<String, String>? headers}) async {
    try {
      final dio = Dio(BaseOptions(
        headers: headers ?? {},
        sendTimeout: const Duration(seconds: 5),
        receiveTimeout: const Duration(seconds: 5),
      ));
      // Try to get headers first to avoid downloading large MP4 files
      final headRes = await dio.head(m3u8Url);
      final contentType = headRes.headers.value('content-type') ?? '';
      if (contentType.contains('video/mp4') || contentType.contains('application/mp4')) {
        return [HlsStream(resolution: 'MP4', bandwidth: -1, url: m3u8Url)];
      }

      final res = await dio.get(
        m3u8Url,
        options: Options(
          headers: {'Range': 'bytes=0-102400'}, // Only fetch first 100KB max
          responseType: ResponseType.plain,
        ),
      );
      final content = res.data.toString();
      
      if (!content.trimLeft().startsWith('#EXTM3U')) {
        // It's not an M3U8 file! Likely an MP4 disguised as M3U8.
        return [HlsStream(resolution: 'MP4', bandwidth: -1, url: m3u8Url)];
      }

      final lines = content.split('\n');

      final streams = <HlsStream>[];
      int currentBandwidth = 0;
      String currentResolution = '';

      for (var line in lines) {
        final t = line.trim();
        if (t.isEmpty) continue;

        if (t.startsWith('#EXT-X-STREAM-INF')) {
          // Parse bandwidth
          final bwMatch = RegExp(r'BANDWIDTH=(\d+)').firstMatch(t);
          if (bwMatch != null) {
            currentBandwidth = int.tryParse(bwMatch.group(1)!) ?? 0;
          }

          // Parse resolution
          final resMatch = RegExp(r'RESOLUTION=(\d+x\d+)').firstMatch(t);
          if (resMatch != null) {
            final resStr = resMatch.group(1)!;
            final parts = resStr.split('x');
            if (parts.length == 2) {
              currentResolution = '${parts[1]}p'; // e.g. 1080p
            }
          }
        } else if (!t.startsWith('#')) {
          // This is a URL line following an EXT-X-STREAM-INF
          if (currentBandwidth > 0) {
            String streamUrl = t;
            if (!streamUrl.startsWith('http')) {
              streamUrl = Uri.parse(m3u8Url).resolve(streamUrl).toString();
            }
            
            // If resolution wasn't explicitly set, try to guess from bandwidth or name
            if (currentResolution.isEmpty) {
              if (currentBandwidth > 2000000) {
                currentResolution = '1080p';
              } else if (currentBandwidth > 1000000) {
                currentResolution = '720p';
              } else if (currentBandwidth > 500000) {
                currentResolution = '480p';
              } else {
                currentResolution = '360p';
              }
            }

            streams.add(HlsStream(
              resolution: currentResolution,
              bandwidth: currentBandwidth,
              url: streamUrl,
            ));

            // Reset for next
            currentBandwidth = 0;
            currentResolution = '';
          }
        }
      }

      // If no streams found, it means it's a chunklist or invalid master.
      // We return the original url as 'Auto'
      if (streams.isEmpty) {
        return [HlsStream(resolution: 'Tự động', bandwidth: 0, url: m3u8Url)];
      }

      // Sort streams by bandwidth descending (highest quality first)
      streams.sort((a, b) => b.bandwidth.compareTo(a.bandwidth));
      
      // Add 'Auto' option that uses the master playlist itself
      streams.insert(0, HlsStream(resolution: 'Tự động', bandwidth: -1, url: m3u8Url));

      return streams;
    } catch (e) {
      // Fallback on error
      return [HlsStream(resolution: 'Tự động', bandwidth: 0, url: m3u8Url)];
    }
  }
}
