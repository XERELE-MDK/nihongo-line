import 'dart:math';

import 'package:flutter/material.dart';

import '../core/content.dart';
import '../core/look.dart';
import '../core/native.dart';
import '../core/nav.dart';
import '../core/store.dart';
import '../ui/cards.dart';
import '../ui/drawing.dart';
import '../ui/faces.dart';
import '../ui/japanese.dart';
import '../ui/parts.dart';
import '../ui/scene.dart';
import 'immersion.dart';
import 'kana_rules.dart';
import 'speak.dart';
import 'structure.dart';
import 'videos.dart';

// ---------- lists
/// A row: voice, writing, reading, meaning, and something at the end.
class ItemRow extends StatelessWidget {
  final Widget face;
  final String reading, gloss;
  final (String?, String)? voice;
  final String? to;
  final Widget? end;
  final bool known;
  const ItemRow({super.key, required this.face, this.reading = '', required this.gloss, this.voice, this.to, this.end, this.known = false});
  factory ItemRow.word(Word w, {Widget? end, bool colour = false}) => ItemRow(
    face: Text(w.jp, style: jp(21)),
    reading: w.jp == w.kana ? '' : w.kana,
    gloss: w.fr,
    voice: w.voice,
    to: '/mot/${w.id}',
    end: end,
    known: colour && store.knows(w),
  );
  factory ItemRow.expr(Expr x) => ItemRow(face: Text(x.jp, style: jp(20)), gloss: x.fr, voice: x.voice, to: '/expression/${x.th.id}/${x.i + 1}');
  @override
  Widget build(BuildContext context) => ColoredBox(
    color: known ? context.pal.goodbg : Colors.transparent,
    child: Padding(
      padding: const EdgeInsets.only(left: 12, right: 10),
      child: Row(
        children: [
          if (voice != null) Say(voice!.$1, voice!.$2),
          Expanded(
            child: Pressable(
              onTap: to == null ? null : () => go(to!),
              child: Padding(
                padding: const EdgeInsets.fromLTRB(12, 10, 4, 10),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Wrap(crossAxisAlignment: WrapCrossAlignment.end, spacing: 10, children: [face, if (reading.isNotEmpty) Text(reading, style: jp(16, b: false, c: context.pal.muted, h: 1.5))]),
                    Text(gloss, style: ui(16, h: 1.25)),
                  ],
                ),
              ),
            ),
          ),
          ?end,
        ],
      ),
    ),
  );
}

/// A sign and its caption, green once learnt.
class SignTile extends StatelessWidget {
  final Widget sign;
  final String caption;
  final bool known;
  final VoidCallback onTap;
  const SignTile({super.key, required this.sign, required this.caption, required this.known, required this.onTap});
  static const height = 88.0;
  factory SignTile.kana(Kana k) => SignTile(sign: Text(k.c, maxLines: 1, style: jp(34, h: 1.2)), caption: k.ro, known: store.knows(k), onTap: () => Voice.play(k.a, k.c));
  factory SignTile.kanji(Kanji k) => SignTile(sign: Text(k.c, style: jp(38, h: 1.2)), caption: firstOf(k.fr), known: store.knows(k), onTap: () => go('/kanji/${k.c}'));
  factory SignTile.radical(Radical x) => SignTile(sign: Shape(x, s: 42), caption: firstOf(x.fr), known: store.knows(x), onTap: () => go('/radical/${x.n}'));
  @override
  Widget build(BuildContext context) {
    final p = context.pal;
    return Semantics(
      button: true,
      child: GestureDetector(
        onTap: onTap,
        child: Container(
          height: height,
          padding: const EdgeInsets.symmetric(horizontal: 4),
          decoration: BoxDecoration(color: known ? p.goodbg : p.surface, border: Border.all(color: known ? p.good : p.rule, width: 2), borderRadius: BorderRadius.circular(16)),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              FittedBox(fit: BoxFit.scaleDown, child: sign),
              Text(caption, maxLines: 1, overflow: TextOverflow.ellipsis, textAlign: TextAlign.center, style: ui(14, c: p.muted, h: 1.3)),
            ],
          ),
        ),
      ),
    );
  }
}

List<Widget> signs(BuildContext context, Iterable<Item> xs) => tileRows(context, 74, SignTile.height, [
  for (final x in xs)
    switch (x) {
      Kana() => SignTile.kana(x),
      Kanji() => SignTile.kanji(x),
      Radical() => SignTile.radical(x),
      _ => const SizedBox.shrink(),
    },
]);

