import 'dart:convert';
import 'dart:typed_data';

import 'engine.dart';

const levels = ['N5', 'N4', 'N3', 'N2', 'N1'];
const lines = ['K', ...levels];
String lineName(String l) => l == 'K' ? 'Kana' : l;
const partNames = {'a': 'Kana', 'w': 'Vocabulaire', 'k': 'Kanji', 'g': 'Grammaire'};

/// Furigana notation: 漢字[かんじ].
final ruby = RegExp(r'((?:[一-龯々〆ヶ]|か(?=月\[))+)\[([^\]]+)\]');
String plain(String s) => s.replaceAllMapped(ruby, (m) => m[1]!).replaceAll(RegExp(r'[*]|</?u>'), '');
String readings(String s) => s.replaceAllMapped(ruby, (m) => m[2]!).replaceAll(RegExp(r'[*]|</?u>'), '');
String firstOf(String s) => s.split(', ').first;

/// « (mon) épouse, femme » gives « épouse ».
String firstMeaning(String fr) => fr.replaceAll(RegExp(r'\([^)]*\)'), '').split(RegExp('[,;]')).first.trim();

/// Anything that can be reviewed. The first letter of its key tells which kind it is.
sealed class Item {
  String get key;

  /// What a list shows for it, and what it means.
  String get face;
  String get gloss;

  /// Line it belongs to.
  String get line;

  /// Its own voice, with the text to say when there is no recording.
  (String, String)? get voice => null;
}

class Word extends Item {
  final int id, l;
  final String jp, kana, ro, fr, a;
  final bool en;

  /// The word in a sentence, between asterisks, its meaning and its voice.
  final List<String>? ex;
  @override
  final String key;
  Word(this.id, this.jp, this.kana, this.ro, this.fr, this.l, this.a, this.en, this.ex, this.key);
  @override
  String get face => jp;
  @override
  String get gloss => fr;
  @override
  String get line => 'N$l';
  @override
  (String, String) get voice => (a, kana);

  /// Furigana over each kanji: 食べ物, たべもの gives 食[た]べ物[もの].
  late final String ruby = _ruby();
  String _ruby() {
    if (jp == kana) return jp;
    final parts = RegExp('[一-龯々〆ヶ]+|[^一-龯々〆ヶ]+').allMatches(jp).map((m) => m[0]!).toList();
    bool kanji(String p) => RegExp('^[一-龯々〆ヶ]').hasMatch(p);
    final m = RegExp('^${parts.map((p) => kanji(p) ? '(.+?)' : RegExp.escape(p)).join()}\$').firstMatch(kana);
    if (m == null) return jp;
    var i = 0;
    return parts.map((p) => kanji(p) ? '$p[${m[++i]}]' : p).join();
  }
}

class Kana extends Item {
  final String c, ro, a;
  final List<List<String>> s;
  Kana(this.c, this.ro, this.a, this.s);
  bool get katakana => c.compareTo('゠') >= 0;
  @override
  String get key => 'a:$c';
  @override
  String get face => c;
  @override
  String get gloss => ro;
  @override
  String get line => 'K';
  @override
  (String, String) get voice => (a, c);
}

typedef Example = ({String j, String f, String a});

class Grammar extends Item {
  final String id, t, p, x;
  final int l;
  final List<Example> e;
  Grammar(this.id, this.l, this.t, this.p, this.x, this.e);
  @override
  String get key => 'g:$id';
  @override
  String get face => t;
  @override
  String get gloss => p;
  @override
  String get line => 'N$l';
}

class Kanji extends Item {
  final String c, fr;
  final int l;
  final List<String> s, on, kun;
  final List<int> w;

  /// The meaning is only known in English.
  final bool en;
  Kanji(this.c, this.l, this.fr, this.s, this.on, this.kun, this.w, this.en);
  @override
  String get key => 'k:$c';
  @override
  String get face => c;
  @override
  String get gloss => fr;
  @override
  String get line => 'N$l';
}

class Expr extends Item {
  final String j, jp, kana, ro, fr, a, pol, sit;
  final String? n;

  /// Usual reply and its meaning.
  final List<String>? rep;
  final Situation th;
  final int i;
  Expr(this.j, this.ro, this.fr, this.a, this.pol, this.sit, this.n, this.rep, this.th, this.i)
    : jp = plain(j),
      kana = readings(j);
  @override
  late final String key = 'e:$jp';
  @override
  String get face => jp;
  @override
  String get gloss => fr;
  @override
  String get line => 'N${th.l}';
  @override
  (String, String) get voice => (a, kana);
}

