import 'dart:math';

import 'package:flutter/material.dart';

import '../core/content.dart';
import '../core/engine.dart';
import '../core/look.dart';
import '../core/native.dart';
import '../core/nav.dart';
import '../core/store.dart';
import '../ui/cards.dart';
import '../ui/faces.dart';
import '../ui/japanese.dart';
import '../ui/parts.dart';
import '../ui/scene.dart';

class ReviewHome extends StatelessWidget {
  const ReviewHome({super.key});
  @override
  Widget build(BuildContext context) {
    final p = context.pal, n = store.due.length, cards = store.cards.length, top = store.week.reduce(max), now = DateTime.now();
    return Screen(
      tab: '/reviser',
      top: const Top('復習', 'Réviser', sub: 'Juste avant l’oubli'),
      children: [
        if (cards == 0)
          Bubble(
            mood: Mood.sleep,
            title: 'Rien à revoir',
            text: 'Vos expressions et vos mots arriveront ici, puis reviendront juste avant que vous ne les oubliiez.',
            children: [Cta('Voir les expressions', onTap: () => go('/expressions'))],
          )
        else ...[
          if (n > 0)
            Tactile(
              color: p.night,
              edge: p.nighte,
              width: 0,
              depth: 5,
              radius: 22,
              padding: const EdgeInsets.fromLTRB(18, 12, 18, 16),
              child: Column(
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [Text('$n', style: hd(66, x: true, c: cream, h: 1.1)), Text(n > 1 ? 'cartes à revoir' : 'carte à revoir', style: ui(18, b: true, c: cream))],
                        ),
                      ),
                      const Kippu(s: 104),
                    ],
                  ),
                  const SizedBox(height: 14),
                  Cta(n > _batch ? 'Réviser les $_batch plus urgentes' : 'Commencer la révision', onTap: () => go('/cartes')),
                ],
              ),
            )
          else
            const Bubble(mood: Mood.sleep, title: 'Tout est à jour', text: 'Revenez demain, ou avancez dans le parcours.'),
          const H2('Les sept prochains jours'),
          Panel(
            padding: const EdgeInsets.fromLTRB(12, 14, 12, 10),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: gaps(8, [
                for (final (i, v) in store.week.indexed)
                  Expanded(
                    child: Column(
                      children: gaps(4, [
                        Text('$v', style: ui(15, b: true)),
                        Container(height: max(3, v / max(1, top) * 84), decoration: BoxDecoration(color: i > 0 ? p.gold : p.cta, borderRadius: BorderRadius.circular(7))),
                        FittedBox(fit: BoxFit.scaleDown, child: Muted(i == 0 ? 'auj.' : weekdays[now.add(Duration(days: i)).weekday - 1], size: 13)),
                      ]),
                    ),
                  ),
              ]),
            ),
          ),
          const H2('Votre mémoire'),
          Text('${pl(cards, 'carte')} en cours, dont ${store.strong} bien ${store.strong > 1 ? 'ancrées' : 'ancrée'} (plus de trois semaines).', style: ui(17)),
        ],
        if (cards > 0 || store.favs.isNotEmpty) ...[
          const H2('Séances à part'),
          Rows([
            Entry('誤', 'Mes erreurs', store.misses.isEmpty ? 'Aucune erreur à corriger' : '${store.misses.length} à corriger', onTap: () => go('/liste/erreurs')),
            Entry(
              '愛',
              'Mes favoris',
              store.favs.isEmpty ? 'Touchez l’étoile d’une expression pour la garder ici' : '${store.favs.length} dans la liste',
              skill: 'oral',
              onTap: () => go('/liste/favoris'),
            ),
          ]),
        ],
      ],
    );
  }
}

const _batch = 30;

class Cards extends StatefulWidget {
  const Cards({super.key});
  @override
  State<Cards> createState() => _CardsState();
}

class _CardsState extends State<Cards> {
  late List<String> _q = store.due.take(_batch).toList();
  int _i = 0, _seen = 0, _again = 0;
  bool _open = false;
  var _hand = CardHand();

  Item? _x;
  int _visits = 0, _step = 1;
  List<int> _next = const [];
  (String, String)? _voice;
  bool _listen = false;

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