/// Kanji with their full meaning, two or three on a line.
class KanjiTiles extends StatelessWidget {
  final Iterable<Kanji> ks;
  const KanjiTiles(this.ks, {super.key});
  @override
  Widget build(BuildContext context) => Tiles.auto(
    min: 96,
    children: [
      for (final k in ks)
        Tactile(
          onTap: () => go('/kanji/${k.c}'),
          radius: 16,
          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 8),
          child: Column(children: [Text(k.c, style: jp(38, h: 1.2)), Text(k.fr, textAlign: TextAlign.center, maxLines: 3, overflow: TextOverflow.ellipsis, style: ui(14, c: context.pal.muted, h: 1.2))]),
        ),
    ],
  );
}

/// What was missed, or all that a series holds.
List<Widget> itemsOf(BuildContext context, List<Item> xs) => switch (xs.firstOrNull) {
  Expr() => slices([for (final x in xs) ItemRow.expr(x as Expr)]),
  Word() => slices([for (final x in xs) ItemRow.word(x as Word, colour: true)]),
  _ => signs(context, xs),
};

// ---------- a run
class Series extends StatelessWidget {
  final String kind, id;
  final int step;
  const Series(this.kind, this.id, this.step, {super.key});
  @override
  Widget build(BuildContext context) {
    final d = D.deck(kind, id), info = steps[kind]![step];
    if (d == null || info == null) return const Screen(children: [Bar('Série introuvable')]);
    void hear(Item x) {
      if (x.voice case (final a, final t)) Voice.play(a, t);
    }

    final front = switch (kind) {
      'expr' || 'words' => step == 2,
      'kana' => step != 1,
      _ => false,
    };
    return CardRun<Item>(
      draw: () => step == 1 ? [...d.items] : ([...d.items]..shuffle()),
      keyOf: (x) => x.key,
      ask: info.ask,
      tint: tintOf(d.n),
      mark: d.mark(step),
      aids: switch (kind) {
        'kana' || 'radicals' => false,
        'kanji' => step != 3,
        _ => true,
      },
      hearFront: front ? hear : null,
      hearBack: front
          ? null
          : (x) {
              if (x is! Kanji) return hear(x);
              final w = step == 2 ? wordFor(x) : null;
              if (w != null) hear(w);
            },
      card: (x, play) => switch (x) {
        Expr() => ExprCard(x, step, play),
        Word() => WordCard(x, step, play, d: d),
        Kana() => KanaCard(x, step, play, d: d),
        Kanji() => KanjiCard(x, step, play),
        Radical() => RadicalCard(x, step, play),
        Grammar() => const SizedBox.shrink(),
      },
      end: (_, missed) => SeriesEnd(
        d,
        step,
        name: switch (kind) {
          'expr' => d.fr,
          'words' => 'Mots ${d.line}',
          'kanji' => 'Kanji ${d.line}',
          'radicals' => 'Radicaux',
          _ => d.jp == 'カタカナ' ? 'Katakana' : 'Hiragana',
        },
        missed: missed.length,
        praise: switch ((kind, step)) {
          ('expr', 3) => 'Vous sauriez les dire sur place.',
          ('words', 3) => 'Vous sauriez les dire sans aide.',
          ('kanji', 3) => 'Vous sauriez les écrire sans modèle.',
          ('radicals', 2) => 'Vous les repérez dans un kanji inconnu.',
          _ => 'Rien à reprendre.',
        },
        suite: kind == 'expr' ? 'Thème suivant' : 'Suite',
        nx: store.next(kind, switch (kind) {
          'expr' || 'radicals' => '',
          'kana' => d.c == 'カ' ? 'katakana' : 'hiragana',
          _ => d.line,
        }),
        children: [Builder(builder: (context) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: _plain(itemsOf(context, missed))))],
      ),
    );
  }

  static List<Widget> _plain(List<Widget> xs) => [for (final x in xs) x is Close ? Padding(padding: EdgeInsets.only(top: x.by), child: x.child) : x];
}

/// The page of a series: its steps, its content.
class DeckPage extends StatelessWidget {
  final Deck d;
  final String again, unit;
  final List<Widget> bar, after, end;
  final String? note;
  const DeckPage(this.d, {super.key, required this.again, required this.unit, this.bar = const [], this.after = const [], this.end = const [], this.note});
  @override
  Widget build(BuildContext context) {
    final nx = store.nextStep(d), n = d.items.length;
    return Tint(
      tintOf(d.n),
      child: Screen(
        tab: d.kind == 'radicals' ? null : '/expressions',
        children: [
          Bar(d.fr, children: [Muted('${store.known(d.items)} / $n'), ...bar]),
          StepList(d),
          Cta(nx == null ? again : '${steps[d.kind]![nx]!.name} ${pl(n, 'carte')}', onTap: () => go(seriesPath(d, nx ?? 3))),
          ...after,
          H2('Les $n $unit', sub: note),
          ...itemsOf(context, d.items),
          ...end,
        ],
      ),
    );
  }
}