class Radical extends Item {
  @override
  final String key;
  final int n, l, deck;
  final String c, fr, name, a, from;
  final List<int> strokes;
  final List<Kanji> ks;
  Radical(this.key, this.n, this.c, this.fr, this.name, this.a, this.l, this.from, this.strokes, this.ks, this.deck);
  @override
  String get face => c;
  @override
  String get gloss => fr;
  @override
  String get line => 'N$l';
  @override
  (String, String) get voice => (a, name);
}

class Situation {
  final String id, fr, jp, c;
  final int l, n;
  final List<Expr> p = [];
  Situation(this.id, this.fr, this.jp, this.c, this.l, this.n);
}

class Station {
  final String id, line, fr, jp, kana, ro;
  final int i;
  final List<int> c, w;
  final List<String> k, g;
  Station(this.id, this.line, this.i, this.fr, this.jp, this.kana, this.ro, this.c, this.w, this.k, this.g);
  List<String> get parts => [
    if (c.isNotEmpty) 'a',
    if (w.isNotEmpty) 'w',
    if (k.isNotEmpty) 'k',
    if (g.isNotEmpty) 'g',
  ];
  bool get katakana => jp == 'カタカナ';
}

/// A series of cards of any kind: a theme of expressions or words, a dozen kanji or radicals, a row of kana.
class Deck<T extends Item> {
  /// expr, words, kanji, radicals or kana, as the engine names them.
  final String kind;
  final String id, line, fr, c, jp;

  /// Rank in its list, which gives its curtain colour.
  final int n;
  final List<T> items;
  final bool extra;
  Deck(this.kind, this.id, this.line, this.n, this.fr, this.c, this.items, {this.jp = '', this.extra = false});
  static const _mark = {'expr': 'E', 'words': 'W', 'kanji': 'C', 'radicals': 'R', 'kana': 'A'};
  String mark(int step) => '${_mark[kind]}-$id/$step';
}

typedef RuleWord = ({String t, String ro, String fr, String a});

class KanaRule {
  final String id, c, t, s;
  final List<String> x, n;
  final List<({String k, String x, List<RuleWord> w})> r;
  final List<(RuleWord, RuleWord)> p;

  /// Question, voice, right spelling, then the wrong ones.
  final List<List<String>> q;
  KanaRule(this.id, this.c, this.t, this.s, this.x, this.r, this.p, this.n, this.q);
}

class VerbForm {
  final String id, fr, jp, u;
  final int l, n;
  final Map<int, String> r;
  final String? note, g;
  final List<Example> e;
  VerbForm(this.id, this.n, this.fr, this.jp, this.l, this.u, this.r, this.note, this.g, this.e);
}

typedef Conjugated = ({String stem, String end, String kana, String ro, String a});

class Verb {
  final String j, fr, c, cf, ca;
  final int g;
  final String? n;
  final List<String> no, a;
  Verb(this.j, this.g, this.fr, this.c, this.cf, this.ca, this.n, this.no, this.a);
  late final String written = plain(j);

  /// Verbs that behave alike: one per final kana for godan, then ichidan, then する and 来る.
  String get kind => g == 5 ? j[j.length - 1] : g == 1 ? 'ichidan' : written;
  bool has(String f) => !no.contains(f);
  Map<String, Conjugated>? _forms;
  Conjugated form(String f) {
    _forms ??= {
      for (final (i, x) in (Engine.call('verb', {'j': j, 'g': g}) as List).indexed)
        x['id'] as String: (stem: x['stem'] as String, end: x['end'] as String, kana: x['kana'] as String, ro: x['ro'] as String, a: i < a.length ? a[i] : ''),
    };
    return _forms![f]!;
  }
}

/// Shape, place, strokes and, when it has the same Chinese reading as the kanji, that reading.
typedef Piece = ({String el, String place, List<int> strokes, String sound});
typedef Build = ({int radical, String shape, List<int> strokes, List<Piece> parts});
typedef RadicalInfo = ({int n, String c, String v, String fr, String jp, List<List<String>> s});

class Line {
  final String who, a;
  final String j, f;
  Line(this.who, this.j, this.f, this.a);
}

class SceneInfo {
  final String id, jp, fr, c, me;
  final int l;
  final Map<String, String> who;
  final Example at;
  final List<Line> t;
  final List<({String j, String a, List<String> o})> q;
  final List<String> k;
  SceneInfo(this.id, this.jp, this.fr, this.c, this.l, this.me, this.who, this.at, this.t, this.q, this.k);
}

late Content D;

