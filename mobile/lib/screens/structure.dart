import 'package:flutter/material.dart';

import '../core/content.dart';
import '../core/look.dart';
import '../core/nav.dart';
import '../core/store.dart';
import '../ui/drawing.dart';
import '../ui/japanese.dart';
import '../ui/parts.dart';
import '../ui/scene.dart';
import 'decks.dart';

/// Kanji with their parts in colour.
List<Widget> _tiles(BuildContext context, Iterable<Kanji> ks, {Show show = Show.all}) => tileRows(context, 74, SignTile.height, [
  for (final k in ks) SignTile(sign: Painted(k.c, s: 46, show: show), caption: firstOf(k.fr), known: store.knows(k), onTap: () => go('/kanji/${k.c}')),
]);

/// The way into the guide, from the kanji cards.
class GuideLink extends StatelessWidget {
  const GuideLink({super.key});
  @override
  Widget build(BuildContext context) {
    final k = store.known(D.radicals), n = D.radicals.length;
    return Rows([
      Entry('部', 'Structure des kanji', 'Places, origines, lectures', onTap: () => go('/structure')),
      Entry('札', 'Cartes des radicaux', k > 0 ? '$k sur $n appris' : 'Les $n plus fréquents', onTap: () => go('/radicaux')),
    ]);
  }
}

const _places = [
  ('休', 'へん', 'hen', 'à gauche'),
  ('別', 'つくり', 'tsukuri', 'à droite'),
  ('花', 'かんむり', 'kanmuri', 'en haut'),
  ('思', 'あし', 'ashi', 'en bas'),
  ('店', 'たれ', 'tare', 'en haut et à gauche'),
  ('道', 'にょう', 'nyō', 'à gauche et en bas'),
  ('国', 'かまえ', 'kamae', 'tout autour'),
];
const _origins = [
  ('象形[しょうけい]', 'Un dessin', 'L’objet lui-même, simplifié au fil des siècles : la montagne, l’arbre, la rivière, l’œil.', '山木川目'),
  ('指事[しじ]', 'Une idée', 'Un signe pour ce qui ne se dessine pas : un, au-dessus, au-dessous. 本 marque la racine de l’arbre.', '一上下本'),
  ('会意[かいい]', 'Deux sens réunis', 'Une personne contre un arbre se repose. Trois arbres font une forêt. La force dans la rizière, c’est l’homme.', '休森男明'),
  ('形声[けいせい]', 'Un sens et un son', 'La famille la plus nombreuse. Le radical donne le thème, l’autre partie rappelle la lecture.', '時語持花'),
];
const _families = [('青', 'せい'), ('交', 'こう'), ('反', 'はん')];
const _shown = 30;

class Structure extends StatefulWidget {
  const Structure({super.key});
  @override
  State<Structure> createState() => _StructureState();
}