// ---------- expressions
/// The day's series.
class ExprPile extends StatelessWidget {
  final Deck<Expr> d;
  final int step;
  const ExprPile(this.d, this.step, {super.key});
  @override
  Widget build(BuildContext context) {
    final x = d.items.where((x) => !store.knows(x)).firstOrNull ?? d.items.first;
    return CardPile.of(d, step, [
      if (step == 1) ...[
        BigExpr(x),
        if (store.romaji) Romaji(x.ro),
      ] else ...[
        Text(step == 2 ? '聞く' : '話す', style: jp(48, h: 1.4)),
        PileHow(steps['expr']![step]!.how),
      ],
    ]);
  }
}

class Expressions extends StatelessWidget {
  const Expressions({super.key});
  @override
  Widget build(BuildContext context) {
    final all = D.themes.fold(0, (n, t) => n + t.p.length), k = D.themes.fold(0, (n, t) => n + store.known(t.p)), nx = store.next('expr');
    return Screen(
      tab: '/expressions',
      top: Top('会話', 'Expressions', sub: k > 0 ? '$k sur $all apprises' : '$all phrases prêtes à dire'),
      children: [
        const Kinds('expressions'),
        const SceneLink(),
        if (nx != null) ExprPile(nx.d as Deck<Expr>, nx.step),
        for (final (l, name) in [('N5', 'Pour commencer, N5'), ('N4', 'Au quotidien, N4'), ('N3', 'Plus à l’aise, N3')]) ...[
          H2(name),
          Tiles(
            children: [
              for (final d in D.exprDecks.where((d) => d.line == l))
                DeckTile(d, mark: Seal(d.c), title: d.fr, glimpse: Text(plain(d.jp), style: jp(16, b: false, c: context.pal.muted)), to: '/expressions/${d.id}'),
            ],
          ),
        ],
      ],
    );
  }
}

class ThemePage extends StatefulWidget {
  final String id;
  const ThemePage(this.id, {super.key});
  @override
  State<ThemePage> createState() => _ThemePageState();
}

class _ThemePageState extends State<ThemePage> {
  bool _quiz = false;
  @override
  Widget build(BuildContext context) {
    final d = D.deck('expr', widget.id) as Deck<Expr>?;
    if (d == null) return const Expressions();
    if (_quiz) return Quiz(d, close: () => setState(() => _quiz = false));
    return DeckPage(d, again: 'Redire toute la série', unit: 'expressions', after: [Ghost('Quiz à choix', onTap: () => setState(() => _quiz = true))]);
  }
}

class ExpressionPage extends StatelessWidget {
  final String id;
  final int n;
  const ExpressionPage(this.id, this.n, {super.key});
  @override
  Widget build(BuildContext context) {
    final d = D.deck('expr', id) as Deck<Expr>?, i = n - 1;
    if (d == null || i < 0 || i >= d.items.length) return const Expressions();
    final x = d.items[i];
    void to(int j) => replace('/expression/$id/${j + 1}');
    return Tint(
      tintOf(d.n),
      child: Screen(
        children: [
          Bar(d.fr, children: [Muted('$n / ${d.items.length}'), Fav(x.key)]),
          const Aids(),
          Phrase(x, key: ValueKey(x.key)),
          Two(Ghost('Précédente', onTap: i == 0 ? null : () => to(i - 1)), Ghost('Suivante', onTap: i == d.items.length - 1 ? null : () => to(i + 1))),
        ],
      ),
    );
  }
}

// ---------- by level: words and kanji
/// Level, then series or the whole list.
List<Widget> _choice(String path, String line, bool whole, String every) => [
  Kinds(path),
  Segments([for (final l in levels) (l, l)], line, (l) => l == line ? null : replace('/$path/$l${whole ? '/tous' : ''}')),
  Segments([(false, 'Séries de cartes'), (true, every)], whole, (v) => v == whole ? null : replace('/$path/$line${v ? '/tous' : ''}')),
];
Widget _allSeen(String what) => Bubble(mood: Mood.happy, title: 'Tous les $what sont vus', text: 'Ils reviennent maintenant dans vos révisions.');

