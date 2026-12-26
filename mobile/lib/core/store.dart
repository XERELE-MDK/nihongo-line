import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';

import 'content.dart';
import 'engine.dart';

final store = Store();

/// The PC answered, but said no.
class Refused implements Exception {
  final String message;
  final int status;
  Refused(this.message, this.status);
  @override
  String toString() => message;
}

class Unreachable implements Exception {
  @override
  String toString() => 'PC injoignable. Vérifiez qu’il est allumé et sur le même Wi-Fi.';
}

/// Settings, progress and exchanges with the PC. The engine keeps the journal; this is the last picture of it.
class Store extends ChangeNotifier {
  static const defaults = <String, Object?>{
    'level': 'N5', 'furi': 'smart', 'furiWas': 'smart', 'romaji': true, 'theme': 'auto', 'palette': 'shu', 'cards': 'mix', //
    'typing': true, 'rate': 1.0, 'server': '', 'token': '', 'user': '', 'cursor': 0, 'epoch': 0, 'examDate': '',
    'welcomed': false, 'lastSync': 0,
  };
  Map<String, dynamic> _s = {...defaults};

  String get level => _s['level'];
  String get furi => _s['furi'];
  bool get romaji => _s['romaji'];
  String get theme => _s['theme'];
  String get palette => _s['palette'];
  String get cardsMode => _s['cards'];
  bool get typing => _s['typing'];
  double get rate => (_s['rate'] as num).toDouble();
  String get server => _s['server'];
  String get token => _s['token'];
  String get user => _s['user'];
  String get examDate => _s['examDate'];
  bool get welcomed => _s['welcomed'];
  int get lastSync => _s['lastSync'];
  bool get imported => _s['imported'] == true;
  dynamic setting(String k) => _s[k];

  /// Days until the next review, reviews, lapses.
  final cards = <String, List<int>>{};
  final done = <String>{};
  Set<String> favs = {};
  List<String> misses = [], due = [];
  final exams = <Map<String, dynamic>>[];
  int today = 0, days = 0, streak = 0, pending = 0, strong = 0;

  /// Seconds spent in immersion sessions.
  int heard = 0;
  List<int> week = List.filled(7, 0);

  /// The PC no longer knows this device, which keeps its progress and the name of its profile.
  bool get cutOff => token.isEmpty && user.isNotEmpty;

  /// The level cards open on: a kana beginner starts with N5.
  String get cardLevel => level == 'K' ? 'N5' : level;

  void start(Map<String, dynamic> settings, Map<String, dynamic> state) {
    _s = {...defaults, ...settings};
    // The engine reads some settings too: it must know the ones never changed.
    if (settings['level'] == null) Engine.call('set', {'p': _s});
    _read(state);
  }

  void _figures(Map<String, dynamic> x) {
    favs = {for (final k in x['favs']) k as String};
    misses = [for (final k in x['misses']) if (D.byKey.containsKey(k)) k as String];
    due = [for (final k in x['due']) if (D.byKey.containsKey(k)) k as String];
    today = x['today'];
    days = x['days'];
    streak = x['streak'];
    pending = x['pending'];
    strong = x['strong'];
    heard = x['heard'];
    week = [for (final n in x['week']) n as int];
  }

  void _read(Map<String, dynamic> x) {
    cards
      ..clear()
      ..addAll({for (final MapEntry(:key, :value) in (x['cards'] as Map<String, dynamic>).entries) key: [for (final n in value) n as int]});
    done
      ..clear()
      ..addAll([for (final s in x['done']) s as String]);
    exams
      ..clear()
      ..addAll([for (final e in x['exams']) e as Map<String, dynamic>]);
    _figures(x);
  }

  /// Reads everything again: after a sync, or when the day changed while the app was asleep.
  void refresh() {
    _read(Engine.call('state'));
    notifyListeners();
  }

  void set(Map<String, Object?> p) {
    _s.addAll(p);
    Engine.call('set', {'p': p});
    notifyListeners();
  }

  void repaint() => notifyListeners();

  Timer? _later;
  void _logged(dynamic x) {
    final p = x['patch'];
    if (p['card'] case final List c) cards[c[0]] = [for (final n in c[1]) n as int];
    if (p['done'] case final String s) done.add(s);
    if (p['exam'] case final Map<String, dynamic> e) exams.add(e);
    _figures(x);
    notifyListeners();
    _later?.cancel();
    if (token.isNotEmpty) _later = Timer(const Duration(seconds: 4), () => sync().ignore());
  }

  void log(Map<String, Object?> e) => _logged(Engine.call('log', {'e': e}));
  void review(String c, int g) => log({'k': 'r', 'c': c, 'g': g});

