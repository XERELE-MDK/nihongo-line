import 'dart:math';

import 'package:flutter/material.dart';

import '../core/content.dart';
import '../core/engine.dart';
import '../core/look.dart';
import '../core/nav.dart';
import '../core/store.dart';
import 'cards.dart';
import 'drawing.dart';
import 'japanese.dart';
import 'parts.dart';
import 'scene.dart';

const _center = TextAlign.center;

class Romaji extends StatelessWidget {
  final String t;
  const Romaji(this.t, {super.key});
  @override
  Widget build(BuildContext context) => Text(t, textAlign: _center, style: hd(20, c: context.pal.muted));
}

class Ask extends StatelessWidget {
  final String t;
  const Ask(this.t, {super.key});
  @override
  Widget build(BuildContext context) => Text(t, textAlign: _center, style: hd(19, c: context.tintText));
}

/// The meaning, large.
class Sense extends StatelessWidget {
  final String t;
  final double size;
  const Sense(this.t, {super.key, this.size = 25});
  @override
  Widget build(BuildContext context) => Text(t, textAlign: _center, style: ui(size, b: true, h: 1.25));
}

/// Set apart by a dashed line.
class Apart extends StatelessWidget {
  final Widget child;
  const Apart(this.child, {super.key});
  @override
  Widget build(BuildContext context) => SizedBox(
    width: double.infinity,
    child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [const Dashes(), const SizedBox(height: 12), child]),
  );
}

/// Term, then what it means.
class Terms extends StatelessWidget {
  final List<(String, Widget)> rows;
  const Terms(this.rows, {super.key});
  @override
  Widget build(BuildContext context) => Table(
    columnWidths: const {0: IntrinsicColumnWidth(), 1: FlexColumnWidth()},
    children: [
      for (final (i, (t, x)) in rows.indexed)
        TableRow(
          children: [
            Padding(padding: EdgeInsets.only(right: 14, top: i > 0 ? 8 : 0), child: Text(t, style: ui(16, b: true, c: context.pal.muted, h: 1.4))),
            Padding(padding: EdgeInsets.only(top: i > 0 ? 8 : 0), child: x),
          ],
        ),
    ],
  );
}

double _size(BuildContext c, int n, List<(int, double, double)> sizes) {
  final s = sizes.firstWhere((x) => n < x.$1, orElse: () => sizes.last);
  return c.small ? s.$3 : s.$2;
}

// ---------- expressions
const politeness = {'F': 'Familier', 'P': 'Poli', 'T': 'Très poli', 'N': 'Partout'};

class Politeness extends StatelessWidget {
  final String pol;
  const Politeness(this.pol, {super.key});
  @override
  Widget build(BuildContext context) {
    final p = context.pal;
    final (bg, fg) = pol == 'T' ? (p.night, cream) : (pol == 'F' ? p.goldbg : p.soft, p.ink);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 4),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(9)),
      child: Text(politeness[pol]!, style: ui(15, b: true, c: fg)),
    );
  }
}

/// The expression itself, as large as its length allows.
class BigExpr extends StatelessWidget {
  final Expr x;
  final bool all;
  const BigExpr(this.x, {super.key, this.all = false});
  @override
  Widget build(BuildContext context) {
    final n = x.jp.replaceFirst(RegExp(r'。$'), '').length;
    return J(
      x.j.replaceFirst(RegExp(r'。$'), ''),
      mode: all ? Furi.all : null,
      align: _center,
      style: jp(n < 13 ? fit(context, n, 62, 22) : _size(context, n, const [(18, 30, 26), (99, 25, 22)]), h: 1.3),
    );
  }
}

/// When to say it, what to watch for, and what the other person answers.
class Use extends StatelessWidget {
  final Expr x;
  final bool sit;
  const Use(this.x, {super.key, this.sit = true});
  @override
  Widget build(BuildContext context) {
    final t = ui(16, c: context.pal.ink, h: 1.4);
    if (!sit && x.n == null && x.rep == null) return const SizedBox.shrink();
    return Apart(
      Terms([
        if (sit) ('Quand', J(x.sit, mode: Furi.all, mix: true, style: t)),
        if (x.n != null) ('À savoir', J(x.n!, mode: Furi.all, mix: true, style: t)),
        if (x.rep != null)
          (
            'On répond',
            Column(crossAxisAlignment: CrossAxisAlignment.start, children: [J(x.rep![0], mode: Furi.all, style: jp(18)), Text(x.rep![1], style: t)]),
          ),
      ]),
    );
  }
}