class _StructureState extends State<Structure> {
  bool _all = false;
  @override
  Widget build(BuildContext context) {
    final p = context.pal, rs = D.radicalsByUse;
    final share = (rs.take(_shown).fold(0, (n, r) => n + D.withRadical(r.n).length) * 100 / D.kanji.length).round();
    Widget fact(String t, Color c, String x) => SizedBox(
      width: double.infinity,
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(t, style: ui(17, b: true, c: c)), J(x, mode: Furi.all, mix: true, style: ui(17))]),
    );
    return Screen(
      children: [
        const Bar('Comment un kanji est construit'),
        Bubble(
          mood: Mood.happy,
          text: 'Un kanji s’assemble comme un train : les mêmes pièces reviennent partout. Avec $_shown radicaux, vous reconnaissez déjà une pièce dans $share % des kanji de l’application.',
        ),
        Panel(
          child: Column(
            children: gaps(12, [
              const Painted('時', s: 132),
              fact('Le radical donne le thème', p.cta, '日, le soleil : il est question de temps.'),
              fact('L’autre partie aide à lire', p.sound, '寺 se lit じ, et 時 aussi.'),
            ]),
          ),
        ),
        const Muted('L’indice de lecture n’est pas garanti : les sons ont changé avec les siècles. L’application ne le signale que lorsqu’il est encore exact.'),
        const Muted('Le radical est aussi la rubrique où un dictionnaire range le kanji. Il n’indique pas toujours le sens, et certains dictionnaires en choisissent un autre.'),
        const H2('Où se place le radical'),
        Tiles(
          children: [
            for (final (c, kana, ro, fr) in _places)
              Tactile(
                onTap: () => go('/kanji/$c'),
                padding: const EdgeInsets.fromLTRB(8, 12, 8, 14),
                child: Column(
                  children: gaps(4, [
                    Painted(c, s: 84, show: Show.radical),
                    Text(capital(fr), textAlign: TextAlign.center, style: ui(17, b: true, h: 1.2)),
                    Text('$kana, $ro', textAlign: TextAlign.center, style: ui(15, c: p.muted)),
                  ]),
                ),
              ),
          ],
        ),
        const H2('Quatre façons de créer un kanji'),
        for (final (name, fr, text, ks) in _origins) ...[
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Wrap(crossAxisAlignment: WrapCrossAlignment.end, spacing: 10, children: [Text(fr, style: hd(20)), J(name, mode: Furi.all, style: jp(16, b: false, c: p.muted))]),
              const SizedBox(height: 4),
              Text(text, style: ui(17)),
            ],
          ),
          ..._tiles(context, [for (final c in ks.split('')) D.kanji[c]!]),
        ],
        const H2('Des familles de lecture'),
        Text('Quand une même partie garde sa lecture d’un kanji à l’autre, en apprendre un en fait lire plusieurs.', style: ui(17)),
        for (final (el, sound) in _families) ...[
          Text.rich(TextSpan(style: jp(20), children: [TextSpan(text: '$el '), TextSpan(text: sound, style: TextStyle(color: p.sound))])),
          ..._tiles(context, D.soundFamily(el, sound)),
        ],
        const H2('Deux sortes de lecture'),
        Panel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: gaps(14, [
              fact('Japonaise, kun', p.ink, 'Le kanji est seul ou suivi de hiragana : 食[た]べる, 山[やま]. Ces hiragana portent la conjugaison.'),
              fact('Chinoise, on', p.ink, 'Le kanji s’accroche à un autre : 食事[しょくじ], 火山[かざん].'),
            ]),
          ),
        ),
        const Muted('C’est une tendance, avec de nombreuses exceptions.'),
        const H2('Les radicaux les plus utiles', sub: 'Classés selon le nombre de kanji de l’application qui les contiennent comme radical.'),
        Cta('Les apprendre en cartes', onTap: () => go('/radicaux')),
        ...tileRows(context, 98, 118, [
          for (final r in _all ? rs : rs.take(_shown))
            Tactile(
              onTap: () => go('/radical/${r.n}'),
              radius: 16,
              depth: 0,
              padding: const EdgeInsets.all(6),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  switch (D.shapes(r.n).firstOrNull) {
                    final s? => Cut(s.c, D.build[s.c]!.strokes, s: 46, color: p.cta),
                    _ => Text(r.c, style: jp(38, h: 1.2)),
                  },
                  Text(firstOf(r.fr), textAlign: TextAlign.center, maxLines: 2, overflow: TextOverflow.ellipsis, style: ui(15, b: true, h: 1.15)),
                  Muted('${D.withRadical(r.n).length} kanji', size: 13),
                ],
              ),
            ),
        ]),
        Ghost(_all ? 'Garder les $_shown premiers' : 'Voir les ${rs.length} radicaux', onTap: () => setState(() => _all = !_all)),
      ],
    );
  }
}

class RadicalPage extends StatelessWidget {
  final int n;
  const RadicalPage(this.n, {super.key});
  @override
  Widget build(BuildContext context) {
    final r = D.radInfo[n], p = context.pal;
    if (r == null) return const Structure();
    final ks = D.withRadical(n), forms = D.shapes(n);
    return Screen(
      children: [
        Bar(capital(firstOf(r.fr)), children: [Muted('Radical $n')]),
        Panel(
          child: Column(
            children: gaps(12, [
              Wrap(
                alignment: WrapAlignment.center,
                spacing: 20,
                runSpacing: 12,
                children: [
                  for (final s in forms)
                    Column(
                      children: [
                        Cut(s.c, D.build[s.c]!.strokes, s: forms.length > 2 ? 68 : 96, color: p.cta),
                        if (forms.length > 1) ...[Muted(s.name, size: 15, align: TextAlign.center), Muted('${s.n} kanji', size: 15)],
                      ],
                    ),
                  if (forms.isEmpty) Text(r.c, style: jp(80)),
                ],
              ),
              Text(r.fr, textAlign: TextAlign.center, style: ui(20, b: true)),
              if (forms.length < 2) Muted('En japonais : ${r.s.firstOrNull?[1] ?? r.jp}'),
              if (forms.length == 1 && r.s.isNotEmpty) Voices(r.s[0][2], r.s[0][1]),
              if (forms.length > 1) Text('C’est le même radical : sa forme change selon sa place dans le kanji.', textAlign: TextAlign.center, style: ui(16)),
            ]),
          ),
        ),
        H2('${ks.length} kanji avec ce radical'),
        for (final l in levels)
          if (ks.any((k) => k.line == l)) ...[
            Align(alignment: Alignment.centerLeft, child: LineBadge(l)),
            ..._tiles(context, ks.where((k) => k.line == l), show: Show.radical),
          ],
      ],
    );
  }
}
