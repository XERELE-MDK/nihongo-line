import 'dart:math';

import 'package:flutter/material.dart';

import '../core/content.dart';
import '../core/look.dart';
import '../core/native.dart';
import '../core/nav.dart';
import '../core/store.dart';
import '../ui/cards.dart';
import '../ui/faces.dart';
import '../ui/japanese.dart';
import '../ui/parts.dart';
import '../ui/scene.dart';
import 'videos.dart';

const _mixTint = Color(0xFFC25A00);
bool _drilled(String id) => store.done.contains('V-$id');
VerbForm? _nextForm() => D.forms.where((f) => !_drilled(f.id)).firstOrNull;
Verb _verb(String jp) => D.verb(jp)!;

/// A verb as two coupled carriages: the first never changes, the second is swapped at each form.
class Coupled extends StatelessWidget {
  final Verb v;
  final String f;
  final bool big;
  const Coupled(this.v, this.f, {super.key, this.big = false});
  @override
  Widget build(BuildContext context) {
    final p = context.pal, x = v.form(f), n = plain(x.stem + x.end).length;
    final size = !big
        ? 21.0
        : n < 7
        ? 38.0
        : n < 9
        ? 30.0
        : 25.0;
    Widget car(String t, bool end) => Container(
      padding: EdgeInsets.fromLTRB(big ? 10 : 6, big ? 4 : 1, big ? 10 : 6, big ? 6 : 2),
      decoration: BoxDecoration(color: end ? p.cta : p.surface, border: Border.all(color: end ? p.cta : p.rule, width: 2), borderRadius: BorderRadius.circular(big ? 12 : 9)),
      child: J(t, mode: Furi.all, style: jp(size, c: end ? p.ctat : p.ink)),
    );
    return FittedBox(
      fit: BoxFit.scaleDown,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          if (x.stem.isNotEmpty) car(x.stem, false),
          if (x.stem.isNotEmpty && x.end.isNotEmpty) Container(width: big ? 10 : 6, height: big ? 4 : 3, margin: EdgeInsets.only(bottom: big ? 14 : 9), color: p.ink),
          if (x.end.isNotEmpty) car(x.end, true),
        ],
      ),
    );
  }
}