/// '0-2,7' as a list of stroke indexes.
List<int> strokesOf(String s) => [
  if (s.isNotEmpty)
    for (final x in s.split(','))
      if (x.split('-').map(int.parse).toList() case final r)
        for (var i = r.first; i <= r.last; i++) i,
];
List<String> _strs(dynamic x) => [for (final s in x ?? const []) s as String];
List<int> _ints(dynamic x) => [for (final s in x ?? const []) s as int];
Example _example(dynamic e) => (j: e['j'], f: e['f'], a: e['a'] ?? '');
RuleWord _ruleWord(dynamic w) => (t: w[0], ro: w[1], fr: w[2], a: w[3]);

/// Lessons, words and kanji bundled with the app.
class Content {
  final words = <Word>[], kana = <Kana>[], grammar = <Grammar>[], themes = <Situation>[], rules = <KanaRule>[];
  final lines = <String, List<Station>>{};
  final kanji = <String, Kanji>{};
  final build = <String, Build>{};
  final byKey = <String, Item>{};
  final radInfo = <int, RadicalInfo>{};
  final forms = <VerbForm>[], verbs = <Verb>[];
  List<List<String>> pairs = [], polite = [], oral = [];
  final radicals = <Radical>[];
  final scenes = <SceneInfo>[];
  final exprDecks = <Deck<Expr>>[], kanaDecks = <Deck<Kana>>[], radicalDecks = <Deck<Radical>>[];
  final wordDecks = <String, List<Deck<Word>>>{}, kanjiDecks = <String, List<Deck<Kanji>>>{};
  final kanjiDeckOf = <String, Deck<Kanji>>{};
  Set<String> audio = {};

  static Map<String, dynamic> _json(Uint8List b) => jsonDecode(utf8.decode(b)) as Map<String, dynamic>;

