import 'package:flutter/material.dart';

import '../core/content.dart';
import '../core/engine.dart';
import '../core/look.dart';
import '../core/native.dart';
import '../core/nav.dart';
import '../core/store.dart';
import '../ui/drawing.dart';
import '../ui/faces.dart';
import '../ui/japanese.dart';
import '../ui/parts.dart';
import '../ui/scene.dart';
import '../ui/toast.dart';
import 'decks.dart';
import 'home.dart';
import 'search.dart';
import 'videos.dart';

/// Items on a list, whatever their kind. Fonts lack many shapes of radicals: those are drawn.
Widget itemRow(Item x, {bool link = false, Widget? end}) => ItemRow(
  face: switch (x) {
    Radical() => Shape(x, s: 34),
    Grammar() => Text(x.t, style: ui(18, b: true)),
    _ => Text(x.face, style: jp(21)),
  },
  reading: switch (x) {
    Word(:final kana, :final jp) when kana != jp => kana,
    Expr(:final kana, :final jp) when kana != jp => kana,
    _ => '',
  },
  gloss: x.gloss,
  voice: link && x is! Radical ? x.voice : null,
  to: !link
      ? null
      : switch (x) {
          Expr() => '/expression/${x.th.id}/${x.i + 1}',
          Word() => '/mot/${x.id}',
          Kanji() => '/kanji/${x.c}',
          Radical() => '/radical/${x.n}',
          _ => null,
        },
  end: end,
);

class StationPage extends StatelessWidget {
  final String id;
  const StationPage(this.id, {super.key});
  @override
  Widget build(BuildContext context) {
    final st = D.station(id);
    if (st == null) return const Home();
    final line = D.lines[st.line]!, nextPart = st.parts.where((p) => !partDone(st, p)).firstOrNull;
    String? name(int i) => i < 0 || i >= line.length ? null : store.romaji ? line[i].ro : line[i].kana;
    return LineTint(
      st.line,
      child: Screen(
        children: [
          Bar(st.fr, children: [LineBadge(st.line, n: st.i + 1)]),
          Board(st.line, st.jp, kana: st.kana, ro: store.romaji ? st.ro : null, prev: name(st.i - 1), next: name(st.i + 1)),
          Rows([
            for (final p in st.parts)
              Entry(
                partSeals[p]!.$1,
                partNames[p]!,
                switch (p) {
                  'a' => st.c.map((i) => D.kana[i].c).join('  '),
                  'w' => pl(st.w.length, 'mot'),
                  'k' => st.k.join('  '),
                  _ => D.byKey['g:${st.g.first}']!.face,
                },
                skill: partSeals[p]!.$2,
                done: partDone(st, p),
                onTap: () => go('/lecon/$id/$p'),
              ),
          ]),
          Cta(nextPart != null ? 'Commencer : ${partNames[nextPart]!.toLowerCase()}' : 'Refaire la station', onTap: () => go('/lecon/$id/${nextPart ?? st.parts.first}')),
          if (st.w.isNotEmpty) ...[const H2('Les mots de la station'), ...slices(st.w.map((i) => ItemRow.word(D.words[i])))],
        ],
      ),
    );
  }
}

typedef Misses = Map<String, int>;
List<Item> _missed(Misses m) => [for (final e in m.entries) if (e.value > 0) D.byKey[e.key]!];

class LessonPage extends StatelessWidget {
  final String id, part;
  const LessonPage(this.id, this.part, {super.key});
  @override
  Widget build(BuildContext context) {
    final st = D.station(id);
    if (st == null || !st.parts.contains(part)) return const Home();
    return Run(
      draw: () => [for (final s in Engine.call('plan', {'id': id, 'part': part})) s as Map<String, dynamic>],
      lineFor: (_) => st.line,
      onEnd: (miss) {
        // First answers decide the first interval of each new card. Cards already in review keep their own schedule.
        miss.forEach((k, bad) {
          if (!store.cards.containsKey(k)) {
            store.review(k, bad > 0 ? 1 : 3);
          } else if (bad > 0) {
            store.log({'k': 'p', 'c': k, 'g': 1, 'p': 1});
          }
        });
        store.finish('$id/$part');
      },
      end: (miss, _) => _arrived(st, miss),
    );
  }