class Words extends StatelessWidget {
  final String id;
  final bool all;
  const Words(this.id, {super.key, this.all = false});
  @override
  Widget build(BuildContext context) {
    final d = D.deck('words', id);
    if (d != null) {
      return DeckPage(
        d,
        again: 'Redire toute la série',
        unit: 'mots',
        bar: [LineBadge(d.line)],
        after: [if (!d.extra) Ghost('Leçon guidée, avec questions', onTap: () => go('/lecon/${d.id}/w'))],
        end: watch(d.id),
      );
    }
    final line = levels.contains(id) ? id : store.cardLevel, decks = D.wordDecks[line]!;
    final every = {for (final d in decks) ...d.items}, k = store.known(every), nx = store.next('words', line);
    final fresh = nx == null ? null : (nx.d.items.where((x) => !store.knows(x)).firstOrNull ?? nx.d.items.first) as Word;
    Widget tiles(bool extra) => Tiles(
      children: [
        for (final x in decks.where((x) => x.extra == extra))
          DeckTile(
            x,
            mark: Seal(x.c),
            title: x.fr,
            glimpse: Text(x.items.take(4).map((w) => firstMeaning(w.fr)).join(', '), maxLines: 1, overflow: TextOverflow.ellipsis, style: ui(16, c: context.pal.muted)),
            to: '/mots/${x.id}',
          ),
      ],
    );
    return Screen(
      tab: '/expressions',
      top: Top('単語', 'Mots', sub: k > 0 ? '${num3(k)} sur ${num3(every.length)} appris' : '${num3(every.length)} mots en $line', line: line),
      children: [
        ..._choice('mots', line, all, 'Tous les mots'),
        if (all) ...[
          const Muted('Touchez un mot pour sa fiche. En vert, ceux que vous avez appris.'),
          for (final d in decks) ...[H2(d.fr), ...slices(d.items.map((w) => ItemRow.word(w, colour: true)))],
        ] else ...[
          nx == null ? _allSeen('mots $line') : CardPile.of(nx.d, nx.step, [Text(fresh!.jp, style: jp(fresh.jp.length < 4 ? 64 : 38, h: 1.4)), PileHow(steps['words']![nx.step]!.how)]),
          H2(line == 'N5' || line == 'N4' ? 'Les thèmes $line' : 'Les séries $line, du plus courant au plus rare'),
          tiles(false),
          if (decks.any((d) => d.extra)) ...[
            H2('Pour la vie de tous les jours', sub: 'Des thèmes en plus, du niveau $line. Beaucoup de ces mots manquent aux listes du JLPT.'),
            tiles(true),
          ],
        ],
      ],
    );
  }
}

class Kanjis extends StatelessWidget {
  final String id;
  final bool all;
  const Kanjis(this.id, {super.key, this.all = false});
  @override
  Widget build(BuildContext context) {
    final d = D.deck('kanji', id);
    if (d != null) return DeckPage(d, again: 'Réécrire toute la série', unit: 'kanji', bar: [LineBadge(d.line)]);
    final line = levels.contains(id) ? id : store.cardLevel, decks = D.kanjiDecks[line]!;
    final every = [for (final d in decks) ...d.items], k = store.known(every), nx = store.next('kanji', line);
    return Screen(
      tab: '/expressions',
      top: Top('漢字', 'Kanji', sub: k > 0 ? '${num3(k)} sur ${num3(every.length)} appris' : '${num3(every.length)} kanji en $line', line: line),
      children: [
        ..._choice('kanjis', line, all, 'Tous les kanji'),
        if (all) ...[
          const GuideLink(),
          H2('Les ${num3(every.length)} kanji $line', sub: 'Touchez un kanji pour sa fiche. En vert, ceux que vous avez appris.'),
          ...signs(context, every),
        ] else ...[
          nx == null
              ? _allSeen('kanji $line')
              : CardPile.of(nx.d, nx.step, [Text((nx.d.items.where((x) => !store.knows(x)).firstOrNull ?? nx.d.items.first).face, style: jp(88, h: 1.2)), PileHow(steps['kanji']![nx.step]!.how)]),
          const GuideLink(),
          H2('Les séries $line'),
          for (var i = 0; i < decks.length; i += 2) _pair(context, i, [for (final x in decks.skip(i).take(2)) _tile(context, x)]),
        ],
      ],
    );
  }

  static Widget _pair(BuildContext context, int i, List<Widget> xs) => i == 0 ? Tiles(children: xs) : Close(Tiles(children: xs), by: 10);
  static Widget _tile(BuildContext context, Deck<Kanji> x) => DeckTile(
    x,
    mark: Builder(builder: (context) => Text(x.items.first.c, style: jp(34, c: context.tintText, h: 1.1))),
    title: x.fr,
    glimpse: Text(x.items.skip(1).take(6).map((k) => k.c).join(' '), maxLines: 1, overflow: TextOverflow.ellipsis, style: jp(16, b: false, c: context.pal.muted)),
    to: '/kanjis/${x.id}',
  );
}

