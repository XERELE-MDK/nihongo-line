import 'dart:math';

import 'package:flutter/material.dart';

import '../core/content.dart';
import '../core/engine.dart';
import '../core/generated.dart';
import '../core/look.dart';
import '../core/native.dart';
import '../core/nav.dart';
import '../core/store.dart';
import '../ui/drawing.dart';
import '../ui/faces.dart';
import '../ui/parts.dart';
import '../ui/scene.dart';
import 'videos.dart';

String _mark(String id) => 'A-regle-$id';
Kana _kana(String c) => D.byKey['a:$c']! as Kana;

/// A word cut into beats, one box for each. The beats in `mark` make the difference.
class _Heard extends StatelessWidget {
  final RuleWord w;
  final List<String> beats;
  final List<int> mark;
  const _Heard(this.w, this.beats, [this.mark = const []]);
  @override
  Widget build(BuildContext context) {
    final p = context.pal;
    return Row(
      children: [
        Say(w.a, w.t),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Semantics(
                label: w.t,
                excludeSemantics: true,
                child: Wrap(
                  spacing: 4,
                  runSpacing: 4,
                  children: [
                    for (final (i, b) in beats.indexed)
                      Container(
                        constraints: const BoxConstraints(minWidth: 36),
                        height: 40,
                        padding: const EdgeInsets.symmetric(horizontal: 4),
                        decoration: BoxDecoration(color: mark.contains(i) ? p.cta : p.soft, borderRadius: BorderRadius.circular(8)),
                        child: Center(widthFactor: 1, child: Text(b, style: jp(23, c: mark.contains(i) ? p.ctat : p.ink, h: 1))),
                      ),
                  ],
                ),
              ),
              const SizedBox(height: 4),
              Text.rich(TextSpan(style: ui(16, h: 1.25), children: [if (store.romaji) TextSpan(text: '${w.ro}, ', style: TextStyle(color: p.muted)), TextSpan(text: w.fr)])),
            ],
          ),
        ),
      ],
    );
  }
}

List<int> _ints(dynamic x) => (x as List).cast<int>();
List<String> _strs(dynamic x) => (x as List).cast<String>();

/// Entries of the kana page: one line for each rule, then the look-alikes.
class RuleList extends StatelessWidget {
  final String s;
  const RuleList(this.s, {super.key});
  @override
  Widget build(BuildContext context) => Rows([
    for (final r in D.rules) Entry(r.c, r.t, r.s, done: store.done.contains(_mark(r.id)), onTap: () => go('/regle/${r.id}')),
    Entry('似', 'À ne pas confondre', '${alike[s]!.length} groupes de $s qui se ressemblent', done: store.done.contains(_mark(s)), onTap: () => go('/confondre/$s')),
  ]);
}

KanaRule? _ruleOf(String id) => D.rules.where((r) => r.id == id).firstOrNull;

class RulePage extends StatelessWidget {
  final String id;
  const RulePage(this.id, {super.key});
  @override
  Widget build(BuildContext context) {
    final r = _ruleOf(id);
    if (r == null) return const Screen(children: [Bar('Règle introuvable')]);
    return Screen(
      children: [
        Bar(r.t),
        Bubble(children: [for (final x in r.x) Text(x, style: ui(17))]),
        Cta('S’entraîner', onTap: () => go('/regle/$id/essai')),
        const H2('À l’oreille, tout change', sub: 'Une case par temps. En couleur, la différence.'),
        for (final (i, (a, b)) in r.p.indexed)
          () {
            final [x, y, dx, dy] = Engine.call('beats', {'a': a.t, 'b': b.t}) as List;
            final w = Panel(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              child: Column(children: gaps(12, [_Heard(a, _strs(x), _ints(dx)), _Heard(b, _strs(y), _ints(dy))])),
            );
            return i == 0 ? w : Close(w, by: 12);
          }(),
        const H2('Comment ça s’écrit'),
        for (final c in r.r)
          Panel(
            padding: const EdgeInsets.all(14),
            child: Column(
              children: gaps(12, [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(c.k, style: jp(28, c: context.pal.cta, h: 1.2)),
                    const SizedBox(width: 14),
                    Expanded(child: Padding(padding: const EdgeInsets.only(top: 4), child: Text(c.x))),
                  ],
                ),
                for (final w in c.w) _Heard(w, _strs(Engine.call('beats', {'a': w.t, 'b': w.t})[0])),
              ]),
            ),
          ),
        ...watch(id),
        const H2('Les pièges'),
        Rows([for (final n in r.n) Padding(padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12), child: Text(n))]),
      ],
    );
  }
}