  Widget _arrived(Station st, Misses miss) {
    final bad = _missed(miss), nextPart = st.parts.where((p) => !partDone(st, p)).firstOrNull, line = D.lines[st.line]!;
    final after = st.i + 1 < line.length ? line[st.i + 1] : null;
    return LineTint(
      st.line,
      child: Stage(
        children: [
          const SizedBox(height: 8),
          Stamp('到着', store.romaji ? st.ro : st.kana),
          Bubble(
            mood: Mood.happy,
            title: bad.isEmpty ? 'Trajet parfait !' : 'Vous êtes arrivé !',
            text: '${partNames[part]} : partie terminée. ${bad.isEmpty ? 'Première révision dans quelques jours.' : '${pl(bad.length, 'élément')} à retravailler.'}',
          ),
          if (bad.isNotEmpty) ...[const H2('À retravailler', sub: 'Ces éléments reviendront en premier dans vos révisions.'), Rows([for (final x in bad) itemRow(x)])],
        ],
        foot: Column(
          mainAxisSize: MainAxisSize.min,
          children: gaps(6, [
            if (nextPart != null)
              Cta('Continuer : ${partNames[nextPart]!.toLowerCase()}', onTap: () => replace('/lecon/${st.id}/$nextPart'))
            else if (after != null)
              Cta('Station suivante : ${after.fr}', onTap: () => replace('/station/${after.id}')),
            Ghost('Retour à l’accueil', onTap: () => go('/')),
          ]),
        ),
      ),
    );
  }
}

/// Plays a list of steps. A missed question comes back at the end.
class Run extends StatefulWidget {
  final List<Map<String, dynamic>> Function() draw;
  final String Function(Item) lineFor;
  final void Function(String key, bool ok)? onAnswer;
  final void Function(Misses)? onEnd;
  final Widget Function(Misses, VoidCallback again) end;
  const Run({super.key, required this.draw, required this.lineFor, this.onAnswer, this.onEnd, required this.end});
  @override
  State<Run> createState() => _RunState();
}

class _RunState extends State<Run> {
  late List<Map<String, dynamic>> _steps = widget.draw();
  int _i = 0;
  Object? _pick;
  bool _right = false, _told = false;
  Misses _miss = {};
  final _text = TextEditingController();
  bool _hint = false;
  @override
  void initState() {
    super.initState();
    _arrive();
  }

  @override
  void dispose() {
    Voice.stop();
    _text.dispose();
    super.dispose();
  }

  void _arrive() {
    if (_i >= _steps.length) return;
    final s = _steps[_i], x = D.byKey[s['key']]!;
    if ({'word', 'kana'}.contains(s['t']) || {'listen', 'hear'}.contains(s['m'])) _say(x);
  }

  void _say(Item x) {
    if (x.voice case (final a, final t)) Voice.play(a, t);
  }

  void _again() {
    setState(() {
      _steps = widget.draw();
      _i = 0;
      _pick = null;
      _miss = {};
    });
    _arrive();
  }

  void _onPick(Object j, bool ok) {
    final s = _steps[_i], key = s['key'] as String, x = D.byKey[key]!;
    setState(() {
      _pick = j;
      _right = ok;
      final first = !_miss.containsKey(key);
      if (first) _miss[key] = 0;
      if (!ok) {
        _miss[key] = _miss[key]! + 1;
        _steps.add({...s, if (s['o'] is List) 'o': [...s['o']]..shuffle()});
      }
      if (first) widget.onAnswer?.call(key, ok);
    });
    if (s['m'] == 'cloze') {
      final e = (x as Grammar).e[s['e']];
      Voice.play(e.a, e.j);
    } else if ({'fr', 'read', 'type', 'kana'}.contains(s['m'])) {
      _say(x);
    }
  }

  void _next() {
    Voice.stop();
    setState(() {
      _pick = null;
      _hint = false;
      _text.clear();
      _i++;
    });
    if (_i >= _steps.length) widget.onEnd?.call(_miss);
    _arrive();
  }

  /// A known item skips its questions; a first good review brings it back in three days as a check.
  void _known() {
    final key = _steps[_i]['key'] as String;
    if (!store.cards.containsKey(key)) {
      store.review(key, 3);
      if (!_told) toast('Questions passées. Une vérification viendra dans 3 jours.');
      _told = true;
    }
    _steps = [for (final (j, x) in _steps.indexed) if (j <= _i || x['key'] != key) x];
    _next();
  }

  void _check(Word w) {
    final v = _text.text;
    if (v.trim().isEmpty) return;
    bool same(Word x) => Engine.call('same', {'t': v, 'kana': x.kana, 'ro': x.ro});
    final ok = same(w);
    if (!ok && D.words.any((x) => x.jp == w.jp && x.key != w.key && same(x))) {
      return setState(() {
        _hint = true;
        _text.clear();
      });
    }
    FocusScope.of(context).unfocus();
    _onPick(v, ok);
  }