/// Dictionary form, then the form built from it.
class Change extends StatelessWidget {
  final Verb v;
  final String f;
  const Change(this.v, this.f, {super.key});
  @override
  Widget build(BuildContext context) {
    final p = context.pal, x = v.form(f);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        children: [
          Say(x.a, x.kana),
          const SizedBox(width: 8),
          Expanded(
            child: Wrap(
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: 6,
              runSpacing: 4,
              children: [
                if (f != 'dic') ...[J(v.j, mode: Furi.all, style: jp(21, b: false, c: p.muted)), Icon(Icons.chevron_right_rounded, size: 20, color: p.muted)],
                Coupled(v, f),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// A form on one line, its ending in colour.
class _Plain extends StatelessWidget {
  final Verb v;
  final String f;
  final double size;
  const _Plain(this.v, this.f, this.size);
  @override
  Widget build(BuildContext context) {
    final x = v.form(f);
    return FittedBox(
      fit: BoxFit.scaleDown,
      alignment: Alignment.centerLeft,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [if (x.stem.isNotEmpty) J(x.stem, style: jp(size)), if (x.end.isNotEmpty) J(x.end, style: jp(size, c: context.pal.cta))],
      ),
    );
  }
}

Widget _rule(String t, {double size = 17}) => J(t, mode: Furi.all, mix: true, style: ui(size));
Widget _voiced(BuildContext context, String j, String f, String a) => Padding(
  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
  child: Row(
    children: [
      Say(a, j),
      const SizedBox(width: 12),
      Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [J(j, mode: Furi.all, style: jp(19, b: false)), Muted(f, size: 15)])),
    ],
  ),
);

final _topics = <String, ({String seal, String title, String text, List<Widget> Function(BuildContext) page})>{
  'groupes': (seal: '組', title: 'Comment marche un verbe', text: 'Deux parties, trois groupes', page: _groups),
  'paires': (seal: '対', title: 'Ouvrir ou s’ouvrir', text: 'Les verbes qui vont par deux', page: _pairs),
  'respect': (seal: '敬', title: 'Les verbes de respect', text: 'Parler à un client, à un supérieur', page: _respect),
  'oral': (seal: '話', title: 'Les raccourcis de l’oral', text: 'てる, ちゃう, なきゃ', page: _spoken),
};

class Topic extends StatelessWidget {
  final String id;
  const Topic(this.id, {super.key});
  @override
  Widget build(BuildContext context) {
    final t = _topics[id];
    return t == null ? const Verbs() : Screen(children: [Bar(t.title), ...t.page(context), ...watch(id)]);
  }
}

const _first = 20;

class Verbs extends StatelessWidget {
  const Verbs({super.key});
  @override
  Widget build(BuildContext context) {
    final done = D.forms.where((f) => _drilled(f.id)).length, nx = _nextForm(), taberu = _verb('食べる'), p = context.pal;
    Widget formTile(VerbForm f) => Tactile(
      onTap: () => go('/forme/${f.id}'),
      radius: 16,
      color: _drilled(f.id) ? p.goodbg : null,
      border: _drilled(f.id) ? p.good : null,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [_Plain(taberu, f.id, 22), const Spacer(), const SizedBox(height: 6), Text(f.fr, style: ui(17, h: 1.2))]),
    );
    Widget verbTile(Verb v) => Tactile(
      onTap: () => go('/verbe/${v.written}'),
      radius: 16,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [J(v.j, style: jp(23)), Text(v.fr, style: ui(15, h: 1.2))]),
    );
    return Screen(
      tab: '/expressions',
      top: Top('動詞', 'Verbes', sub: done > 0 ? '$done formes travaillées sur ${D.forms.length}' : '${D.verbs.length} verbes, ${D.forms.length} formes'),
      children: [
        const Kinds('verbes'),
        nx == null
            ? const Bubble(mood: Mood.happy, title: 'Toutes les formes sont vues', text: 'Le mélange ci-dessous les garde en mémoire.')
            : CardPile(
                tint: tintOf(nx.n),
                seal: '動',
                title: nx.fr,
                to: '/exercice/${nx.id}',
                cta: 'Conjuguer ${pl(_deckFor(nx.id).length, 'verbe')}',
                children: [Padding(padding: const EdgeInsets.symmetric(vertical: 12), child: Coupled(taberu, nx.id, big: true))],
              ),
        if (done > 1) Ghost('Mélanger les $done formes déjà vues', onTap: () => go('/exercice/melange')),
        const H2('Comprendre'),
        Rows([
          for (final MapEntry(key: id, value: t) in _topics.entries) Entry(t.seal, t.title, t.text, onTap: () => go('/verbes/$id')),
          Entry('見', 'Cours en vidéo', 'Grammaire et verbes, par Julien Fontanier', onTap: () => go('/videos')),
        ]),
        const H2('Les formes à savoir d’abord'),
        Tiles(children: [for (final f in D.forms) if (f.l == 5) formTile(f)]),
        const H2('Pour aller plus loin, N4 et N3'),
        Tiles(children: [for (final f in D.forms) if (f.l < 5) formTile(f)]),
        const H2('Les $_first verbes à connaître d’abord'),
        Tiles(children: [for (final v in D.verbs.take(_first)) verbTile(v)]),
        H2('Les ${D.verbs.length - _first} suivants'),
        for (var i = _first; i < D.verbs.length; i += 10) i == _first ? Tiles(children: [for (final v in D.verbs.skip(i).take(10)) verbTile(v)]) : Close(Tiles(children: [for (final v in D.verbs.skip(i).take(10)) verbTile(v)]), by: 10),
      ],
    );
  }
}

// ---------- one form
/// Godan verbs worth showing: every ending when the rule depends on it, three of them otherwise.
List<String> _models(String f, int g) => switch (g) {
  5 when const {'te', 'ta', 'tara', 'teiru'}.contains(f) => const ['買う', '待つ', '帰る', '飲む', '遊ぶ', '死ぬ', '書く', '泳ぐ', '話す', '行く'],
  5 => f == 'cpas' ? const ['書く', '買う', '話す'] : const ['書く', '飲む', '買う'],
  1 => const ['食べる', '見る'],
  _ => const ['する', '来る'],
};

class FormPage extends StatelessWidget {
  final String id;
  const FormPage(this.id, {super.key});
  @override
  Widget build(BuildContext context) {
    final f = D.form(id), taberu = _verb('食べる');
    if (f == null) return const Verbs();
    final lesson = f.g == null ? null : D.lessonOf(f.g!);
    return Tint(
      tintOf(f.n),
      child: Screen(
        children: [
          Bar(f.fr, children: [LineBadge('N${f.l}')]),
          Panel(
            child: Column(
              children: gaps(12, [
                J(f.jp, mode: Furi.all, style: jp(18, b: false, c: context.pal.muted)),
                Coupled(taberu, id, big: true),
                if (store.romaji) Romaji(taberu.form(id).ro),
                SizedBox(width: double.infinity, child: _rule(f.u)),
              ]),
            ),
          ),
          Cta('S’entraîner sur ${pl(_deckFor(id).length, 'verbe')}', onTap: () => go('/exercice/$id')),
          const H2('La construire'),
          for (final g in [5, 1, 0])
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(groupNames[g]!, style: hd(18)),
                const SizedBox(height: 4),
                _rule(f.r[g]!),
                for (final v in _models(id, g)) Change(_verb(v), id),
              ],
            ),
          if (f.note != null) Bubble(children: [_rule(f.note!)]),
          const H2('Dans une phrase'),
          for (final e in f.e) Sentence(a: e.a, t: e.j, fr: e.f, child: J(e.j)),
          ...watch(id),
          if (lesson != null) Ghost('Leçon de grammaire sur ce point', onTap: () => go(lesson)),
        ],
      ),
    );
  }
}

