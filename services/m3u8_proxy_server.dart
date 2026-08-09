import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';

import '../utils/m3u8_decrypter.dart';

class M3u8ProxyServer {
  HttpServer? _localServer;
  String _m3u8Content = '';

  int get port => _localServer?.port ?? 0;

  bool get isRunning => _localServer != null;

  /// Starts the local HTTP proxy server.
  Future<void> startServer([String initialContent = '']) async {
    _m3u8Content = initialContent;
    if (_localServer != null) return; // Server already running

    try {
      _localServer = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
      debugPrint('Local M3U8 server started on port ${_localServer!.port}');
      _localServer!.listen((HttpRequest request) async {
        final path = request.uri.path;
        if (path.startsWith('/proxy')) {
          await _handleProxyRequest(request);
        } else if (path.startsWith('/local/')) {
          await _handleLocalFile(request);
        } else {
          // Serve the main initial content (e.g. /playlist.m3u8)
          request.response
            ..headers.contentType = ContentType.parse('application/vnd.apple.mpegurl')
            ..headers.add('Access-Control-Allow-Origin', '*')
            ..write(_m3u8Content)
            ..close();
        }
      });
    } catch (e) {
      debugPrint('Failed to start local M3U8 server: $e');
    }
  }

  /// Handles requests to proxy individual chunklists or segments
  Future<void> _handleProxyRequest(HttpRequest request) async {
    final url64 = request.uri.queryParameters['url'];
    if (url64 == null || url64.isEmpty) {
      request.response.statusCode = 400;
      request.response.close();
      return;
    }

    final url = utf8.decode(base64Url.decode(url64));
    try {
      final uri = Uri.parse(url);
      final dio = Dio();
      final res = await dio.get(
        url,
        options: Options(
          responseType: ResponseType.plain,
          headers: {
            'Referer': '${uri.scheme}://${uri.host}/',
            'Origin': '${uri.scheme}://${uri.host}',
            'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          },
        ),
      );
      String chunkContent = res.data.toString();
      final chunkUri = Uri.parse(url);
      
      chunkContent = _rewritePlaylist(chunkContent, chunkUri);

      request.response
        ..headers.contentType = ContentType.parse('application/vnd.apple.mpegurl')
        ..headers.add('Access-Control-Allow-Origin', '*')
        ..write(chunkContent)
        ..close();
    } catch (e) {
      request.response.statusCode = 500;
      request.response.close();
    }
  }

  /// Handles requests to serve local files from the filesystem
  Future<void> _handleLocalFile(HttpRequest request) async {
    try {
      final pathSegments = request.uri.pathSegments;
      if (pathSegments.length < 3) {
        request.response.statusCode = 400;
        request.response.close();
        return;
      }
      
      // /local/<base64_dir>/<filename>
      final dir64 = pathSegments[1];
      final fileName = pathSegments.sublist(2).join('/');
      final dirPath = utf8.decode(base64Url.decode(dir64));
      
      final file = File('$dirPath/$fileName');
      if (!await file.exists()) {
        request.response.statusCode = 404;
        request.response.close();
        return;
      }
      
      if (fileName.endsWith('.m3u8')) {
        request.response.headers.contentType = ContentType.parse('application/vnd.apple.mpegurl');
      } else if (fileName.endsWith('.ts')) {
        request.response.headers.contentType = ContentType.parse('video/mp2t');
      }
      request.response.headers.add('Access-Control-Allow-Origin', '*');
      
      // Pipe the file directly to the response
      await file.openRead().pipe(request.response);
    } catch (e) {
      request.response.statusCode = 500;
      request.response.close();
    }
  }

  /// Returns a URL that proxies a local file through this server
  String getLocalFileUrl(String filePath) {
    final file = File(filePath);
    final dir = file.parent.path;
    final name = file.uri.pathSegments.last;
    final dir64 = base64UrlEncode(utf8.encode(dir));
    return 'http://127.0.0.1:$port/local/$dir64/$name';
  }

  /// Rewrites the M3U8 content to sanitize and point nested playlists to this proxy
  String _rewritePlaylist(String data, Uri baseUri) {
    // Sanitize chunklist
    String content = M3U8Decrypter.sanitizeTimeline(data);

    final isMaster = !content.contains('#EXTINF');
    final isMediaPlaylist = !isMaster;

    if (isMediaPlaylist && !content.contains('#EXT-X-PLAYLIST-TYPE:VOD')) {
      content = content.replaceFirst(
        '#EXTM3U',
        '#EXTM3U\n#EXT-X-PLAYLIST-TYPE:VOD',
      );
    }

    final lines = content.split('\n');
    final rewritten = <String>[];

    for (var line in lines) {
      final t = line.trim();
      if (t.isEmpty) continue;
      if (t.startsWith('#')) {
        rewritten.add(_rewriteTagUri(line, baseUri));
      } else {
        final absoluteUrl = t.startsWith('http') ? t : baseUri.resolve(t).toString();
        if (isMaster || absoluteUrl.contains('.m3u8')) {
          final encoded = base64UrlEncode(utf8.encode(absoluteUrl));
          // If server is not running, we cannot rewrite proxy URL. 
          // But this method is called within proxy request handler, so server is running.
          rewritten.add('http://127.0.0.1:$port/proxy/chunklist.m3u8?url=$encoded');
        } else {
          rewritten.add(absoluteUrl);
        }
      }
    }

    String finalM3u8 = rewritten.join('\n');
    if (isMediaPlaylist && !finalM3u8.contains('#EXT-X-ENDLIST')) {
      finalM3u8 += '\n#EXT-X-ENDLIST';
    }

    return finalM3u8;
  }

  String _rewriteTagUri(String line, Uri baseUri) {
    final match = RegExp(r'URI="([^"]+)"').firstMatch(line);
    final source = match?.group(1);
    if (source == null ||
        source.startsWith('data:') ||
        source.startsWith('skd:')) {
      return line;
    }

    final absoluteUrl = baseUri.resolve(source).toString();
    final upper = line.toUpperCase();
    if (upper.startsWith('#EXT-X-MEDIA') ||
        upper.startsWith('#EXT-X-I-FRAME-STREAM-INF')) {
      final encoded = base64UrlEncode(utf8.encode(absoluteUrl));
      return line.replaceFirst(
        source,
        'http://127.0.0.1:$port/proxy/chunklist.m3u8?url=$encoded',
      );
    }
    return line.replaceFirst(source, absoluteUrl);
  }

  /// Fetches an initial M3U8, sanitizes it, and rewrites URLs to use this proxy.
  /// Automatically starts the proxy server if it is not running.
  Future<String> interceptAndSanitize(String m3u8Url) async {
    try {
      final uri = Uri.parse(m3u8Url);
      final dio = Dio();
      final response = await dio.get(
        m3u8Url,
        options: Options(
          responseType: ResponseType.plain,
          headers: {
            'Referer': '${uri.scheme}://${uri.host}/',
            'Origin': '${uri.scheme}://${uri.host}',
            'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          },
        ),
      );

      String data = response.data.toString();
      
      // We must start the server before rewriting so we have a port
      if (!isRunning) {
        await startServer();
      }

      return _rewritePlaylist(data, uri);
    } catch (e) {
      debugPrint('M3u8ProxyServer intercept error: $e');
      return '';
    }
  }

  /// Updates the root content being served at /playlist.m3u8
  void updateRootContent(String content) {
    _m3u8Content = content;
  }

  void dispose() {
    _localServer?.close(force: true);
    _localServer = null;
  }
}
