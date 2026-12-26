import 'dart:math';

import 'package:flutter/material.dart';

import '../core/content.dart';
import '../core/look.dart';
import '../core/nav.dart';
import '../core/store.dart';
import '../ui/cards.dart';
import '../ui/parts.dart';
import '../ui/scene.dart';
import 'decks.dart';
import 'immersion.dart';

const _blurb = {
  'K': 'Lire les deux alphabets',
  'N5': 'Les bases du quotidien',
  'N4': 'Tenir une conversation simple',
  'N3': 'Vocabulaire et kanji courants',
  'N2': 'Vocabulaire et kanji avancés',
  'N1': 'Vocabulaire et kanji experts',
};

/// Seal and colour of each part of a station.
const partSeals = {'a': ('仮', 'kana'), 'w': ('語', 'voc'), 'k': ('漢', 'kan'), 'g': ('文', 'gra')};
bool partDone(Station s, String p) => store.done.contains('${s.id}/$p');
bool _full(Station s) => s.parts.every((p) => partDone(s, p));
String _hello(int h) => h < 4 || h >= 18
    ? 'こんばんは'
    : h < 11
    ? 'おはよう'
    : 'こんにちは';

/// Progress bar of a skill or a level.
class Gauge extends StatelessWidget {
  final double v;
  final Color color;
  final double height;
  const Gauge(this.v, this.color, {super.key, this.height = 9});
  @override
  Widget build(BuildContext context) => Container(
    height: height,
    clipBehavior: Clip.antiAlias,
    decoration: BoxDecoration(color: context.pal.soft, borderRadius: BorderRadius.circular(height)),
    child: FractionallySizedBox(
      alignment: Alignment.centerLeft,
      widthFactor: v.isNaN ? 0 : v.clamp(0, 1),
      child: DecoratedBox(decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(height))),
    ),
  );
}

class Home extends StatefulWidget {
  const Home({super.key});
  @override
  State<Home> createState() => _HomeState();
}