// ---------- one verb
class VerbPage extends StatelessWidget {
  final String name;
  const VerbPage(this.name, {super.key});
  @override
  Widget build(BuildContext context) {
    final v = D.verb(name);
    if (v == null) return const Verbs();
    final dic = v.form('dic'), none = D.forms.where((f) => !v.has(f.id));
    Widget table(bool first) => Rows([
      for (final f in D.forms)
        if (v.has(f.id) && (f.l == 5) == first)
          () {
            final x = v.form(f.id);
            return Padding(
              padding: const EdgeInsets.only(left: 12, right: 10),
              child: Row(
                children: [
                  Say(x.a, x.kana),
                  Expanded(
                    child: Pressable(
                      onTap: () => go('/forme/${f.id}'),
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(12, 9, 0, 9),
                        child: Row(
                          children: [
                            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [_Plain(v, f.id, 23), Muted(store.romaji ? '${f.fr}, ${x.ro}' : f.fr, size: 15)])),
                            const Icon(Icons.chevron_right_rounded, size: 22),
                          ],
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            );
          }(),
    ]);
    return Screen(
      children: [
        Bar(capital(v.fr)),
        Panel(
          child: Column(
            children: gaps(10, [
              Coupled(v, 'dic', big: true),
              if (store.romaji) Romaji(dic.ro),
              Muted(groupNames[v.g]!),
              Voices(dic.a, dic.kana),
            ]),
          ),
        ),
        const Center(child: Aids()),
        Sentence(a: v.ca, t: v.c, fr: v.cf, child: J(v.c)),
        if (v.n != null) _rule(v.n!),
        const H2('Les formes à savoir d’abord'),
        table(true),
        if (D.forms.any((f) => f.l < 5 && v.has(f.id))) ...[const H2('N4 et N3'), table(false)],
        if (none.isNotEmpty) Muted('Inusité avec ce verbe : ${none.map((f) => f.fr.toLowerCase()).join(', ')}.'),
      ],
    );
  }
}

// ---------- practice
typedef _Asked = ({String key, Verb v, VerbForm f});

/// One verb of each kind, so that a dozen cards go through every ending.
List<Verb> _deckFor(String id) {
  final kinds = <String, List<Verb>>{};
  for (final v in D.verbs) {
    if (v.has(id)) kinds.putIfAbsent(v.kind, () => []).add(v);
  }
  final r = Random();
  return [for (final vs in kinds.values) vs[r.nextInt(vs.length)]];
}

List<_Asked> _asked(String id) {
  final f = D.form(id);
  if (f != null) return [for (final v in _deckFor(id)) (key: v.j, v: v, f: f)]..shuffle();
  final seen = D.forms.where((x) => _drilled(x.id)).toList(), fs = seen.isEmpty ? D.forms.take(4) : seen;
  final all = [for (final x in fs) for (final v in D.verbs) if (v.has(x.id)) (key: v.j + x.id, v: v, f: x)]..shuffle();
  return all.take(12).toList();
}

class Drill extends StatelessWidget {
  final String id;
  const Drill(this.id, {super.key});
  @override
  Widget build(BuildContext context) {
    final f = D.form(id);
    if (f == null && id != 'melange') return const Verbs();
    final tint = f == null ? _mixTint : tintOf(f.n), nx = _nextForm();
    return CardRun<_Asked>(
      free: true,
      draw: () => _asked(id),
      keyOf: (x) => x.key,
      ask: 'Conjuguez ce verbe',
      tint: tint,
      mark: 'V-$id',
      hearBack: (x) {
        final y = x.v.form(x.f.id);
        if (Voice.has(y.a)) Voice.play(y.a, y.kana);
      },
      card: _VerbCard.new,
      end: (all, missed) => RunEnd(
        name: f == null ? 'Mélange' : 'Verbes',
        total: all.length,
        missed: missed.length,
        praise: 'Rien à reprendre.',
        later: 'Relisez leur règle, puis refaites la série : les verbes changeront.',
        next: f != null && missed.isNotEmpty
            ? (label: 'Revoir la règle', to: '/forme/$id')
            : nx == null
            ? null
            : (label: 'Suite : ${nx.fr.toLowerCase()}', to: '/exercice/${nx.id}'),
        children: [for (final x in missed) Change(x.v, x.f.id)],
      ),
    );
  }
}

/// The dictionary form is asked from the ます form; every other one from the dictionary form.
class _VerbCard extends StatelessWidget {
  final _Asked x;
  final Play play;
  const _VerbCard(this.x, this.play);
  @override
  Widget build(BuildContext context) {
    final v = x.v, f = x.f, from = v.form(f.id == 'dic' ? 'masu' : 'dic'), to = v.form(f.id);
    return Tint(
      tintOf(f.n),
      child: FlashCard(
        play,
        seal: '動',
        corner: const Muted('Quel groupe ?', size: 15),
        backCorner: Muted(groupNames[v.g]!, size: 15),
        front: [
          J(from.stem + from.end, align: TextAlign.center, style: jp(from.kana.length < 5 ? 54 : 38)),
          if (store.romaji) Romaji(from.ro),
          Text(v.fr, textAlign: TextAlign.center, style: ui(20, b: true, h: 1.2)),
          Ask('${f.fr} ?'),
        ],
        back: [
          Coupled(v, f.id, big: true),
          if (store.romaji) Romaji(to.ro),
          Text(f.fr, textAlign: TextAlign.center, style: ui(20, b: true, h: 1.2)),
          Voices(to.a, to.kana),
          Apart(SizedBox(width: double.infinity, child: _rule(f.r[v.g]!, size: 16))),
        ],
      ),
    );
  }
}

// ---------- topics
const _vowels = [('か', 'a', 'nai', 'négatif'), ('き', 'i', 'masu', 'poli'), ('く', 'u', 'dic', 'dictionnaire'), ('け', 'e', 'pot', 'potentiel'), ('こ', 'o', 'vol', 'proposition')];
const _te = [('う つ る', 'って'), ('む ぶ ぬ', 'んで'), ('く', 'いて'), ('ぐ', 'いで'), ('す', 'して')];
const _tell = [
  ('Il ne finit pas par る', 'Groupe 1, toujours.'),
  ('Il finit par « aru », « uru » ou « oru »', 'Groupe 1 aussi, sauf する et 来[く]る.'),
  ('Il finit par « iru » ou « eru »', 'Groupe 2, le plus souvent.'),
];
Widget _changes(List<String> vs, String f) => Column(children: [for (final v in vs) Change(_verb(v), f)]);
List<Widget> _groups(BuildContext context) {
  final kaku = _verb('書く'), p = context.pal;
  return [
    const Bubble(
      mood: Mood.happy,
      text: 'Un verbe est un train de deux voitures. La première porte le sens et ne bouge pas. On change la seconde pour dire quand, si, ou avec quelle politesse.',
    ),
    Column(
      children: gaps(10, [
        for (final (f, t) in [('dic', 'manger'), ('masu', 'manger, poliment'), ('nai', 'ne pas manger'), ('tai', 'avoir envie de manger')])
          Column(children: [Coupled(_verb('食べる'), f, big: true), const SizedBox(height: 4), Muted(t)]),
      ]),
    ),
    const Text('Le verbe vient à la fin de la phrase et ne change ni avec la personne, ni avec le nombre : je, tu, nous, c’est la même forme.'),
    const H2('Groupe 2 : る tombe'),
    const Text('Le plus simple. Le verbe finit par « iru » ou « eru » : on retire る et on accroche la suite.'),
    _changes(['食べる', '見る', '起きる'], 'masu'),
    const H2('Groupe 1 : la dernière syllabe glisse'),
    const Text('Le plus nombreux. La dernière syllabe parcourt sa ligne du tableau des kana, et chaque voyelle ouvre des formes.'),
    Rows([
      for (final (kana, vowel, f, name) in _vowels)
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
          child: Row(
            children: [
              SizedBox(width: 48, child: Column(children: [Text(kana, style: jp(27, c: p.cta, h: 1.1)), Muted(vowel, size: 15)])),
              const SizedBox(width: 12),
              Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Coupled(kaku, f), Muted(name, size: 15)])),
              Say(kaku.form(f).a, kaku.form(f).kana),
            ],
          ),
        ),
    ]),
    const H2('Le cas de て'),
    const Text('Au groupe 1, la forme en て dépend de la dernière syllabe. Elle s’apprend par cœur.'),
    Tiles(
      children: [
        for (final (ends, te) in _te)
          Panel(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            child: FittedBox(fit: BoxFit.scaleDown, child: Row(children: [Text(ends, style: jp(18)), const SizedBox(width: 14), Text(te, style: jp(18, c: p.cta))])),
          ),
      ],
    ),
    Ghost('Voir la forme en て', onTap: () => go('/forme/te')),
    const H2('Les irréguliers : deux seulement'),
    Column(children: [for (final f in ['masu', 'nai', 'te', 'pot']) _changes(['する', '来る'], f)]),
    const H2('Reconnaître le groupe'),
    Panel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: gaps(12, [for (final (a, b) in _tell) Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(a, style: ui(17, b: true)), _rule(b)])]),
      ),
    ),
    const Text('Les faux amis : ces verbes en « iru » ou « eru » sont du groupe 1.'),
    _changes(['帰る', '入る', '走る', '知る', '切る'], 'masu'),
  ];
}

