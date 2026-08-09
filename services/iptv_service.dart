import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import '../models/iptv_channel.dart';

class IptvService {
  static Future<List<IptvChannel>> fetchAndParse(String url) async {
    final response = await http.get(Uri.parse(url));
    if (response.statusCode == 200) {
      final body = utf8.decode(response.bodyBytes, allowMalformed: true);
      
      // Auto-detect JSON format
      if (body.trim().startsWith('{') || body.trim().startsWith('[')) {
        final List<IptvChannel> channels = [];
        try {
          final decoded = jsonDecode(body);
          await _extractJsonChannels(decoded, 'Khác', channels, {});
        } catch (e) {
          debugPrint('Error parsing JSON IPTV: $e');
        }
        return channels;
      }
      
      return compute(_parseM3u, body);
    } else {
      throw Exception('Failed to load playlist (Status Code: ${response.statusCode})');
    }
  }

  static Future<void> _extractJsonChannels(dynamic node, String currentGroup, List<IptvChannel> channels, Set<String> fetchedUrls) async {
    if (node is Map<String, dynamic>) {
      // Check for remote_data
      if (node['remote_data'] != null && node['remote_data']['enable'] == true && node['remote_data']['url'] != null) {
        final remoteUrl = node['remote_data']['url'].toString();
        if (!fetchedUrls.contains(remoteUrl)) {
          fetchedUrls.add(remoteUrl);
          try {
            final response = await http.get(Uri.parse(remoteUrl));
            if (response.statusCode == 200) {
              final remoteBody = utf8.decode(response.bodyBytes, allowMalformed: true);
              final remoteDecoded = jsonDecode(remoteBody);
              // Pass down node['name'] if available so we know the group name
              final nextGroup = node['name'] ?? currentGroup;
              await _extractJsonChannels(remoteDecoded, nextGroup, channels, fetchedUrls);
            }
          } catch (_) {}
        }
      }

      String groupName = currentGroup;
      if (node.containsKey('group_name')) {
        groupName = node['group_name'] ?? currentGroup;
      } else if (node.containsKey('name') && (node.containsKey('categories') || node.containsKey('stations') || node.containsKey('groups') || node.containsKey('channels'))) {
        groupName = node['name'] ?? currentGroup;
      }

      // Is it a channel/station?
      if (node.containsKey('stream_links') && node['stream_links'] is List) {
        final name = node['name'] ?? 'Unknown';
        final logo = node['image'] is Map ? node['image']['url'] : null;
        String? url;
        final links = node['stream_links'] as List;
        if (links.isNotEmpty) {
          url = links.first['url'];
        }
        
        if (url != null) {
          channels.add(IptvChannel(
            name: name,
            url: url,
            logo: logo,
            group: currentGroup, // use currentGroup passed down to the station
            tvgId: node['id'],
          ));
        }
      }

      for (final key in node.keys) {
        if (key == 'remote_data') continue;
        await _extractJsonChannels(node[key], groupName, channels, fetchedUrls);
      }
    } else if (node is List) {
      for (final item in node) {
        await _extractJsonChannels(item, currentGroup, channels, fetchedUrls);
      }
    }
  }

  static List<IptvChannel> _parseM3u(String body) {
    final lines = body.split('\n');
    final List<IptvChannel> channels = [];

    String? currentName;
    String? currentLogo;
    String? currentGroup;
    String? currentTvgId;
    String? currentUserAgent;
    bool skipNext = false;

    for (var line in lines) {
      line = line.trim();
      if (line.isEmpty) continue;

      if (line.startsWith('#KODIPROP')) {
        skipNext = true;
        continue;
      }

      if (line.startsWith('#EXTVLCOPT:http-user-agent=')) {
        currentUserAgent = line.substring(27).trim();
        continue;
      }

      if (line.startsWith('#EXTINF:')) {
        skipNext = false; // reset for new entry

        // Parse attributes
        final tvgLogoMatch = RegExp(r'tvg-logo="([^"]+)"').firstMatch(line);
        final tvgIdMatch = RegExp(r'tvg-id="([^"]+)"').firstMatch(line);
        final groupTitleMatch = RegExp(r'group-title="([^"]+)"').firstMatch(line);

        currentLogo = tvgLogoMatch?.group(1);
        currentTvgId = tvgIdMatch?.group(1);
        currentGroup = groupTitleMatch?.group(1);

        // Extract name after the last comma
        final commaIndex = line.lastIndexOf(',');
        if (commaIndex != -1) {
          currentName = line.substring(commaIndex + 1).trim();
        } else {
          currentName = 'Unknown Channel';
        }
        continue;
      }

      // If it's a URL (doesn't start with #)
      if (!line.startsWith('#') && line.isNotEmpty) {
        if (!skipNext && currentName != null) {
          channels.add(IptvChannel(
            name: currentName,
            url: line,
            logo: currentLogo,
            group: currentGroup ?? 'Khác',
            tvgId: currentTvgId,
            userAgent: currentUserAgent,
          ));
        }

        // Reset state for the next channel
        currentName = null;
        currentLogo = null;
        currentGroup = null;
        currentTvgId = null;
        currentUserAgent = null;
        skipNext = false;
      }
    }

    return channels;
  }
}
