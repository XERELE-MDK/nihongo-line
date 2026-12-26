import 'dart:math';

import 'package:flutter/material.dart';
import 'package:flutter/physics.dart';

import '../core/content.dart';
import '../core/look.dart';
import '../core/native.dart';
import '../core/nav.dart';
import '../core/store.dart';
import 'parts.dart';
import 'scene.dart';

/// The three passes over a series. Each one asks for the same cards in a harder way.
typedef StepInfo = ({String seal, String name, String how, String ask});
const _read = (seal: '読', name: 'Lire', how: 'Du japonais vers le sens', ask: 'Quel est le sens ?');
const _hear = (seal: '聞', name: 'Écouter', how: 'La voix seule, sans texte', ask: 'Écoutez, puis retrouvez le sens');
const _write = (seal: '書', name: 'Écrire', how: 'Du sens vers le tracé', ask: 'Écrivez-le de mémoire');
const steps = <String, Map<int, StepInfo>>{
  'expr': {1: _read, 2: _hear, 3: (seal: '話', name: 'Dire', how: 'La situation, à vous de parler', ask: 'À vous de parler')},
  'words': {
    1: (seal: '読', name: 'Lire', how: 'Du japonais vers le sens', ask: 'Que veut dire ce mot ?'),
    2: _hear,
    3: (seal: '話', name: 'Dire', how: 'Du français vers le japonais', ask: 'Dites-le en japonais'),
  },
  'kanji': {
    1: (seal: '意', name: 'Comprendre', how: 'Du kanji vers le sens', ask: 'Que veut dire ce kanji ?'),
    2: (seal: '読', name: 'Lire', how: 'Le kanji dans un mot, sans furigana', ask: 'Retrouvez la lecture'),
    3: _write,
  },
  'radicals': {
    1: (seal: '意', name: 'Comprendre', how: 'Du radical vers le sens', ask: 'Que veut dire ce radical ?'),
    2: (seal: '探', name: 'Repérer', how: 'Le radical caché dans un kanji', ask: 'Trouvez son radical'),
    3: _write,
  },
  'kana': {
    1: (seal: '読', name: 'Lire', how: 'Du signe vers le son', ask: 'Comment se lit ce kana ?'),
    2: (seal: '聞', name: 'Écouter', how: 'La voix seule, sans le signe', ask: 'Écoutez, puis retrouvez le signe'),
    3: (seal: '書', name: 'Écrire', how: 'Du son vers le tracé', ask: 'Écrivez-le de mémoire'),
  },
};
const _path = {'expr': 'serie', 'words': 'serie-mots', 'kanji': 'serie-kanji', 'radicals': 'serie-radicaux', 'kana': 'serie-kana'};
String seriesPath(Deck d, int step) => '/${_path[d.kind]}/${d.id}/$step';

/// Three rings, one per step; filled once the step is finished.
class Rings extends StatelessWidget {
  final Deck d;
  final int? current;
  const Rings(this.d, {super.key, this.current});
  @override
  Widget build(BuildContext context) {
    final k = context.tint;
    return Semantics(
      label: '${pl([1, 2, 3].where((s) => store.stepDone(d, s)).length, 'étape')} sur 3',
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: gaps(6, [
          for (final s in [1, 2, 3])
            () {
              final c = store.stepDone(d, s) || s == current ? k : k.withValues(alpha: .35);
              return Container(
                width: 14,
                height: 14,
                decoration: BoxDecoration(shape: BoxShape.circle, color: store.stepDone(d, s) ? k : null, border: Border.all(color: c, width: 3)),
              );
            }(),
        ]),
      ),
    );
  }
}

/// The three steps of a series, each one a way in.
class StepList extends StatelessWidget {
  final Deck d;
  const StepList(this.d, {super.key});
  @override
  Widget build(BuildContext context) => Rows([
    for (final MapEntry(key: s, value: x) in steps[d.kind]!.entries) Entry(x.seal, x.name, x.how, done: store.stepDone(d, s), onTap: () => go(seriesPath(d, s))),
  ]);
}

// ---------- one card
/// Lets the buttons under the card send it away with the same movement as a finger.
class CardHand {
  void Function(bool known)? _send;
  void send(bool known) => _send?.call(known);
}

/// What a series or a review hands to any kind of card.
typedef Play = ({bool open, VoidCallback onFlip, void Function(bool known) onGrade, CardHand hand});