// ---------- exercises
class _Question {
  final String ask, note;

  /// What the voice says when the question arrives, or once it is answered.
  final (String, String)? hear, after;
  final List<String> options;

  /// Shown once answered: before, the meaning would give the answer away.
  final Map<String, String> sense;
  final String answer;
  final bool big;
  _Question({required this.ask, required this.note, this.hear, this.after, required this.options, this.sense = const {}, required this.answer, this.big = false});
}

class _Test extends StatefulWidget {
  final List<_Question> Function() draw;
  final String mark, name;
  const _Test(this.draw, this.mark, this.name);
  @override
  State<_Test> createState() => _TestState();
}

class _TestState extends State<_Test> {
  late final _qs = widget.draw();
  int _i = 0, _right = 0;
  int? _pick;
  @override
  void initState() {
    super.initState();
    _arrive();
  }

  @override
  void dispose() {
    Voice.stop();
    super.dispose();
  }

  void _say((String, String)? v) {
    if (v case (final t, final a)) Voice.play(a, t);
  }

  void _arrive() {
    if (_i < _qs.length) _say(_qs[_i].hear);
  }

  @override
  Widget build(BuildContext context) {
    if (_i >= _qs.length) {
      final all = _right == _qs.length;
      return Stage(
        children: [
          Bubble(
            mood: all ? Mood.happy : Mood.calm,
            title: '$_right sur ${_qs.length}',
            text: all ? 'Votre oreille et votre œil ne se trompent plus.' : 'Relisez la règle, puis recommencez : les questions changent d’ordre.',
          ),
        ],
        foot: const Cta('Revenir à la leçon', onTap: back),
      );
    }
    final q = _qs[_i];
    return Stage(
      stageKey: ValueKey(_i),
      bar: RunBar(_i / _qs.length, quit: 'Quitter : ${widget.name}'),
      children: [
        AskTitle(q.ask),
        if (q.hear case (final t, final a)) Center(child: Say(a, t, big: true)),
        Choices(
          options: q.options,
          answer: q.answer,
          picked: _pick,
          onPick: (j, ok) {
            setState(() {
              _pick = j;
              if (ok) _right++;
            });
            _say(q.after);
          },
          builder: (t, _) => Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [Text(t, style: jp(q.big ? 34 : 23, h: 1.2)), if (_pick != null && q.sense[t] != null) Text(q.sense[t]!, style: ui(16))],
          ),
        ),
      ],
      panel: _pick == null
          ? null
          : Verdict(
              ok: q.options[_pick!] == q.answer,
              note: q.note,
              onNext: () {
                setState(() {
                  _pick = null;
                  _i++;
                });
                if (_i == _qs.length) store.finish(widget.mark);
                _arrive();
              },
            ),
    );
  }
}

/// Half by ear, between two close words; half by spelling.
class RuleTest extends StatelessWidget {
  final String id;
  const RuleTest(this.id, {super.key});
  List<_Question> _draw(KanaRule r) {
    final rnd = Random();
    final ear = [
      for (final (a, b) in r.p)
        if (Voice.has(a.a) && Voice.has(b.a))
          () {
            final (w, other) = rnd.nextBool() ? (a, b) : (b, a);
            return _Question(
              ask: 'Quel mot entendez-vous ?',
              hear: (w.t, w.a),
              options: [a.t, b.t],
              sense: {a.t: a.fr, b.t: b.fr},
              answer: w.t,
              note: '${w.t}, ${w.fr}. L’autre mot, ${other.t}, veut dire « ${other.fr} ».',
            );
          }(),
    ]..shuffle();
    final spell = [
      for (final [ask, a, ...ws] in r.q) _Question(ask: 'Comment s’écrit $ask ?', after: (ws[0], a), options: [...ws]..shuffle(), answer: ws[0], note: 'On écrit ${ws[0]}.'),
    ]..shuffle();
    final six = ear.take(6).toList();
    return [
      for (var i = 0; i < max(spell.length, six.length); i++) ...[if (i < spell.length) spell[i], if (i < six.length) six[i]],
    ];
  }