  /// Reads the files of public/data and the catalog the engine drew from them.
  Content(Map<String, Uint8List> files, Map<String, dynamic> catalog) {
    final core = _json(files['core']!), ks = _json(files['kanji']!), guide = _json(files['guide']!);
    audio = _strs(jsonDecode(utf8.decode(files['audio']!))).toSet();
    // Words whose spelling was put right: their cards keep the name they were studied under.
    const former = {'下がる|さがる': '下る|さがる', '落ちる|おちる': '落る|おちる', '固い|かたい': '堅|かたい'};
    for (final w in core['words']) {
      final key = '${w[1]}|${w[2]}', ex = core['ex']['${w[0]}'];
      words.add(Word(w[0], w[1], w[2], w[3], w[4], w[5], w[6], w.length > 7 && w[7] == 1, ex == null ? null : _strs(ex), 'w:${former[key] ?? key}'));
    }
    for (final k in core['kana']) {
      kana.add(Kana(k[0], k[1], k[2], [for (final s in k[3]) _strs(s)]));
    }
    for (final g in core['grammar']) {
      grammar.add(Grammar(g['id'], g['l'], g['t'], g['p'], g['x'], [for (final e in g['e']) _example(e)]));
    }
    for (final (n, t) in (core['themes'] as List).indexed) {
      final th = Situation(t['id'], t['fr'], t['jp'], t['c'], t['l'], n);
      for (final (i, p) in (t['p'] as List).indexed) {
        th.p.add(Expr(p['j'], p['r'], p['f'], p['a'], p['pol'], p['sit'], p['n'], p['rep'] == null ? null : _strs(p['rep']), th, i));
      }
      themes.add(th);
      exprDecks.add(Deck('expr', th.id, 'N${th.l}', n, th.fr, th.c, th.p, jp: th.jp));
    }
    for (final r in core['rules']) {
      rules.add(
        KanaRule(
          r['id'], r['c'], r['t'], r['s'], _strs(r['x']),
          [for (final c in r['r']) (k: c['k'], x: c['x'], w: [for (final w in c['w']) _ruleWord(w)])],
          [for (final p in r['p']) (_ruleWord(p[0]), _ruleWord(p[1]))],
          _strs(r['n']), [for (final q in r['q']) _strs(q)],
        ),
      );
    }
    (core['lines'] as Map<String, dynamic>).forEach((l, st) {
      lines[l] = [
        for (final (i, s) in (st as List).indexed)
          Station('$l-${i + 1}', l, i, s['fr'], s['jp'], s['kana'], s['ro'], _ints(s['c']), _ints(s['w']), _strs(s['k']), _strs(s['g'])),
      ];
    });
    ks.forEach((c, k) => kanji[c] = Kanji(c, k['l'], catalog['kanjiFr'][c], _strs(k['s']), _strs(k['on']), _strs(k['kun']), _ints(k['w']), k['en'] == 1));
    (guide['kanji'] as Map<String, dynamic>).forEach((c, b) {
      build[c] = (
        radical: b[0], shape: b[1], strokes: strokesOf(b[2]),
        parts: [for (final p in b[3]) (el: p[0], place: p[1], strokes: strokesOf(p[2]), sound: p[3])],
      );
    });
    for (final r in guide['rad']) {
      radInfo[r['n']] = (n: r['n'], c: r['c'], v: r['v'], fr: r['fr'], jp: r['jp'], s: [for (final s in r['s']) _strs(s)]);
    }
    for (final (n, f) in (guide['forms'] as List).indexed) {
      forms.add(
        VerbForm(f['id'], n, f['fr'], f['jp'], f['l'], f['u'], {for (final g in [5, 1, 0]) g: f['r']['$g']}, f['n'], f['g'],
          [for (final e in f['e']) _example(e)]),
      );
    }
    for (final v in guide['verbs']) {
      verbs.add(Verb(v['j'], v['g'], v['fr'], v['c'], v['cf'], v['ca'], v['n'], _strs(v['no']), _strs(v['a'])));
    }
    pairs = [for (final x in guide['pairs']) _strs(x)];
    polite = [for (final x in guide['polite']) _strs(x)];
    oral = [for (final x in guide['oral']) _strs(x)];

    // ---------- series
    var hira = 0, kata = 0;
    for (final s in lines['K']!) {
      kanaDecks.add(Deck('kana', s.id, 'K', s.katakana ? kata++ : hira++, s.fr, s.katakana ? 'カ' : 'か', [for (final i in s.c) kana[i]], jp: s.jp));
    }
    for (final l in levels) {
      wordDecks[l] = [
        for (final (n, d) in (catalog['words'][l] as List).indexed)
          Deck('words', d['id'], l, n, d['fr'], d['c'], [for (final i in d['w']) words[i]], jp: d['jp'], extra: d['extra'] == true),
      ];
      kanjiDecks[l] = [
        for (final (n, d) in (catalog['kanji'][l] as List).indexed)
          Deck('kanji', '$l-${n + 1}', l, n, 'Kanji ${n * 12 + 1} à ${n * 12 + (d as List).length}', '漢', [for (final c in d) kanji[c]!]),
      ];
      for (final d in kanjiDecks[l]!) {
        for (final k in d.items) {
          kanjiDeckOf[k.c] = d;
        }
      }
    }
    final by = <int, List<Radical>>{};
    for (final r in catalog['radicals']) {
      final x = Radical(r['key'], r['n'], r['c'], r['fr'], r['name'], r['a'], r['l'], r['from'], _ints(r['s']), [for (final c in r['ks']) kanji[c]!], r['deck']);
      radicals.add(x);
      by.putIfAbsent(x.deck, () => []).add(x);
    }
    by.forEach((n, rs) => radicalDecks.add(Deck('radicals', '$n', 'N5', n - 1, 'Radicaux ${n * 12 - 11} à ${n * 12 - 12 + rs.length}', '部', rs)));
    for (final x in <Item>[...words, ...kana, ...grammar, for (final t in themes) ...t.p, ...kanji.values, ...radicals]) {
      byKey[x.key] = x;
    }
    for (final s in jsonDecode(utf8.decode(files['immersion']!))) {
      scenes.add(
        SceneInfo(
          s['id'], s['jp'], s['fr'], s['c'], s['l'], s['me'],
          {for (final MapEntry(:key, :value) in (s['who'] as Map<String, dynamic>).entries) key: value as String},
          _example(s['at']), [for (final x in s['t']) Line(x['w'], x['j'], x['f'], x['a'])],
          [for (final q in s['q']) (j: q['j'], a: q['a'], o: _strs(q['o']))], _strs(s['k']),
        ),
      );
    }
  }

  Station? station(String id) {
    final [l, n] = id.split('-').length == 2 ? id.split('-') : ['', '0'];
    final st = lines[l], i = (int.tryParse(n) ?? 0) - 1;
    return st != null && i >= 0 && i < st.length ? st[i] : null;
  }

  Deck? deck(String kind, String id) {
    final List<Deck> all = switch (kind) {
      'expr' => exprDecks,
      'words' => [for (final l in levels) ...wordDecks[l]!],
      'kanji' => [for (final l in levels) ...kanjiDecks[l]!],
      'radicals' => radicalDecks,
      _ => kanaDecks,
    };
    return all.where((d) => d.id == id).firstOrNull;
  }