/// One flashcard. Tap to turn it over; once turned, slide right when known, left to see it again.
class FlashCard extends StatefulWidget {
  final Play play;
  final String seal, foot;
  final Widget corner, backCorner;
  final List<Widget> front, back;
  const FlashCard(this.play, {super.key, required this.seal, required this.corner, required this.backCorner, this.foot = 'Touchez la carte pour la retourner', required this.front, required this.back});
  @override
  State<FlashCard> createState() => _FlashCardState();
}

class _FlashCardState extends State<FlashCard> with TickerProviderStateMixin {
  late final _turn = AnimationController.unbounded(vsync: this, value: widget.play.open ? 1 : 0);
  late final _slide = AnimationController.unbounded(vsync: this);
  late bool _seen = widget.play.open;
  bool _gone = false;
  static const _spring = SpringDescription(mass: 1, stiffness: 190, damping: 23);
  @override
  void initState() {
    super.initState();
    widget.play.hand._send = _send;
  }

  @override
  void didUpdateWidget(FlashCard old) {
    super.didUpdateWidget(old);
    widget.play.hand._send = _send;
    if (old.play.open == widget.play.open) return;
    _seen = true;
    final to = widget.play.open ? 1.0 : 0.0;
    if (MediaQuery.disableAnimationsOf(context)) {
      _turn.value = to;
    } else {
      _turn.animateWith(SpringSimulation(_spring, _turn.value, to, _turn.velocity));
    }
  }

  @override
  void dispose() {
    _turn.dispose();
    _slide.dispose();
    super.dispose();
  }

  Future<void> _send(bool known) async {
    if (_gone) return;
    _gone = true;
    await _slide.animateTo(known ? 430 : -430, duration: context.quick(220), curve: Curves.easeIn).orCancel.catchError((_) {});
    if (mounted) widget.play.onGrade(known);
  }