  @override
  Widget build(BuildContext context) {
    final r = _ruleOf(id);
    return r == null ? RulePage(id) : _Test(() => _draw(r), _mark(id), r.t);
  }
}

// ---------- look-alikes
class AlikePage extends StatelessWidget {
  final String s;
  const AlikePage(this.s, {super.key});
  @override
  Widget build(BuildContext context) {
    final p = context.pal, groups = alike[s];
    if (groups == null) return const Screen(children: [Bar('À ne pas confondre')]);
    return Screen(
      children: [
        const Bar('À ne pas confondre'),
        const Bubble(text: 'En couleur, le détail qui tranche. Touchez un signe pour l’entendre.'),
        Cta('S’entraîner à les distinguer', onTap: () => go('/confondre/$s/essai')),
        for (final g in groups)
          Panel(
            padding: const EdgeInsets.only(top: 14),
            clip: true,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Padding(padding: const EdgeInsets.symmetric(horizontal: 16), child: Text(g.tip, style: hd(18))),
                for (final (i, (c, marks, why)) in g.signs.indexed) ...[if (i > 0) const Dashes(), _sign(context, c, marks, why)],
              ],
            ),
          ),
        ...watch('alike'),
        if (s == 'katakana') ...[
          const H2('Katakana ou kanji ?'),
          const Text('Ces signes ont un double parmi les kanji. Les voisins décident : entouré de katakana, c’est un katakana.'),
          Tiles(
            children: [
              for (final (k, c, fr) in doubles)
                Panel(
                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 10),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceAround,
                    children: [
                      for (final (sign, t) in [(k, _kana(k).ro), (c, fr)])
                        Flexible(child: Column(children: [Text(sign, style: jp(30, h: 1.2)), Text(t, textAlign: TextAlign.center, style: ui(16, c: p.muted, h: 1.2))])),
                    ],
                  ),
                ),
            ],
          ),
        ],
      ],
    );
  }

  Widget _sign(BuildContext context, String c, List<(int, double, double)> marks, String why) {
    final p = context.pal, k = _kana(c), w = wordWith(c);
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      child: Row(
        children: [
          Pressable(
            label: 'Écouter $c',
            onTap: () => Voice.play(k.a, k.c),
            child: Container(
              padding: const EdgeInsets.fromLTRB(6, 6, 6, 4),
              decoration: BoxDecoration(color: p.soft, borderRadius: BorderRadius.circular(16)),
              child: Column(children: [Marked(c, marks), Text(k.ro, style: ui(16, b: true, h: 1.2))]),
            ),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: gaps(6, [
                Text(why),
                if (w != null)
                  Pressable(
                    onTap: () => Voice.play(w[3], w[0]),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 4),
                      child: Row(
                        children: [
                          Icon(Icons.volume_up_rounded, size: 20, color: p.muted),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text.rich(
                              TextSpan(
                                style: ui(16, c: p.muted, h: 1.25),
                                children: [
                                  for (final x in w[0].split('')) TextSpan(text: x, style: jp(18, c: p.ink).copyWith(decoration: x == c ? TextDecoration.underline : null)),
                                  TextSpan(text: '  ${w[2]}'),
                                ],
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
              ]),
            ),
          ),
        ],
      ),
    );
  }
}

class AlikeTest extends StatelessWidget {
  final String s;
  const AlikeTest(this.s, {super.key});

  /// One question for each sign, among the ones it is mixed up with.
  List<_Question> _draw() => [
    for (final g in ([...alike[s]!]..shuffle()).take(8))
      for (final (c, _, why) in ([...g.signs]..shuffle()).take(2))
        _Question(
          ask: 'Lequel se lit « ${_kana(c).ro} » ?',
          after: (c, _kana(c).a),
          options: [for (final (t, _, _) in g.signs) t]..shuffle(),
          sense: {for (final (t, _, _) in g.signs) t: _kana(t).ro},
          answer: c,
          note: '$c : ${lower(why)}',
          big: true,
        ),
  ]..shuffle();
  @override
  Widget build(BuildContext context) => alike[s] == null ? AlikePage(s) : _Test(_draw, _mark(s), 'À ne pas confondre');
}