  Verb? verb(String written) => verbs.where((v) => v.written == written).firstOrNull;
  VerbForm? form(String id) => forms.where((f) => f.id == id).firstOrNull;

  /// The lesson that teaches a grammar point.
  String? lessonOf(String g) {
    for (final l in lines.values) {
      for (final s in l) {
        if (s.g.contains(g)) return '/lecon/${s.id}/g';
      }
    }
    return null;
  }

  // ---------- structure of the kanji
  /// Kanji of each radical, from N5 to N1.
  late final Map<int, List<Kanji>> members = () {
    final m = <int, List<Kanji>>{};
    for (final l in levels) {
      for (final d in kanjiDecks[l]!) {
        for (final k in d.items) {
          m.putIfAbsent(build[k.c]!.radical, () => []).add(k);
        }
      }
    }
    return m;
  }();
  List<Kanji> withRadical(int n) => members[n] ?? const [];

  /// Radicals, the most shared first.
  late final List<RadicalInfo> radicalsByUse = radInfo.values.toList()
    ..sort((a, b) {
      final d = withRadical(b.n).length - withRadical(a.n).length;
      return d != 0 ? d : a.n - b.n;
    });

  /// Shapes a radical takes, each with the simplest kanji that shows it. The most frequent shape comes first.
  List<({String c, int n, String name})> shapes(int n) {
    final m = <String, ({String c, int n, String name})>{};
    for (final k in withRadical(n)) {
      final s = build[k.c]!.shape;
      if (s.isEmpty) continue;
      final x = m[s];
      m[s] = (c: x?.c ?? k.c, n: (x?.n ?? 0) + 1, name: x?.name ?? radInfo[n]!.s.where((y) => y[0] == s).firstOrNull?[1] ?? '');
    }
    return m.values.toList()..sort((a, b) => b.n - a.n);
  }

  static bool _same(List<int> a, List<int> b) => a.length == b.length && a.indexed.every((x) => b[x.$1] == x.$2);
  bool isRadical(String c, Piece p) => p.strokes.isNotEmpty && _same(p.strokes, build[c]!.strokes);

  /// The radical is the whole kanji, as in 水.
  bool whole(String c) => build[c]!.strokes.length == kanji[c]!.s.length;

  /// Where the radical sits in a kanji, when it is one of its parts.
  String? placeOf(String c) => build[c]!.parts.where((p) => isRadical(c, p)).firstOrNull?.place;

  /// What a part means, when it has a meaning of its own. 阝 is a hill on the left and a town on the right.
  String partMeaning(String c, Piece p) {
    if (isRadical(c, p)) return firstOf(radInfo[build[c]!.radical]!.fr);
    if (p.el.isNotEmpty && '阝⻏⻖'.contains(p.el)) return firstOf(radInfo[p.place == 'left' ? 170 : 163]!.fr);
    final k = kanji[p.el];
    if (k != null && !k.en) return firstOf(k.fr);
    return p.el.isEmpty ? '' : firstOf(radInfo.values.where((r) => (r.c + r.v).contains(p.el)).firstOrNull?.fr ?? '');
  }

  /// Drawn like another radical: 月 is the moon or flesh, 阝 a hill or a town. Only a kanji tells them apart.
  bool lookalike(Radical x) {
    String drawn(String s) => s.replaceAll(RegExp('[⻏⻖]'), '阝');
    return radicals.any((y) => y.n != x.n && drawn(y.c) == drawn(x.c));
  }

  /// Kanji that share a part and its reading.
  List<Kanji> soundFamily(String el, String sound) =>
      kanji.values.where((k) => build[k.c]!.parts.any((p) => p.el == el && p.sound == sound)).toList()..sort((a, b) => b.l - a.l);

  /// The same sound in the other syllabary. Foreign sounds only exist in katakana.
  Kana? twin(Kana k) {
    final move = k.katakana ? -96 : 96;
    return byKey['a:${String.fromCharCodes(k.c.runes.map((r) => r + move))}'] as Kana?;
  }
}

const placeNames = {
  'left': 'à gauche',
  'right': 'à droite',
  'top': 'en haut',
  'bottom': 'en bas',
  'kamae': 'autour',
  'tare': 'en haut et à gauche',
  'nyo': 'à gauche et en bas',
  'in': 'à l’intérieur',
};
const groupNames = {5: 'Groupe 1, godan', 1: 'Groupe 2, ichidan', 0: 'Irrégulier'};