  /// Answer outside the schedule: it only moves the card when the card was due anyway.
  void practise(String c, bool ok) => _logged(Engine.call('practise', {'c': c, 'ok': ok}));
  void favourite(String c, bool on) => log({'k': 'f', 'c': c, 'on': on ? 1 : 0});
  void finish(String mark, {int? seconds}) => log({'k': 's', 's': mark, 'n': ?seconds});

  bool knows(Item x) => cards.containsKey(x.key);
  int known(Iterable<Item> xs) => xs.where(knows).length;
  bool stepDone(Deck d, int step) => done.contains(d.mark(step));
  int? nextStep(Deck d) => [1, 2, 3].where((s) => !stepDone(d, s)).firstOrNull;

  /// The next series of a kind: one already begun first.
  ({Deck d, int step})? next(String kind, [String of = '']) {
    final x = Engine.call('next', {'kind': kind, 'of': of});
    return x == null ? null : (d: D.deck(kind, x['id'])!, step: x['step']);
  }

  // ---------- talking to the PC
  final HttpClient _http = HttpClient()..connectionTimeout = const Duration(seconds: 4);
  Future<Map<String, dynamic>> _post(String server, String path, Object body, String token) async {
    int status;
    String text;
    try {
      final q = await _http.postUrl(Uri.parse(server + path));
      q.followRedirects = false;
      q.headers.contentType = ContentType.json;
      if (token.isNotEmpty) q.headers.set('authorization', 'Bearer $token');
      final b = utf8.encode(jsonEncode(body));
      q.contentLength = b.length;
      q.add(b);
      final r = await q.close().timeout(const Duration(seconds: 20));
      status = r.statusCode;
      text = await utf8.decodeStream(r).timeout(const Duration(seconds: 20));
    } on Exception {
      throw Unreachable();
    }
    final Map<String, dynamic> j;
    try {
      j = jsonDecode(text) as Map<String, dynamic>;
    } catch (_) {
      throw Unreachable();
    }
    if (status != 200) throw Refused(j['error'] as String? ?? 'Le PC a refusé la demande.', status);
    return j;
  }

  Future<void>? _running;
  Future<void> sync() => _running ??= _sync().whenComplete(() => _running = null);
  Future<void> _sync() async {
    var changed = false;
    try {
      for (var more = true; more;) {
        final out = Engine.call('outgoing');
        if (out == null) return;
        final Map<String, dynamic> r;
        try {
          r = await _post(server, '/api/sync', out['body'], out['token']);
        } on Refused catch (e) {
          // Unknown to the PC, for example since a backup was put back: the progress stays here until the next sign-in.
          if (e.status == 401 && token == out['token']) set({'token': ''});
          rethrow;
        }
        changed = true;
        more = Engine.call('incoming', {'token': out['token'], 'sent': out['body']['events'], 'r': r});
      }
    } finally {
      if (changed) {
        _s.addAll(Engine.call('settings'));
        refresh();
      }
    }
  }

  /// Attach this device to a profile. What was studied before signing in is kept and sent.
  Future<void> signIn(String mode, String name, String pin, String server) async {
    final r = await _post(server, '/api/$mode', {'name': name, 'pin': pin}, '');
    Engine.call('resend');
    set({'token': r['token'], 'user': r['name'], 'cursor': 0, 'server': server});
    await sync();
  }

  Future<void> signOut() async {
    if (pending > 0) await sync();
    if (pending > 0) throw Unreachable();
    Engine.call('clear');
    _s.addAll({'token': '', 'user': '', 'cursor': 0, 'lastSync': 0});
    refresh();
  }
}

String pl(int n, String one, [String? many]) => '$n ${n > 1 ? many ?? '${one}s' : one}';

/// 2652 gives « 2 652 ».
String num3(int n) => '$n'.replaceAllMapped(RegExp(r'(?<=\d)(?=(\d{3})+$)'), (_) => '\u202f');
String capital(String s) => s.isEmpty ? s : s[0].toUpperCase() + s.substring(1);
String lower(String s) => s.isEmpty ? s : s[0].toLowerCase() + s.substring(1);
const _months = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
String dayMonth(DateTime d) => '${d.day} ${_months[d.month - 1]}';
const weekdays = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'];

/// 1 gives « 1 j », 45 gives « 2 mois ».
String interval(int d) => d == 0 ? '10 min' : d < 31 ? '$d j' : d < 365 ? '${(d / 30).round()} mois' : '${(d / 365).toStringAsFixed(1).replaceAll('.', ',')} an${d >= 730 ? 's' : ''}';