/// An expression: read, heard, or to be said in a situation.
class ExprCard extends StatelessWidget {
  final Expr x;
  final int step;
  final Play play;
  const ExprCard(this.x, this.step, this.play, {super.key});
  @override
  Widget build(BuildContext context) => Tint(
    tintOf(x.th.n),
    child: FlashCard(
      play,
      seal: x.th.c,
      corner: Text(x.th.fr),
      backCorner: Politeness(x.pol),
      front: switch (step) {
        1 => [BigExpr(x), if (store.romaji) Romaji(x.ro)],
        2 => [Say(x.a, x.kana, big: true), const Ask('Qu’avez-vous entendu ?')],
        _ => [
          const Kippu(s: 92),
          J(x.sit, mode: Furi.all, mix: true, align: _center, style: ui(22, b: true, h: 1.35)),
          Text('« ${x.fr.replaceFirst(RegExp(r'[.]$'), '')} »', textAlign: _center, style: ui(19, b: true, c: context.pal.muted)),
          const Ask('Que dites-vous ?'),
        ],
      },
      back: [BigExpr(x, all: true), if (store.romaji) Romaji(x.ro), Sense(x.fr), Voices(x.a, x.kana), Use(x, sit: step != 3)],
    ),
  );
}

// ---------- words
/// The word at work in a sentence, with its voice.
class WordExample extends StatelessWidget {
  final Word w;
  const WordExample(this.w, {super.key});
  @override
  Widget build(BuildContext context) => Row(
    children: [
      Say(w.ex![2], plain(w.ex![0]).replaceAll(' ', ''), label: 'Écouter la phrase'),
      const SizedBox(width: 12),
      Expanded(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [J(w.ex![0], style: jp(21, b: false)), const SizedBox(height: 4), Muted(w.ex![1])],
        ),
      ),
    ],
  );
}

/// What each kanji of the word means on its own.
class Inside extends StatelessWidget {
  final Word w;
  const Inside(this.w, {super.key});
  @override
  Widget build(BuildContext context) => Wrap(
    alignment: WrapAlignment.center,
    spacing: 16,
    runSpacing: 4,
    children: [
      for (final c in {...w.jp.split('')}.where(D.kanji.containsKey))
        Row(mainAxisSize: MainAxisSize.min, children: [Text(c, style: jp(24, h: 1.2)), const SizedBox(width: 6), Flexible(child: Text(firstMeaning(D.kanji[c]!.fr), style: ui(16)))]),
    ],
  );
}

class WordCard extends StatelessWidget {
  final Word w;
  final int step;
  final Deck? d;
  final Play play;
  const WordCard(this.w, this.step, this.play, {super.key, this.d});
  Widget _big(BuildContext context, {bool all = false}) => J(
    w.ruby,
    mode: all ? Furi.all : null,
    align: _center,
    style: jp(_size(context, w.jp.length + (all ? 2 : 0), const [(4, 72, 60), (6, 52, 42), (8, 40, 33), (99, 30, 25)]), h: 1.25),
  );
  @override
  Widget build(BuildContext context) => Tint(
    tintOf(d?.n ?? 0),
    child: FlashCard(
      play,
      seal: d?.c ?? '語',
      corner: Text(d?.fr ?? 'Vocabulaire'),
      backCorner: LineBadge(w.line),
      front: switch (step) {
        1 => [_big(context), if (store.romaji) Romaji(w.ro)],
        2 => [Voices(w.a, w.kana), const Ask('Quel mot entendez-vous ?')],
        _ => [
          const Kippu(s: 84),
          Sense(w.fr, size: 27),
          if (w.ex != null)
            Apart(Column(children: [J(w.ex![0], blank: true, align: _center, style: jp(20, b: false, h: 1.4)), const SizedBox(height: 4), Muted(w.ex![1], align: _center)])),
          const Ask('Comment dit-on ?'),
        ],
      },
      back: [
        _big(context, all: true),
        if (store.furi == 'none' && w.jp != w.kana) Text(w.kana, style: jp(24)),
        if (store.romaji) Romaji(w.ro),
        Sense(w.fr),
        if (w.en) const Muted('En anglais : ce mot manque au dictionnaire français.', size: 15, align: _center),
        Voices(w.a, w.kana),
        if (w.ex != null) Apart(WordExample(w)),
        if (w.jp.split('').any(D.kanji.containsKey)) Apart(Inside(w)),
      ],
    ),
  );
}