List<Widget> _pairs(BuildContext context) => [
  const Bubble(
    text: 'Le français dit « j’ouvre la porte » et « la porte s’ouvre ». Le japonais emploie deux verbes : l’un avec を, quand quelqu’un agit, l’autre avec が, quand la chose se fait.',
  ),
  for (final [a, fa, b, fb, va, vb] in D.pairs) Close(Rows([_voiced(context, a, fa, va), _voiced(context, b, fb, vb)]), by: 12),
];
List<Widget> _respect(BuildContext context) => [
  const Bubble(text: 'Au travail ou dans un magasin, quelques verbes changent entièrement. Le mot respectueux élève l’autre, le mot humble parle de soi.'),
  for (final [j, fr, up, low] in D.polite)
    Close(
      Panel(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Wrap(crossAxisAlignment: WrapCrossAlignment.end, spacing: 10, children: [J(j, mode: Furi.all, style: jp(19)), Muted(fr)]),
            for (final (who, t) in [('L’autre', up), ('Moi', low)])
              if (t.isNotEmpty)
                Row(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [SizedBox(width: 72, child: Muted(who, size: 15)), Expanded(child: J(t, mode: Furi.all, style: jp(20)))],
                ),
          ],
        ),
      ),
      by: 12,
    ),
];
List<Widget> _spoken(BuildContext context) => [
  const Bubble(mood: Mood.happy, text: 'Dans les films et entre amis, plusieurs formes se contractent. Reconnaissez-les, mais écrivez la forme complète.'),
  for (final [full, short, j, f, a] in D.oral)
    Close(
      Panel(
        padding: const EdgeInsets.fromLTRB(4, 12, 4, 4),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12),
              child: Wrap(
                crossAxisAlignment: WrapCrossAlignment.center,
                spacing: 8,
                children: [Text(full, style: jp(20, b: false, c: context.pal.muted)), Icon(Icons.chevron_right_rounded, size: 20, color: context.pal.muted), Text(short, style: jp(20, c: context.pal.cta))],
              ),
            ),
            _voiced(context, j, f, a),
          ],
        ),
      ),
      by: 12,
    ),
];