  @override
  Widget build(BuildContext context) {
    if (_i >= _steps.length) return widget.end(_miss, _again);
    final s = _steps[_i], x = D.byKey[s['key']]!, line = widget.lineFor(x), q = s['t'] == 'q';
    return LineTint(
      line,
      child: Stage(
        stageKey: ValueKey(_i),
        bar: RunBar(_i / _steps.length, quit: 'Quitter la leçon', children: [Fav(x.key)]),
        children: _step(context, s, x, line),
        panel: q && _pick != null ? Verdict(ok: _right, note: _right ? null : 'Cette question reviendra à la fin.', onNext: _next) : null,
        foot: q
            ? null
            : s['t'] == 'trace'
            ? Cta('Continuer', onTap: _next)
            : Two(Ghost('Je connais déjà', onTap: _known), Cta(s['t'] == 'grammar' ? 'S’entraîner' : 'Continuer', onTap: _next)),
      ),
    );
  }

  List<Widget> _step(BuildContext context, Map<String, dynamic> s, Item x, String line) => switch (s['t']) {
    'word' => [
      WordBoard(x as Word),
      if (x.jp != x.kana) Inside(x),
      if (x.ex != null) Panel(padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12), child: WordExample(x)),
      if (x.en) english,
    ],
    'kana' => [
      Board(line, (x as Kana).c, ro: x.ro, children: [Center(child: Say(x.a, x.c, big: true))]),
      if (x.s.length == 1) Strokes(x.s.first, trace: true),
    ],
    'kanji' => [KanjiSheet(x as Kanji)],
    'trace' => [AskTitle('Tracez ${x.face}, ${x.gloss}'), Strokes((x as Kanji).s, trace: true)],
    'grammar' => _grammar(context, x as Grammar),
    _ => s['m'] == 'type' ? _typed(context, x as Word) : _choose(context, s, x, line),
  };

  List<Widget> _grammar(BuildContext context, Grammar g) => [
    AskTitle(g.t),
    Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(color: context.pal.soft, borderRadius: BorderRadius.circular(14)),
      child: Text(g.p, style: jp(21)),
    ),
    Text(g.x, style: ui(17)),
    for (final e in g.e) Sentence(a: e.a, t: e.j, fr: e.f, child: J(e.j)),
    ...watch(g.id),
  ];

  /// The kana appear on the board while romaji is typed, so the field itself stays untouched by the app.
  List<Widget> _typed(BuildContext context, Word w) {
    final answered = _pick != null, typed = '${_pick ?? ''}';
    return [
      const AskTitle('Écrivez la lecture de ce mot'),
      ListenableBuilder(
        listenable: _text,
        builder: (context, _) {
          final live = _text.text.isEmpty ? '' : Engine.call('kana', {'t': _text.text}) as String;
          return Board(w.line, w.jp, kana: answered ? w.kana : (live.isEmpty ? ' ' : live), ro: answered && store.romaji ? w.ro : null, fr: answered || _hint ? w.fr : null);
        },
      ),
      if (!answered)
        Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: gaps(10, [
            Field(_text, label: 'Lecture en romaji ou en kana', hint: 'Par exemple : taberu', focus: true, action: TextInputAction.done, onDone: () => _check(w)),
            if (_hint) Semantics(liveRegion: true, child: Text('Cette lecture existe aussi. Ici, écrivez l’autre.', style: ui(17))),
            ListenableBuilder(listenable: _text, builder: (context, _) => Cta('Vérifier', onTap: _text.text.trim().isEmpty ? null : () => _check(w))),
            Ghost('Je ne sais pas', onTap: () {
              FocusScope.of(context).unfocus();
              _onPick('', false);
            }),
          ]),
        )
      else if (typed.isNotEmpty && !_right)
        Text.rich(TextSpan(style: ui(18), children: [const TextSpan(text: 'Vous avez écrit '), TextSpan(text: Engine.call('answer', {'t': typed}), style: jp(18)), const TextSpan(text: '.')]), textAlign: TextAlign.center),
    ];
  }

  static const _ask = {
    'fr': 'Que veut dire ce mot ?',
    'listen': 'Qu’avez-vous entendu ?',
    'read': 'Comment se lit ce mot ?',
    'kana': 'Quel est ce son ?',
    'hear': 'Quel kana entendez-vous ?',
    'kfr': 'Que veut dire ce kanji ?',
    'rfr': 'Que veut dire ce radical ?',
    'cloze': 'Complétez la phrase',
  };
  List<Widget> _choose(BuildContext context, Map<String, dynamic> s, Item x, String line) {
    final m = s['m'] as String, answered = _pick != null, a = s['a'] as String, o = (s['o'] as List).cast<String>();
    final jpn = {'read', 'hear', 'cloze'}.contains(m);
    final (kana, ro) = switch (x) {
      Word() => (x.kana, x.ro),
      Expr() => (x.kana, x.ro),
      _ => ('', ''),
    };
    return [
      AskTitle(m == 'fr' && x is Expr ? 'Que veut dire cette expression ?' : _ask[m]!),
      if (m == 'fr' || m == 'read')
        Board(
          line,
          x.face,
          size: x is Expr ? x.jp.length + 3 : null,
          kana: answered && x.face != kana ? kana : null,
          ro: answered && store.romaji ? ro : null,
          fr: m == 'read' && answered ? x.gloss : null,
        ),
      if (m == 'listen' || m == 'hear')
        Column(
          children: gaps(12, [
            const SizedBox(height: 4),
            m == 'hear' ? Say(x.voice!.$1, x.voice!.$2, big: true) : Voices(x.voice!.$1, x.voice!.$2),
            if (m == 'listen' && answered) Text(x.face, textAlign: TextAlign.center, style: jp(28)),
          ]),
        ),
      if (m == 'kana' || m == 'kfr') Board(line, x.face),
      if (m == 'rfr') Center(child: Panel(child: Shape(x as Radical, s: 124, color: context.pal.ink))),
      if (m == 'cloze')
        () {
          final e = (x as Grammar).e[s['e']];
          return Sentence(fr: e.f, child: J(e.j, blank: true, answer: answered ? a : null, style: jp(23, b: false)));
        }(),
      Choices(options: o, answer: a, picked: _pick as int?, onPick: _onPick, builder: (t, _) => jpn ? J(t, style: jp(m == 'hear' ? 28 : 21)) : Text(t, style: ui(18, b: true, h: 1.25))),
    ];
  }
}