// ---------- kana
class Glyph extends StatelessWidget {
  final String c;
  final bool big;
  const Glyph(this.c, {super.key, this.big = false});
  @override
  Widget build(BuildContext context) => Text(
    c,
    style: jp(!big ? 84 : c.length > 1 ? (context.small ? 92 : 112) : (context.small ? 128 : 156), h: 1.15),
  );
}

class KanaCard extends StatelessWidget {
  final Kana k;
  final Deck? d;
  final int step;
  final Play play;
  const KanaCard(this.k, this.step, this.play, {super.key, this.d});
  @override
  Widget build(BuildContext context) {
    final p = context.pal, script = k.katakana ? 'katakana' : 'hiragana', twin = D.twin(k);
    Widget sound(bool big) => Text(k.ro, style: hd(big ? 84 : 44, x: true, h: 1));
    final other = twin == null
        ? null
        : Text.rich(TextSpan(style: ui(18, c: p.muted), children: [TextSpan(text: 'En ${k.katakana ? 'hiragana' : 'katakana'} '), TextSpan(text: twin.c, style: jp(24, c: p.ink))]));
    return Tint(
      tintOf(d?.n ?? 0),
      child: FlashCard(
        play,
        seal: k.katakana ? 'カ' : 'か',
        corner: Text(capital(script)),
        backCorner: Text(d?.fr ?? capital(script)),
        foot: step == 3 ? '' : 'Touchez la carte pour la retourner',
        front: switch (step) {
          1 => [Glyph(k.c, big: true)],
          2 => [Voices(k.a, k.c), Ask('Quel $script entendez-vous ?')],
          _ => [sound(false), Ask('En $script'), const Pad()],
        },
        back: step == 3
            ? [
                Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: gaps(8, [for (final s in k.s) Flexible(child: Strokes(s, size: 200, compact: k.s.length > 1))]),
                ),
                sound(false),
                ?other,
              ]
            : [step == 1 ? sound(true) : Glyph(k.c, big: true), if (step == 2) sound(false), ?other, Voices(k.a, k.c), _KanaWord(k)],
      ),
    );
  }
}

/// The kana at work in a word, in colour.
class _KanaWord extends StatefulWidget {
  final Kana k;
  const _KanaWord(this.k);
  @override
  State<_KanaWord> createState() => _KanaWordState();
}