  /// An expression or a kanji turns up in a new form at each visit. A kanji has no voice of its own to listen to.
  void _arrive() {
    _open = false;
    _hand = CardHand();
    if (_i >= _q.length) return;
    final k = _q[_i], x = _x = D.byKey[k]!;
    _visits = store.cards[k]?[1] ?? 0;
    final turn = 1 + _visits % 3, mode = store.cardsMode;
    _step = x is Kanji || x is Radical || mode == 'mix' ? turn : mode == 'listen' ? 2 : 1;
    _next = (Engine.call('grades', {'c': k}) as List).cast<int>();
    _listen = (x is Expr || x is Word) && _step == 2;
    _voice = switch (x) {
      Kanji() => _step == 2 ? wordFor(x)?.voice : null,
      Grammar() => (x.e[_visits % x.e.length].a, x.e[_visits % x.e.length].j),
      _ => x.voice,
    };
    if (_listen) _hear();
  }

  void _hear() {
    if (_voice case (final a, final t)) Voice.play(a, t);
  }

  bool get _flash => _x is! Kana && _x is! Grammar;
  void _flip() {
    if (_open && !_flash) return;
    if (!_open && !_listen) _hear();
    setState(() => _open = !_open);
  }

  void _grade(int g) {
    final k = _q[_i];
    Voice.stop();
    setState(() {
      _seen++;
      if (g == 1) {
        _again++;
        _q.add(k);
      }
    });
    store.review(k, g);
    setState(() {
      _i++;
      _arrive();
    });
  }

  @override
  Widget build(BuildContext context) {
    final p = context.pal;
    if (_i >= _q.length) {
      return Stage(
        children: [Bubble(mood: Mood.happy, title: 'Révision terminée', text: '${pl(_seen, 'carte vue', 'cartes vues')}, $_again à reprendre.')],
        foot: Column(
          mainAxisSize: MainAxisSize.min,
          children: gaps(6, [
            Cta('Retour à l’accueil', onTap: () => go('/')),
            if (store.due.isNotEmpty)
              Ghost(
                'Continuer à réviser',
                onTap: () => setState(() {
                  _q = store.due.take(_batch).toList();
                  _i = _seen = _again = 0;
                  _arrive();
                }),
              ),
          ]),
        ),
      );
    }
    final x = _x!;
    final Play play = (open: _open, onFlip: _flip, onGrade: (ok) => _grade(ok ? 3 : 1), hand: _hand);
    final foot = !_open
        ? Cta('Voir la réponse', onTap: _flip)
        : Padding(
            padding: const EdgeInsets.only(bottom: 4),
            child: Row(
              children: gaps(8, [
                for (final (g, label, border) in [(1, 'Oublié', p.bad), (2, 'Difficile', p.rule), (3, 'Su', p.good), (4, 'Facile', p.rule)])
                  Expanded(
                    child: Tactile(
                      onTap: () => _grade(g),
                      border: border,
                      radius: 14,
                      child: Container(
                        height: 62,
                        alignment: Alignment.center,
                        padding: const EdgeInsets.symmetric(horizontal: 3),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [FittedBox(fit: BoxFit.scaleDown, child: Text(label, style: ui(15, b: true))), Muted(interval(_next[g - 1]), size: 13)],
                        ),
                      ),
                    ),
                  ),
              ]),
            ),
          );
    final kind = switch (x) {
      Expr() => 'expr',
      Word() => 'words',
      Kanji() => 'kanji',
      Radical() => 'radicals',
      _ => 'kana',
    };
    return LineTint(
      x.line,
      child: CardStage(
        progress: _i / _q.length,
        quit: 'Quitter la révision',
        bar: [Fav(x.key)],
        ask: x is Grammar ? x.t : steps[kind]![x is Kana ? 1 : _step]!.ask,
        aids: x is Expr || x is Word || x is Grammar || x is Kanji && _step != 3,
        foot: foot,
        card: KeyedSubtree(
          key: ValueKey(_i),
          child: switch (x) {
            Expr() => ExprCard(x, _step, play),
            Word() => WordCard(x, _step, play),
            Kanji() => KanjiCard(x, _step, play),
            Radical() => RadicalCard(x, _step, play),
            Kana() => KanaCard(x, 1, (open: _open, onFlip: _flip, onGrade: play.onGrade, hand: _hand)),
            Grammar() => GestureDetector(
              behavior: HitTestBehavior.opaque,
              onTap: _open ? null : _flip,
              child: ListView(
                children: gaps(14, [
                  () {
                    final e = x.e[_visits % x.e.length];
                    return Sentence(fr: e.f, a: _open ? e.a : null, t: e.j, child: J(e.j, blank: !_open, style: jp(23, b: false)));
                  }(),
                  if (_open) Muted(x.x),
                ]),
              ),
            ),
          },
        ),
      ),
    );
  }
}
