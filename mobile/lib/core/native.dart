import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/services.dart';

import '../ui/toast.dart';
import 'content.dart';
import 'store.dart';

/// Loudness over time, silence trimmed, and length in seconds.
typedef Loudness = ({List<double> e, double sec});

/// What only the phone can do: voices, microphone, speech recognition, other apps. See MainActivity.kt.
class Native {
  static const _c = MethodChannel('line.nihongo/native');

  /// False on the desktop, where the app runs for development: no sound, no microphone.
  static final bool phone = Platform.isAndroid;

  static Future<T?> _ask<T>(String m, [Object? args]) async {
    if (!phone) return null;
    try {
      return await _c.invokeMethod<T>(m, args);
    } on PlatformException catch (e) {
      throw NativeError(e.message ?? 'Ce téléphone a refusé la demande.');
    }
  }

  static Future<String> filesDir() async => await _ask<String>('filesDir') ?? (Directory('${Platform.environment['NIHONGO_HOME']}/$pid')..createSync(recursive: true)).path;
  static Future<Uint8List> asset(String path) async =>
      await _ask<Uint8List>('asset', path) ?? await File('${Platform.environment['NIHONGO_PUBLIC']}/$path').readAsBytes();

  /// Each of these ends with its voice, and says whether it was heard to the end.
  static Future<bool> playFile(String a, double rate) async =>
      phone ? await _ask<bool>('play', {'a': a, 'rate': rate}) ?? false : await Future.delayed(const Duration(milliseconds: 600), () => true);
  static Future<bool> speak(String text, double rate) async => await _ask<bool>('speak', {'text': text, 'rate': rate}) ?? true;
  static Future<void> stop() => _ask('stop');

  /// Keeps the screen on while a session plays by itself.
  static Future<void> awake(bool on) => _ask('awake', on);
  static Future<void> openVideo(String url) => _ask('openVideo', url);
  static Future<void> openVoiceSettings() => _ask('voiceSettings');
  static Future<void> askMic() => _ask('askMic');
  static Future<List<String>> listen() async => (await _ask<List<Object?>>('listen') ?? []).cast<String>();
  static Future<void> record() => _ask('record');
  static Future<Loudness> stopRecord() async => _loudness(await _ask<Map<Object?, Object?>>('stopRecord'));
  static Future<Loudness> loudness(String a) async => _loudness(await _ask<Map<Object?, Object?>>('loudness', a));
  static Future<void> playMine() => _ask<bool>('playMine');
  static Loudness _loudness(Map<Object?, Object?>? m) =>
      (e: ((m?['e'] ?? const <double>[]) as List).cast<double>(), sec: (m?['sec'] as double?) ?? 0);

  /// Settings and journal of the former app, kept in its web page. Null when there was none.
  static Future<Map<String, dynamic>?> formerApp() async {
    final s = await _ask<String>('formerApp');
    return s == null ? null : jsonDecode(s) as Map<String, dynamic>;
  }

  /// Asks the local network which PC runs the server.
  static Future<String?> discover() async {
    final s = await RawDatagramSocket.bind(InternetAddress.anyIPv4, 0);
    s.broadcastEnabled = true;
    final found = Completer<String?>();
    s.listen((_) {
      final d = s.receive();
      if (d == null || found.isCompleted) return;
      final m = RegExp(r'^nihongo-line!(\d{2,5})$').firstMatch(utf8.decode(d.data, allowMalformed: true));
      if (m != null) found.complete('http://${d.address.address}:${m[1]}');
    }, onError: (_) {});
    final to = {InternetAddress('255.255.255.255')};
    // Some routers drop the general address: ask each /24 the phone belongs to as well.
    for (final n in await NetworkInterface.list(type: InternetAddressType.IPv4)) {
      for (final a in n.addresses) {
        final r = a.rawAddress;
        to.add(InternetAddress('${r[0]}.${r[1]}.${r[2]}.255'));
      }
    }
    for (var i = 0; i < 5 && !found.isCompleted; i++) {
      for (final a in to) {
        try {
          s.send(utf8.encode('nihongo-line?'), a, 5858);
        } on SocketException catch (_) {
          // This network does not broadcast: the next one may.
        }
      }
      await Future.any([found.future, Future<void>.delayed(const Duration(milliseconds: 700))]);
    }
    if (!found.isCompleted) found.complete(null);
    s.close();
    return found.future;
  }
}

class NativeError implements Exception {
  final String message;
  NativeError(this.message);
  @override
  String toString() => message;
}

/// Plays one voice at a time: the recorded one, or the phone's Japanese voice when there is no recording.
class Voice {
  static int _turn = 0;
  static bool has(String? a) => a != null && D.audio.contains(a);

  /// What was asked for last, so that tests can hear it too.
  static String last = '';
  static void stop() {
    _turn++;
    Native.stop().ignore();
  }

  /// Ends with the voice. Returns false when it was not heard to the end: another one took its place, or a call came.
  static Future<bool> play(String? a, String text, [double? rate]) async {
    final me = ++_turn, speed = rate ?? store.rate;
    last = a ?? text;
    var whole = true;
    try {
      if (has(a)) {
        whole = await Native.playFile(a!, speed);
      } else if (text.isNotEmpty) {
        whole = await Native.speak(plain(text), speed);
      }
    } on NativeError catch (e) {
      if (me == _turn) toast(e.message);
      return false;
    }
    return whole && me == _turn;
  }
}