class _KanaWordState extends State<_KanaWord> {
  late final w = wordWith(widget.k.c);
  @override
  Widget build(BuildContext context) {
    final w = this.w, c = widget.k.c;
    if (w == null) return const SizedBox.shrink();
    final at = w[0].indexOf(c);
    return Apart(
      Row(
        children: [
          Say(w[3], w[0]),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text.rich(TextSpan(style: jp(24), children: [TextSpan(text: w[0].substring(0, at)), TextSpan(text: c, style: TextStyle(color: context.tintText)), TextSpan(text: w[0].substring(at + c.length))])),
                Text('${w[1]}, ${w[2]}', style: ui(16)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// A common word that holds a kana: writing, romaji, meaning, voice.
List<String>? wordWith(String c) => (Engine.call('wordWith', {'c': c}) as List?)?.cast<String>();

// ---------- kanji
/// The word a kanji is read in. Rare kanji have none.
Word? wordFor(Kanji k) => switch (Engine.call('wordFor', {'c': k.c})) {
  final int i => D.words[i],
  _ => null,
};

class Readings extends StatelessWidget {
  final Kanji k;
  final bool long;
  const Readings(this.k, {super.key, this.long = false});
  @override
  Widget build(BuildContext context) => Terms([
    if (k.on.isNotEmpty) (long ? 'Lecture chinoise' : 'Chinoise', Text(k.on.join('、'), style: jp(18, b: false))),
    if (k.kun.isNotEmpty) (long ? 'Lecture japonaise' : 'Japonaise', Text(k.kun.join('、'), style: jp(18, b: false))),
  ]);
}

class KanjiCard extends StatefulWidget {
  final Kanji k;
  final int step;
  final Play play;
  const KanjiCard(this.k, this.step, this.play, {super.key});
  @override
  State<KanjiCard> createState() => _KanjiCardState();
}

class _KanjiCardState extends State<KanjiCard> {
  late final w = wordFor(widget.k);

  /// The word with the studied kanji in colour, or replaced by an empty box.
  Widget _within(BuildContext context, Word w, {bool hole = false}) {
    final n = w.jp.length, size = hole ? (n < 6 ? 40.0 : 30.0) : _size(context, n, const [(4, 62, 52), (6, 46, 38), (99, 32, 32)]);
    return Text.rich(
      TextSpan(
        style: jp(size),
        children: [
          for (final x in w.jp.split(''))
            if (x != widget.k.c)
              TextSpan(text: x)
            else if (hole)
              WidgetSpan(
                alignment: PlaceholderAlignment.middle,
                child: Semantics(
                  label: 'kanji à retrouver',
                  child: Container(
                    width: size * .9,
                    height: size * .9,
                    margin: const EdgeInsets.symmetric(horizontal: 4),
                    decoration: BoxDecoration(border: Border.all(color: context.tint, width: 3), borderRadius: BorderRadius.circular(8)),
                  ),
                ),
              )
            else
              TextSpan(text: x, style: TextStyle(color: context.tintText)),
        ],
      ),
      textAlign: _center,
    );
  }

  Widget _examples(BuildContext context, [Word? skip]) => Column(
    children: gaps(8, [
      for (final x in widget.k.w.map((i) => D.words[i]).where((x) => x != skip).take(3))
        Row(
          children: [
            Say(x.a, x.kana),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Wrap(
                    crossAxisAlignment: WrapCrossAlignment.end,
                    spacing: 8,
                    children: [J(x.ruby, mode: Furi.all, style: jp(20)), if (store.romaji) Muted(x.ro, size: 15)],
                  ),
                  Text(x.fr, style: ui(15)),
                ],
              ),
            ),
          ],
        ),
    ]),
  );
  @override
  Widget build(BuildContext context) {
    final k = widget.k, w = this.w, step = widget.step;
    return Tint(
      tintOf(D.kanjiDeckOf[k.c]?.n ?? 0),
      child: Builder(
        builder: (context) => FlashCard(
          widget.play,
          seal: '漢',
          corner: Text('Kanji ${k.line}'),
          backCorner: LineBadge(k.line),
          foot: step == 3 ? '' : 'Touchez la carte pour la retourner',
          front: switch (step) {
            1 => [Glyph(k.c, big: true)],
            2 => [w != null ? _within(context, w) : Glyph(k.c, big: true), Ask(w != null ? 'Comment se lit ce mot ?' : 'Quelles sont ses lectures ?')],
            _ => [
              Sense(k.fr),
              if (w != null && w.jp.length > 1) _within(context, w, hole: true),
              if (w != null) Text.rich(TextSpan(style: ui(18), children: [TextSpan(text: w.kana, style: jp(18)), TextSpan(text: ', ${w.fr}')]), textAlign: _center),
              const Pad(),
            ],
          },
          back: switch (step) {
            1 => [Glyph(k.c), Sense(k.fr), PartsLine(k.c), Apart(Readings(k)), _examples(context)],
            2 => [
              if (w != null) ...[
                _within(context, w),
                Text(w.kana, style: jp(27)),
                if (store.romaji) Romaji(w.ro),
                Sense(w.fr, size: 20),
                Voices(w.a, w.kana),
              ] else ...[Glyph(k.c), Sense(k.fr)],
              Apart(Readings(k)),
              _examples(context, w),
            ],
            _ => [Strokes(k.s, size: 200), Sense(k.fr), Apart(Readings(k))],
          },
        ),
      ),
    );
  }
}

/// « personne + arbre »: the parts of a kanji on one line.
class PartsLine extends StatelessWidget {
  final String c;
  const PartsLine(this.c, {super.key});
  @override
  Widget build(BuildContext context) {
    final p = context.pal, parts = D.build[c]!.parts;
    if (parts.isEmpty || parts.any((x) => D.partMeaning(c, x).isEmpty || x.strokes.isEmpty)) return const SizedBox.shrink();
    return Wrap(
      alignment: WrapAlignment.center,
      crossAxisAlignment: WrapCrossAlignment.center,
      spacing: 8,
      runSpacing: 4,
      children: [
        for (final (i, x) in parts.indexed)
          Row(
            mainAxisSize: MainAxisSize.min,
            children: gaps(6, [
              if (i > 0) const Muted('+'),
              Cut(c, x.strokes, s: 26, color: D.isRadical(c, x) ? p.cta : x.sound.isNotEmpty ? p.sound : p.ink),
              Text(D.partMeaning(c, x), style: ui(16)),
            ]),
          ),
      ],
    );
  }
}

class _RadicalTag extends StatelessWidget {
  const _RadicalTag();
  @override
  Widget build(BuildContext context) => Container(
    margin: const EdgeInsets.only(top: 2),
    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
    decoration: BoxDecoration(color: context.pal.cta, borderRadius: BorderRadius.circular(7)),
    child: Text('Radical', style: ui(13, b: true, c: context.pal.ctat)),
  );
}

/// What a kanji is made of, on its own page and in the lessons.
class Anatomy extends StatelessWidget {
  final Kanji k;
  const Anatomy(this.k, {super.key});
  @override
  Widget build(BuildContext context) {
    final p = context.pal, c = k.c, b = D.build[c]!, r = D.radInfo[b.radical]!;
    Widget row(Widget shape, Widget text, String? to) => Pressable(
      onTap: to == null ? null : () => go(to),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        child: Row(children: [shape, const SizedBox(width: 12), Expanded(child: text), if (to != null) const Icon(Icons.chevron_right_rounded, size: 22)]),
      ),
    );
    Widget lines(List<Widget> xs) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: xs);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text('Sa structure', style: hd(20)),
        const SizedBox(height: 10),
        Rows([
          if (!b.parts.any((x) => D.isRadical(c, x)))
            row(
              b.strokes.isNotEmpty ? Cut(c, b.strokes, color: p.cta) : SizedBox(width: 40, child: Text(r.c, textAlign: _center, style: jp(32, h: 1.2))),
              lines([Text(r.fr, style: ui(17, b: true)), const _RadicalTag()]),
              '/radical/${b.radical}',
            ),
          for (final x in b.parts)
            () {
              final rad = D.isRadical(c, x), fr = D.partMeaning(c, x);
              return row(
                x.strokes.isEmpty ? SizedBox(width: 40, child: Text(x.el, textAlign: _center, style: jp(32, h: 1.2))) : Cut(c, x.strokes, color: rad ? p.cta : x.sound.isNotEmpty ? p.sound : p.ink),
                lines([
                  Text.rich(
                    TextSpan(
                      style: ui(17, b: true),
                      children: [
                        TextSpan(text: fr.isEmpty ? 'Élément sans nom propre' : fr),
                        if (x.place.isNotEmpty) TextSpan(text: ', ${placeNames[x.place]}', style: ui(17, c: p.muted)),
                      ],
                    ),
                  ),
                  if (rad) const _RadicalTag(),
                  if (x.sound.isNotEmpty)
                    Text.rich(
                      TextSpan(style: ui(15), children: [const TextSpan(text: 'Se lit aussi '), TextSpan(text: x.sound, style: jp(15, c: p.sound)), const TextSpan(text: ', un indice pour la lecture')]),
                    ),
                ]),
                rad
                    ? '/radical/${b.radical}'
                    : D.kanji.containsKey(x.el)
                    ? '/kanji/${x.el}'
                    : null,
              );
            }(),
        ]),
      ],
    );
  }
}