  void _release(DragEndDetails d) {
    final v = d.primaryVelocity ?? 0;
    if (_slide.value.abs() > 80 || v.abs() > 600 && v.sign == _slide.value.sign) {
      _send(_slide.value > 0);
    } else {
      _slide.animateWith(SpringSimulation(const SpringDescription(mass: 1, stiffness: 420, damping: 34), _slide.value, 0, v));
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = context.pal, w = widget;
    Widget mark(String t, Color c, double turn, double shown) => Opacity(
      opacity: shown.clamp(0, 1),
      child: Transform.rotate(
        angle: turn * pi / 180,
        child: Container(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 6),
          decoration: BoxDecoration(color: p.surface, border: Border.all(color: c, width: 4), borderRadius: BorderRadius.circular(14)),
          child: Text(t, style: hd(25, x: true, c: c, h: 1.1)),
        ),
      ),
    );
    final front = _Face(w.seal, w.corner, w.foot, w.front), back = _seen ? _Face(w.seal, w.backCorner, '', w.back) : null;
    return TweenAnimationBuilder(
      tween: Tween(begin: 0.0, end: 1.0),
      duration: context.quick(240),
      curve: Curves.easeOut,
      builder: (context, t, child) => Opacity(opacity: t, child: Transform.translate(offset: Offset(0, 18 * (1 - t)), child: Transform.scale(scale: .97 + .03 * t, child: child))),
      child: Stack(
        fit: StackFit.expand,
        clipBehavior: Clip.none,
        children: [
          // The card underneath.
          Positioned(left: 10, right: 10, top: 10, bottom: -8, child: _Sheet(p)),
          GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: () => _gone ? null : w.play.onFlip(),
            onHorizontalDragUpdate: w.play.open ? (d) => _gone ? null : _slide.value += d.delta.dx : null,
            onHorizontalDragEnd: w.play.open ? (d) => _gone ? null : _release(d) : null,
            child: AnimatedBuilder(
              animation: Listenable.merge([_turn, _slide]),
              builder: (context, _) {
                final x = _slide.value, t = _turn.value, turned = t > .5;
                return Opacity(
                  opacity: ((420 - x.abs()) / 180).clamp(0, 1),
                  child: Transform.translate(
                    offset: Offset(x, 0),
                    child: Transform.rotate(
                      angle: x / 26 * pi / 180,
                      child: Stack(
                        fit: StackFit.expand,
                        clipBehavior: Clip.none,
                        children: [
                          Transform(
                            alignment: Alignment.center,
                            transform: Matrix4.identity()
                              ..setEntry(3, 2, 1 / 1400)
                              ..rotateY(pi * t),
                            child: Stack(
                              fit: StackFit.expand,
                              children: [
                                Offstage(offstage: turned, child: TickerMode(enabled: !turned, child: front)),
                                if (back != null)
                                  Offstage(offstage: !turned, child: TickerMode(enabled: turned, child: Transform(alignment: Alignment.center, transform: Matrix4.rotationY(pi), child: back))),
                              ],
                            ),
                          ),
                          if (x > 0) Positioned(left: 18, top: 26, child: IgnorePointer(child: mark('Je sais', p.good, -9, x / 90))),
                          if (x < 0) Positioned(right: 18, top: 26, child: IgnorePointer(child: mark('À revoir', p.bad, 9, -x / 90))),
                        ],
                      ),
                    ),
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

class _Sheet extends StatelessWidget {
  final Pal p;
  final double depth;
  final Widget? child;
  const _Sheet(this.p, {this.depth = 3, this.child});
  @override
  Widget build(BuildContext context) => Container(
    clipBehavior: Clip.antiAlias,
    decoration: BoxDecoration(
      color: p.surface,
      border: Border.all(color: p.rule, width: 2),
      borderRadius: BorderRadius.circular(24),
      boxShadow: [BoxShadow(color: p.edge, offset: Offset(0, depth))],
    ),
    child: child,
  );
}

class _Face extends StatelessWidget {
  final String seal, foot;
  final Widget corner;
  final List<Widget> children;
  const _Face(this.seal, this.corner, this.foot, this.children);
  @override
  Widget build(BuildContext context) {
    final p = context.pal, side = context.small ? 14.0 : 18.0;
    return _Sheet(
      p,
      depth: 5,
      child: Stack(
        fit: StackFit.expand,
        children: [
          const Positioned(left: 0, right: 0, top: 0, child: Noren()),
          Padding(
            padding: EdgeInsets.fromLTRB(side, 28, side, 0),
            child: Column(
              children: [
                Row(
                  children: [
                    Seal(seal),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Align(
                        alignment: Alignment.centerRight,
                        child: DefaultTextStyle.merge(textAlign: TextAlign.right, style: ui(16, b: true, c: p.muted, h: 1.2), child: corner),
                      ),
                    ),
                  ],
                ),
                Expanded(
                  child: LayoutBuilder(
                    builder: (context, box) => SingleChildScrollView(
                      physics: const ClampingScrollPhysics(),
                      child: ConstrainedBox(
                        constraints: BoxConstraints(minHeight: box.maxHeight, minWidth: double.infinity),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(vertical: 10),
                          child: Column(mainAxisAlignment: MainAxisAlignment.center, children: gaps(12, children)),
                        ),
                      ),
                    ),
                  ),
                ),
                if (foot.isNotEmpty) Padding(padding: const EdgeInsets.only(bottom: 12), child: Muted(foot, size: 15, align: TextAlign.center)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

// ---------- a series
/// Goes through a pile of cards; the ones not known come back at the end.
class CardRun<T> extends StatefulWidget {
  /// Drawn once, when the series starts.
  final List<T> Function() draw;
  final String Function(T) keyOf;
  final String ask, mark;
  final Color tint;

  /// False when no reading aid changes these cards.
  final bool aids;

  /// Drill cards: they are not items to remember, so they stay out of the reviews and favourites.
  final bool free;

  /// Voice played when a card arrives, or when it is turned over.
  final void Function(T)? hearFront, hearBack;
  final Widget Function(T, Play) card;
  final Widget Function(List<T> all, List<T> missed) end;
  const CardRun({
    super.key,
    required this.draw,
    required this.keyOf,
    required this.ask,
    required this.mark,
    required this.tint,
    this.aids = true,
    this.free = false,
    this.hearFront,
    this.hearBack,
    required this.card,
    required this.end,
  });
  @override
  State<CardRun<T>> createState() => _CardRunState<T>();
}

class _CardRunState<T> extends State<CardRun<T>> {
  late final List<T> _all = widget.draw(), _queue = [..._all];
  final _first = <String, bool>{};
  var _hand = CardHand();
  int _i = 0;
  bool _open = false;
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

  void _arrive() {
    if (_i < _queue.length) widget.hearFront?.call(_queue[_i]);
  }

  void _flip() {
    if (!_open) widget.hearBack?.call(_queue[_i]);
    setState(() => _open = !_open);
  }

  void _grade(bool ok) {
    final x = _queue[_i], k = widget.keyOf(x);
    Voice.stop();
    setState(() {
      _first.putIfAbsent(k, () => ok);
      if (!ok) _queue.add(x);
      _open = false;
      _hand = CardHand();
      _i++;
    });
    if (!widget.free) store.cards.containsKey(k) ? store.practise(k, ok) : store.review(k, ok ? 3 : 1);
    if (_i == _queue.length) store.finish(widget.mark);
    _arrive();
  }

  @override
  Widget build(BuildContext context) {
    final w = widget, p = context.pal;
    if (_i >= _queue.length) return Tint(w.tint, child: w.end(_all, [for (final x in _all) if (_first[w.keyOf(x)] == false) x]));
    final x = _queue[_i];
    return Tint(
      w.tint,
      child: CardStage(
        progress: _i / _queue.length,
        quit: 'Quitter la série',
        bar: [Text('${_i + 1} / ${_queue.length}', style: hd(15, c: p.muted)), if (!w.free) Fav(w.keyOf(x))],
        ask: w.ask,
        aids: w.aids,
        card: KeyedSubtree(key: ValueKey(_i), child: w.card(x, (open: _open, onFlip: _flip, onGrade: _grade, hand: _hand))),
        foot: _open
            ? Two(
                Ghost('À revoir', color: p.bad, border: p.bade, onTap: () => _hand.send(false)),
                Cta('Je sais', sure: true, onTap: () => _hand.send(true)),
              )
            : Cta('Retourner la carte', onTap: _flip),
      ),
    );
  }
}

/// Progress, instruction, card and buttons: shared by the series and the reviews.
class CardStage extends StatelessWidget {
  final double progress;
  final String quit, ask;
  final List<Widget> bar;
  final bool aids;
  final Widget card, foot;
  const CardStage({super.key, required this.progress, required this.quit, required this.bar, required this.ask, required this.aids, required this.card, required this.foot});
  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) {
      final wide = box.maxWidth > box.maxHeight && box.maxHeight < 520;
      return Stage(
        bar: RunBar(progress, quit: quit, children: bar),
        head: wide
            ? null
            : SizedBox(
                width: double.infinity,
                child: Wrap(
                  alignment: WrapAlignment.spaceBetween,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  spacing: 16,
                  runSpacing: 8,
                  children: [AskTitle(ask), if (aids) const Aids()],
                ),
              ),
        fill: card,
        foot: foot,
      );
    },
  );
}

class RunEnd extends StatelessWidget {
  final String name, praise, later;
  final int total, missed;
  final ({String label, String to})? next;
  final List<Widget> children;
  const RunEnd({super.key, required this.name, required this.total, required this.missed, required this.praise, this.later = 'Les autres reviendront vite dans vos révisions.', this.next, required this.children});
  @override
  Widget build(BuildContext context) => Stage(
    children: [
      const SizedBox(height: 8),
      Stamp(missed > 0 ? '到着' : '満点', name),
      Bubble(mood: Mood.happy, title: '${total - missed} sur $total du premier coup', text: missed > 0 ? later : praise),
      if (missed > 0) ...[const H2('À retravailler'), ...children],
    ],
    foot: Column(
      mainAxisSize: MainAxisSize.min,
      children: gaps(6, [
        if (next != null) Cta(next!.label, onTap: () => replace(next!.to)),
        next == null ? Cta('Retour à l’accueil', onTap: () => go('/')) : Ghost('Retour à l’accueil', onTap: () => go('/')),
      ]),
    ),
  );
}

/// End of a series of the course: how it went, then the next step or the next series.
class SeriesEnd extends StatelessWidget {
  final Deck d;
  final int step, missed;
  final String name, praise, suite;
  final ({Deck d, int step})? nx;
  final List<Widget> children;
  const SeriesEnd(this.d, this.step, {super.key, required this.name, required this.missed, required this.praise, required this.nx, this.suite = 'Suite', required this.children});
  @override
  Widget build(BuildContext context) {
    final n = nx;
    return RunEnd(
      name: name,
      total: d.items.length,
      missed: missed,
      praise: praise,
      next: n == null ? null : (to: seriesPath(n.d, n.step), label: n.d == d ? 'Étape suivante : ${steps[d.kind]![n.step]!.name.toLowerCase()}' : '$suite : ${lower(n.d.fr)}'),
      children: children,
    );
  }
}

/// The next series, shown as a real pile of cards with its first card on top.
class CardPile extends StatefulWidget {
  final String seal, title, cta, to;
  final Color tint;
  final Widget? rings;
  final List<Widget> children;
  const CardPile({super.key, required this.seal, required this.title, required this.cta, required this.to, required this.tint, this.rings, required this.children});

  /// The pile of a series at one of its steps.
  factory CardPile.of(Deck d, int step, List<Widget> children) => CardPile(
    seal: d.c,
    title: d.fr,
    tint: tintOf(d.n),
    rings: Rings(d, current: step),
    to: seriesPath(d, step),
    cta: '${steps[d.kind]![step]!.name} ${pl(d.items.length, 'carte')}',
    children: children,
  );
  @override
  State<CardPile> createState() => _CardPileState();
}

class _CardPileState extends State<CardPile> {
  bool _down = false;
  @override
  Widget build(BuildContext context) {
    final p = context.pal, w = widget;
    void set(bool v) => setState(() => _down = v);
    Widget under(double rest, double press) => Positioned.fill(
      child: AnimatedRotation(turns: (_down ? press : rest) / 360, duration: context.quick(120), child: _Sheet(p, depth: 0)),
    );
    return Tint(
      w.tint,
      child: Column(
        children: [
          Semantics(
            button: true,
            label: 'Commencer la série ${w.title}',
            child: GestureDetector(
              behavior: HitTestBehavior.opaque,
              onTapDown: (_) => set(true),
              onTapUp: (_) => set(false),
              onTapCancel: () => set(false),
              onTap: () => go(w.to),
              child: Stack(
                clipBehavior: Clip.none,
                children: [
                  under(2.2, 1),
                  under(-1.6, -.6),
                  AnimatedContainer(
                    duration: context.quick(120),
                    transform: Matrix4.translationValues(0, _down ? 4 : 0, 0),
                    child: _Sheet(
                      p,
                      depth: _down ? 1 : 5,
                      child: Stack(
                        children: [
                          const Positioned(left: 0, right: 0, top: 0, child: Noren()),
                          Positioned(right: 4, bottom: -10, child: const Kippu(s: 64)),
                          Container(
                            constraints: const BoxConstraints(minHeight: 216, minWidth: double.infinity),
                            padding: const EdgeInsets.fromLTRB(16, 28, 16, 22),
                            child: Column(
                              children: [
                                Row(
                                  children: [
                                    Seal(w.seal),
                                    const SizedBox(width: 12),
                                    Expanded(child: Text(w.title, style: hd(20, h: 1.15))),
                                    ?w.rings,
                                  ],
                                ),
                                Container(
                                  constraints: const BoxConstraints(minHeight: 118),
                                  alignment: Alignment.center,
                                  padding: const EdgeInsets.only(top: 6),
                                  child: Column(mainAxisSize: MainAxisSize.min, children: w.children),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 22),
          Cta(w.cta, onTap: () => go(w.to)),
        ],
      ),
    );
  }
}

/// Explains a step on the pile, clear of the mascot.
class PileHow extends StatelessWidget {
  final String t;
  const PileHow(this.t, {super.key});
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(horizontal: 56),
    child: Text(t, textAlign: TextAlign.center, style: hd(18, c: context.pal.muted)),
  );
}

/// The kinds of flashcards share one tab.
class Kinds extends StatelessWidget {
  final String at;
  const Kinds(this.at, {super.key});
  @override
  Widget build(BuildContext context) => Segments(
    const [('expressions', 'Expressions'), ('mots', 'Mots'), ('kana', 'Kana'), ('kanjis', 'Kanji'), ('verbes', 'Verbes')],
    at,
    (k) => k == at ? null : replace('/$k'),
    fit: true,
  );
}

/// Home page entry: the next series of a kind.
class NextSeries extends StatelessWidget {
  final Deck d;
  final int step;
  final String big, title;
  const NextSeries(this.d, this.step, {super.key, required this.big, required this.title});
  @override
  Widget build(BuildContext context) => Tint(
    tintOf(d.n),
    child: Builder(
      builder: (context) => Tactile(
        onTap: () => go(seriesPath(d, step)),
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        child: Row(
          children: [
            Text(big, style: jp(52, c: context.tintText, h: 1.1)),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [Text(title, style: hd(18)), Muted('${steps[d.kind]![step]!.name} ${pl(d.items.length, 'carte')}', size: 15)],
              ),
            ),
            const SizedBox(width: 8),
            Rings(d, current: step),
          ],
        ),
      ),
    ),
  );
}

/// A series among others: seal or sign, rings, name, a glimpse of what it holds.
class DeckTile extends StatelessWidget {
  final Deck d;
  final Widget mark;
  final String title;
  final Widget? glimpse;
  final String to;
  const DeckTile(this.d, {super.key, required this.mark, required this.title, this.glimpse, required this.to});
  @override
  Widget build(BuildContext context) => Tint(
    tintOf(d.n),
    child: Tactile(
      onTap: () => go(to),
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(children: [Expanded(child: Align(alignment: Alignment.centerLeft, child: FittedBox(fit: BoxFit.scaleDown, child: mark))), const SizedBox(width: 6), Rings(d)]),
          const Spacer(),
          const SizedBox(height: 10),
          Text(title, style: hd(18, h: 1.15)),
          ?glimpse,
        ],
      ),
    ),
  );
}