// ---------- sessions apart from the schedule: mistakes and favourites
typedef _Kind = ({String title, String none, String how});
const _lists = <String, _Kind>{
  'erreurs': (title: 'Mes erreurs', none: 'Aucune erreur à corriger. Les réponses manquées en leçon ou en révision arrivent ici.', how: 'Une bonne réponse retire l’élément de la liste.'),
  'favoris': (title: 'Mes favoris', none: 'Aucun favori. Touchez l’étoile d’une expression, d’un mot ou d’un kanji pour le garder ici.', how: 'Touchez l’étoile pour retirer un élément.'),
};
List<Item> _itemsOf(String kind) => [
  for (final k in kind == 'favoris' ? store.favs.toList().reversed : store.misses)
    ?D.byKey[k],
];
const _size = 20;

class ItemList extends StatelessWidget {
  final String kind;
  const ItemList(this.kind, {super.key});
  @override
  Widget build(BuildContext context) {
    final d = _lists[kind] ?? _lists['erreurs']!, xs = _itemsOf(kind);
    return Screen(
      children: [
        Bar(d.title),
        if (xs.isEmpty) ...[
          Bubble(mood: Mood.happy, text: d.none),
          Cta('Retour à l’accueil', onTap: () => go('/')),
        ] else ...[
          Cta(xs.length > _size ? 'S’entraîner sur $_size éléments' : 'S’entraîner', onTap: () => go('/seance/$kind')),
          Muted(d.how),
          ...slices(xs.take(200).map((x) => itemRow(x, link: true, end: Fav(x.key)))),
        ],
      ],
    );
  }
}

class Practice extends StatelessWidget {
  final String kind;
  const Practice(this.kind, {super.key});
  @override
  Widget build(BuildContext context) => Run(
    draw: () {
      final xs = _itemsOf(kind);
      if (kind == 'favoris') xs.shuffle();
      final keys = [for (final x in xs.take(_size)) x.key]..shuffle();
      return [for (final s in Engine.call('ask', {'keys': keys})) s as Map<String, dynamic>];
    },
    lineFor: (x) => x.line,
    onAnswer: store.practise,
    end: (miss, again) {
      final bad = _missed(miss), left = _itemsOf(kind).length;
      return Stage(
        children: [
          Bubble(mood: bad.isEmpty ? Mood.happy : Mood.calm, title: 'Séance terminée', text: miss.isEmpty ? 'Cette liste est vide.' : '${miss.length - bad.length} sur ${miss.length} du premier coup.'),
          if (bad.isNotEmpty) ...[const H2('À retravailler'), Rows([for (final x in bad) itemRow(x)])],
        ],
        foot: Column(
          mainAxisSize: MainAxisSize.min,
          children: gaps(6, [
            if (left > 0) Cta(kind == 'favoris' ? 'Refaire une séance' : 'Reprendre les erreurs restantes ($left)', onTap: again),
            left > 0 ? const Ghost('Retour aux révisions', onTap: back) : const Cta('Retour aux révisions', onTap: back),
          ]),
        ),
      );
    },
  );
}