// ---------- kana
class Kanas extends StatelessWidget {
  final String id;
  const Kanas(this.id, {super.key});
  @override
  Widget build(BuildContext context) {
    final d = D.deck('kana', id);
    if (d != null) {
      return DeckPage(
        d,
        again: 'Réécrire toute la série',
        unit: d.c == 'カ' ? 'katakana' : 'hiragana',
        note: 'Touchez un signe pour l’entendre.',
        after: [Ghost('Leçon guidée', onTap: () => go('/lecon/${d.id}/a'))],
      );
    }
    final s = id == 'hiragana' || id == 'katakana' ? id : store.next('kana', 'hiragana') != null ? 'hiragana' : 'katakana';
    final decks = D.kanaDecks.where((d) => (d.c == 'カ') == (s == 'katakana')).toList(), every = [for (final d in decks) ...d.items];
    final k = store.known(every), nx = store.next('kana', s);
    return Screen(
      tab: '/expressions',
      top: Top('仮名', 'Kana', sub: k > 0 ? '$k sur ${every.length} appris' : '${every.length} $s', line: 'K'),
      children: [
        const Kinds('kana'),
        Segments(const [('hiragana', 'Hiragana'), ('katakana', 'Katakana')], s, (x) => x == s ? null : replace('/kana/$x')),
        nx == null
            ? _allSeen(s)
            : CardPile.of(nx.d, nx.step, [Text((nx.d.items.where((x) => !store.knows(x)).firstOrNull ?? nx.d.items.first).face, style: jp(88, h: 1.2)), PileHow(steps['kana']![nx.step]!.how)]),
        const H2('Les séries'),
        Tiles(
          children: [
            for (final x in decks)
              DeckTile(
                x,
                mark: Builder(builder: (context) => Text(x.items.first.c, style: jp(34, c: context.tintText, h: 1.1))),
                title: x.fr,
                glimpse: Text(x.items.skip(1).take(6).map((k) => k.c).join(' '), maxLines: 1, overflow: TextOverflow.ellipsis, style: jp(16, b: false, c: context.pal.muted)),
                to: '/kana/${x.id}',
              ),
          ],
        ),
        const H2('Bien lire les kana'),
        RuleList(s),
      ],
    );
  }
}

// ---------- radicals
class Radicals extends StatelessWidget {
  final String id;
  const Radicals(this.id, {super.key});
  @override
  Widget build(BuildContext context) {
    final d = D.deck('radicals', id);
    if (d != null) return DeckPage(d, again: 'Réécrire toute la série', unit: 'radicaux');
    final nx = store.next('radicals'), p = context.pal;
    // Share of the kanji whose radical is known once this series and those before it are done.
    var seen = 0;
    final share = [for (final d in D.radicalDecks) ((seen += d.items.fold(0, (a, x) => a + x.ks.length)) * 100 / D.kanji.length).round()];
    return Screen(
      children: [
        Bar('Radicaux', children: [Muted('${store.known(D.radicals)} / ${D.radicals.length}')]),
        nx == null
            ? _allSeen('radicaux')
            : CardPile.of(nx.d, nx.step, [Shape((nx.d.items.where((x) => !store.knows(x)).firstOrNull ?? nx.d.items.first) as Radical, s: 92), const SizedBox(height: 4), PileHow(steps['radicals']![nx.step]!.how)]),
        const H2('Les séries', sub: 'Du plus fréquent au plus rare. Le pourcentage dit dans combien de kanji de l’application vous reconnaîtrez le radical, une fois la série finie.'),
        Tiles(
          children: [
            for (final (i, x) in D.radicalDecks.indexed)
              DeckTile(
                x,
                mark: Text('${share[i]} %', style: hd(24, x: true)),
                title: x.fr.replaceFirst('Radicaux ', ''),
                glimpse: Padding(
                  padding: const EdgeInsets.only(top: 6),
                  child: FittedBox(fit: BoxFit.scaleDown, child: Row(children: gaps(9, [for (final r in x.items.take(min(4, x.items.length))) Shape(r, s: 28, color: p.ink)]))),
                ),
                to: '/radicaux/${x.id}',
              ),
          ],
        ),
        Ghost('Comprendre la structure des kanji', onTap: () => go('/structure')),
      ],
    );
  }
}

/// Japanese on one line, without readings.
Widget plainJ(String t, {double size = 16}) => J(t, mode: Furi.none, style: jp(size));