// ---------- radicals
class RadicalCard extends StatefulWidget {
  final Radical x;
  final int step;
  final Play play;
  const RadicalCard(this.x, this.step, this.play, {super.key});
  @override
  State<RadicalCard> createState() => _RadicalCardState();
}

class _RadicalCardState extends State<RadicalCard> {
  late final ks = widget.x.ks.where((k) => !D.whole(k.c)).toList();

  /// Another kanji at each visit, among the easiest: what is learnt is the radical, not the picture.
  late final k = ks.isEmpty ? widget.x.ks.first : ks[Random().nextInt(min(6, ks.length))];
  @override
  Widget build(BuildContext context) {
    final p = context.pal, x = widget.x, step = widget.step, place = D.placeOf(k.c);
    final name = Column(
      children: gaps(4, [
        Text(x.name, textAlign: _center, style: jp(24)),
        if (store.romaji) Romaji(x.name.split('、').map((t) => Engine.call('romaji', {'t': t})).join(', ')),
      ]),
    );
    final others = D.radInfo[x.n]!.s.where((s) => s[0] != x.c).toList();
    return Tint(
      tintOf(x.deck - 1),
      child: FlashCard(
        widget.play,
        seal: '部',
        corner: const Text('Radical'),
        backCorner: Text('${x.ks.length} kanji'),
        foot: step == 3 ? '' : 'Touchez la carte pour la retourner',
        front: switch (step) {
          1 => [
            Shape(x, s: 150, color: p.ink),
            if (D.lookalike(x))
              Text.rich(TextSpan(style: ui(18, c: p.muted), children: [const TextSpan(text: 'comme dans '), TextSpan(text: ks.take(3).map((k) => k.c).join(' '), style: jp(18, c: p.ink))])),
          ],
          2 => [Painted(k.c, s: context.small ? 132 : 168, show: Show.none), const Ask('Où est le radical ? Que veut-il dire ?')],
          _ => [Sense(x.fr), name, const Pad()],
        },
        back: switch (step) {
          1 => [
            Shape(x, s: 84),
            Sense(x.fr),
            name,
            Voices(x.a, x.name),
            if (others.isNotEmpty)
              Wrap(
                alignment: WrapAlignment.center,
                crossAxisAlignment: WrapCrossAlignment.center,
                spacing: 12,
                runSpacing: 4,
                children: [
                  Text('Aussi', style: ui(16)),
                  for (final s in others)
                    if (D.build.entries.where((e) => e.value.radical == x.n && e.value.shape == s[0]).firstOrNull case final e?)
                      Row(mainAxisSize: MainAxisSize.min, children: [Cut(e.key, e.value.strokes, s: 28, color: p.cta), const SizedBox(width: 6), Text(s[1], style: ui(16))]),
                ],
              ),
            Apart(
              Row(
                children: [
                  for (final k in ks.take(4))
                    Expanded(
                      child: Column(
                        children: [
                          Painted(k.c, s: 48, show: Show.radical),
                          Text(firstOf(k.fr), maxLines: 1, overflow: TextOverflow.ellipsis, style: ui(13, c: p.muted)),
                        ],
                      ),
                    ),
                ],
              ),
            ),
          ],
          2 => [
            Painted(k.c, s: 116, show: Show.radical),
            Muted(firstOf(k.fr)),
            Sense(x.fr),
            name,
            if (place != null && place.isNotEmpty) Text('Ici, ${placeNames[place]}.', style: ui(16)),
            Voices(x.a, x.name),
          ],
          _ => [Strokes([for (final i in x.strokes) D.kanji[x.from]!.s[i]], size: 200), Sense(x.fr), name],
        },
      ),
    );
  }
}