class _HomeState extends State<Home> {
  bool _all = false;
  final _scroll = ScrollController();
  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final p = context.pal, level = store.level, line = D.lines[level]!;
    final at = line.indexWhere((s) => !_full(s)), over = at < 0, st = line[over ? line.length - 1 : at];
    final left = line.where((s) => !_full(s)).length, gone = line.length - left, n = store.due.length, now = store.today, run = store.streak;
    final exam = DateTime.tryParse(store.examDate);
    final days = exam == null ? 0 : (exam.difference(DateTime.now()).inHours / 24).ceil();
    final nextPart = st.parts.where((x) => !partDone(st, x)).firstOrNull, begun = st.parts.any((x) => partDone(st, x));
    final from = _all ? 0 : max(0, (over ? line.length : at) - 1), show = _all ? line : line.skip(from).take(6).toList();
    final expr = store.next('expr'), words = level == 'K' ? null : store.next('words', level), kanji = level == 'K' ? null : store.next('kanji', level);
    final kana = level == 'K' ? store.next('kana', 'hiragana') ?? store.next('kana', 'katakana') : null;
    Widget facts() => Container(
      decoration: BoxDecoration(color: p.glass, border: Border.all(color: p.rule, width: 2), borderRadius: BorderRadius.circular(18)),
      child: IntrinsicHeight(
        child: Row(
          children: [
            for (final (i, (v, label, to)) in [
              ('$run', '${run > 1 ? 'jours' : 'jour'} d’affilée', '/profil'),
              ('$now', '${now > 1 ? 'exercices' : 'exercice'} aujourd’hui', '/reviser'),
              (days > 0 ? '$days' : '?', days > 0 ? '${days > 1 ? 'jours' : 'jour'} avant l’examen' : 'date d’examen', exam == null ? '/profil' : '/examen'),
            ].indexed)
              Expanded(
                child: Container(
                  decoration: BoxDecoration(border: i == 0 ? null : Border(left: BorderSide(color: p.rule, width: 2))),
                  child: Pressable(
                    onTap: () => go(to),
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(6, 8, 6, 10),
                      child: Column(
                        children: [
                          Text(v, style: hd(context.small ? 22 : 26, x: true)),
                          Text(label, textAlign: TextAlign.center, style: ui(14, b: true, c: p.muted, h: 1.2)),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
    return LineTint(
      level,
      child: Screen(
        tab: '/',
        controller: _scroll,
        top: Column(
          children: [
            Stack(
              clipBehavior: Clip.none,
              children: [
                Padding(
                  padding: const EdgeInsets.only(bottom: 34),
                  child: Scene(
                    key: ValueKey(level),
                    line: level,
                    tall: true,
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Semantics(header: true, child: Text(_hello(DateTime.now().hour), style: jp(34, h: 1.2))),
                            Text(store.user.isEmpty ? 'Bienvenue à bord' : store.user, style: ui(17, b: true)),
                          ],
                        ),
                      ),
                      Stack(
                        children: [
                          RoundButton(icon: Icons.person_outline_rounded, label: 'Profil et réglages', color: p.glass, fg: p.ink, onTap: () => go('/profil')),
                          if (store.cutOff || store.token.isNotEmpty && store.pending > 0)
                            Positioned(
                              right: 1,
                              top: 1,
                              child: Container(width: 12, height: 12, decoration: BoxDecoration(color: p.cta, shape: BoxShape.circle, border: Border.all(color: p.surface, width: 2))),
                            ),
                        ],
                      ),
                    ],
                  ),
                ),
                Positioned(left: sideOf(context), right: sideOf(context), bottom: 0, child: facts()),
              ],
            ),
          ],
        ),
        children: [
          if (expr != null) ...[const H2('Vos expressions du jour'), ExprPile(expr.d as Deck<Expr>, expr.step)],
          if (kana != null)
            NextSeries(kana.d, kana.step, big: _fresh(kana.d).face[0], title: '${(kana.d.items.first as Kana).katakana ? 'Katakana' : 'Hiragana'} : ${lower(kana.d.fr)}'),
          if (words != null) NextSeries(words.d, words.step, big: words.d.c, title: 'Mots $level : ${words.d.fr}'),
          if (kanji != null) NextSeries(kanji.d, kanji.step, big: _fresh(kanji.d).face, title: '${kanji.d.fr} du $level'),
          const NextScene(),
          if (n > 0)
            Tactile(
              onTap: () => go('/cartes'),
              color: p.night,
              edge: p.nighte,
              width: 0,
              depth: 5,
              radius: 18,
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
              child: Row(
                children: [
                  Text('$n', style: hd(34, x: true, c: cream)),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [Text(n > 1 ? 'cartes à réviser' : 'carte à réviser', style: ui(18, b: true, c: cream, h: 1.2)), Text('Juste avant de les oublier', style: ui(15, c: cream))],
                    ),
                  ),
                  const Icon(Icons.chevron_right_rounded, color: cream),
                ],
              ),
            ),
          const H2('Le parcours JLPT'),
          _levels(context),
          over || nextPart == null
              ? Bubble(
                  mood: Mood.happy,
                  title: 'Terminus !',
                  text: 'Toute la ligne ${lineName(level)} est parcourue. Un examen blanc pour vérifier ?',
                  children: [Ghost('Passer un examen', onTap: () => go('/examen'))],
                )
              : Bubble(
                  mood: now > 0 ? Mood.happy : Mood.calm,
                  title: begun ? 'On continue ?' : 'En voiture !',
                  text: '« ${st.fr} », partie ${partNames[nextPart]!.toLowerCase()}.',
                  children: [Ghost(begun ? 'Continuer' : 'Commencer', onTap: () => go('/lecon/${st.id}/$nextPart'))],
                ),
          Tactile(
            onTap: () => go('/station/${st.id}'),
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 16),
            child: Column(
              children: [
                Row(
                  children: [
                    Expanded(child: Text('${over ? 'Terminus' : 'Prochain arrêt'} : ${store.romaji ? st.ro : st.kana}', style: hd(19))),
                    Muted('$gone sur ${line.length}', size: 15),
                  ],
                ),
                const SizedBox(height: 24),
                _Track(gone / line.length),
              ],
            ),
          ),
          if (days > 0 && left > 0)
            Muted('Pour finir la ligne ${lineName(level)} à temps : ${left / days >= 1 ? '${pl((left / days).ceil(), 'station')} par jour' : '${pl((left / (days / 7)).ceil(), 'station')} par semaine'}.'),
          H2('Leçons du niveau ${lineName(level)}'),
          Tiles(
            gap: 14,
            children: [
              for (final x in ['a', 'w', 'k', 'g'])
                if (line.any((s) => s.parts.contains(x))) _shop(context, x, line),
            ],
          ),
          H2(_blurb[level]!),
          for (final (i, s) in show.indexed) i == 0 ? _Stop(s, s == st && !over, true, s == show.last) : Close(_Stop(s, s == st && !over, false, s == show.last)),
          if (_all || line.length > show.length) Ghost(_all ? 'Réduire la ligne' : 'Voir les ${line.length} stations', onTap: () => setState(() => _all = !_all)),
        ],
      ),
    );
  }

  static Item _fresh(Deck d) => d.items.where((x) => !store.knows(x)).firstOrNull ?? d.items.first;

  Widget _levels(BuildContext context) {
    final p = context.pal;
    return Row(
      children: gaps(6, [
        for (final l in lines)
          Expanded(
            child: () {
              final on = store.level == l, c = lineColors[l]!, fg = !on ? p.ink : l == 'N3' ? night : Colors.white;
              return Tactile(
                label: 'Ligne ${lineName(l)}',
                selected: on,
                onTap: () {
                  setState(() => _all = false);
                  store.set({'level': l});
                  if (_scroll.hasClients) _scroll.jumpTo(0);
                },
                color: on ? c : null,
                border: on ? c : null,
                depth: on ? 0 : 3,
                radius: 14,
                child: SizedBox(
                  height: 42,
                  child: Stack(
                    alignment: Alignment.center,
                    children: [
                      Positioned(top: 7, child: Text(l == 'K' ? 'かな' : l, style: hd(17, c: fg, h: 1.2))),
                      Positioned(bottom: 4, left: 12, right: 12, child: Container(height: 4, decoration: BoxDecoration(color: on ? fg : c, borderRadius: BorderRadius.circular(2)))),
                    ],
                  ),
                ),
              );
            }(),
          ),
      ]),
    );
  }

  /// One workshop per skill: progress on the line, and a way into the next lesson of that kind.
  Widget _shop(BuildContext context, String x, List<Station> line) {
    final all = line.where((s) => s.parts.contains(x)).toList(), next = all.where((s) => !partDone(s, x)).firstOrNull;
    final k = all.where((s) => partDone(s, x)).length;
    final (seal, skill) = partSeals[x]!;
    final c = skillColors[skill]!;
    return Tactile(
      onTap: () => go('/lecon/${(next ?? all.first).id}/$x'),
      clip: true,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Noren(color: c),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(13, 11, 13, 13),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      Seal(seal, skill: skill, small: true),
                      const SizedBox(width: 8),
                      Expanded(child: FittedBox(alignment: Alignment.centerLeft, fit: BoxFit.scaleDown, child: Text(partNames[x]!, style: hd(17)))),
                    ],
                  ),
                  const SizedBox(height: 9),
                  Muted(next?.fr ?? 'Tout est fait. Refaire un tour ?', size: 14),
                  const Spacer(),
                  const SizedBox(height: 9),
                  Gauge(k / all.length, c),
                  const SizedBox(height: 6),
                  Muted('$k sur ${all.length}', size: 14),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _Track extends StatelessWidget {
  final double at;
  const _Track(this.at);
  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) => Stack(
      clipBehavior: Clip.none,
      children: [
        Gauge(max(at, 20 / box.maxWidth), context.lineColor, height: 20),
        Positioned(left: (box.maxWidth - 40) * at, top: -21, child: const Kippu(s: 40)),
      ],
    ),
  );
}

/// A station on the line.
class _Stop extends StatelessWidget {
  final Station s;
  final bool here, first, last;
  const _Stop(this.s, this.here, this.first, this.last);
  @override
  Widget build(BuildContext context) {
    final p = context.pal, ok = _full(s), c = context.lineColor;
    return IntrinsicHeight(
      child: Row(
        children: [
          SizedBox(
            width: 52,
            child: Stack(
              alignment: Alignment.center,
              children: [
                Positioned(
                  top: first ? 40 : 0,
                  bottom: last ? 40 : 0,
                  child: Container(width: 9, color: c),
                ),
                here
                    ? const Kippu(s: 50)
                    : Container(
                        width: 32,
                        height: 32,
                        decoration: BoxDecoration(shape: BoxShape.circle, color: ok ? c : p.surface, border: Border.all(color: c, width: 5)),
                        child: ok ? const Icon(Icons.check_rounded, size: 16, color: Colors.white) : null,
                      ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 6),
              child: Opacity(
                opacity: ok ? .8 : 1,
                child: Tactile(
                  onTap: () => go('/station/${s.id}'),
                  radius: 16,
                  color: here ? p.goldbg : null,
                  border: here ? c : null,
                  width: here ? 3 : 2,
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(minHeight: 44),
                    child: Row(
                      children: [
                        Expanded(
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [Text(s.fr, style: ui(18, b: true, h: 1.2)), Muted(store.romaji ? s.ro : s.kana, size: 15)],
                          ),
                        ),
                        const SizedBox(width: 10),
                        ConstrainedBox(
                          constraints: const BoxConstraints(maxWidth: 110),
                          child: Text(s.jp, textAlign: TextAlign.right, style: jp(s.jp.length > 3 ? 18 : 25, h: 1.2)),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class Welcome extends StatefulWidget {
  const Welcome({super.key});
  @override
  State<Welcome> createState() => _WelcomeState();
}

class _WelcomeState extends State<Welcome> {
  String _l = 'K';
  @override
  Widget build(BuildContext context) => Screen(
    top: Scene(
      key: ValueKey(_l),
      line: _l,
      tall: true,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [Text('ようこそ', style: jp(34, h: 1.2)), Text('Bienvenue sur Nihongo Line', style: ui(17, b: true))],
          ),
        ),
      ],
    ),
    children: [
      const Bubble(mood: Mood.happy, title: 'Où montez-vous ?', text: 'Je suis Kippu, votre chef de gare. Choisissez votre ligne, vous pourrez en changer.'),
      Rows([
        for (final x in lines)
          Pressable(
            onTap: () => setState(() => _l = x),
            child: Container(
              color: _l == x ? context.pal.soft : null,
              constraints: const BoxConstraints(minHeight: 60),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
              child: Row(
                children: [
                  LineBadge(x),
                  const SizedBox(width: 14),
                  Expanded(child: Text(x == 'K' ? 'Je débute, je ne lis pas les kana' : _blurb[x]!, style: ui(17, b: _l == x))),
                  if (_l == x) const Icon(Icons.check_rounded),
                ],
              ),
            ),
          ),
      ]),
      Cta('Partir de la ligne ${lineName(_l)}', onTap: () => store.set({'welcomed': true, 'level': _l})),
      Ghost('J’ai déjà un profil sur le PC', onTap: () => go('/connexion')),
    ],
  );
}
