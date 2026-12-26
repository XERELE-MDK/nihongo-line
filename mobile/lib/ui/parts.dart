import 'dart:math';

import 'package:flutter/material.dart';

import '../core/look.dart';
import '../core/native.dart';
import '../core/nav.dart';
import '../core/store.dart';
import 'scene.dart';
import 'toast.dart';

/// A thick piece of card that goes down under the finger.
class Tactile extends StatefulWidget {
  final VoidCallback? onTap;
  final Widget child;
  final Color? color, border, edge;
  final double radius, depth, width;
  final EdgeInsets padding;
  final String? label;
  final bool? selected;
  final bool clip;
  const Tactile({super.key, this.onTap, required this.child, this.color, this.border, this.edge, this.radius = 20, this.depth = 4, this.width = 2, this.padding = EdgeInsets.zero, this.label, this.selected, this.clip = false});
  @override
  State<Tactile> createState() => _TactileState();
}

class _TactileState extends State<Tactile> {
  bool _down = false;
  void _set(bool v) {
    if (mounted && widget.onTap != null) setState(() => _down = v);
  }

  @override
  Widget build(BuildContext context) {
    final p = context.pal, w = widget, up = _down ? 1.0 : w.depth, r = BorderRadius.circular(w.radius);
    Widget box = AnimatedContainer(
      duration: context.quick(75),
      transform: Matrix4.translationValues(0, w.depth - up, 0),
      padding: w.padding,
      clipBehavior: w.clip ? Clip.antiAlias : Clip.none,
      decoration: BoxDecoration(
        color: w.color ?? p.surface,
        borderRadius: r,
        border: w.width == 0 ? null : Border.all(color: w.border ?? p.rule, width: w.width),
        boxShadow: w.depth == 0 ? null : [BoxShadow(color: w.edge ?? p.edge, offset: Offset(0, up))],
      ),
      child: w.child,
    );
    if (w.onTap == null) return box;
    return Semantics(
      button: true,
      label: w.label,
      selected: w.selected,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTapDown: (_) => _set(true),
        onTapUp: (_) => _set(false),
        onTapCancel: () => _set(false),
        onTap: w.onTap,
        child: box,
      ),
    );
  }
}

class Panel extends StatelessWidget {
  final Widget child;
  final EdgeInsets padding;
  final Color? color, border;
  final bool clip;
  const Panel({super.key, required this.child, this.padding = const EdgeInsets.all(16), this.color, this.border, this.clip = false});
  @override
  Widget build(BuildContext context) => Tactile(padding: padding, color: color, border: border, clip: clip, child: child);
}

/// The one thing to do next. `sure` turns it green: the answer was right.
class Cta extends StatelessWidget {
  final String label;
  final VoidCallback? onTap;
  final bool sure, live;
  final IconData? icon;
  const Cta(this.label, {super.key, required this.onTap, this.sure = false, this.live = false, this.icon});
  @override
  Widget build(BuildContext context) {
    final p = context.pal;
    final (bg, edge, fg) = sure
        ? (const Color(0xFF4B8A24), const Color(0xFF2F5D12), Colors.white)
        : live
        ? (p.night, p.nighte, cream)
        : (p.cta, p.ctae, p.ctat);
    return _Wide(label, onTap, bg, edge, fg, null, 5, icon);
  }
}

class Ghost extends StatelessWidget {
  final String label;
  final VoidCallback? onTap;
  final Color? color, border;
  const Ghost(this.label, {super.key, required this.onTap, this.color, this.border});
  @override
  Widget build(BuildContext context) => _Wide(label, onTap, context.pal.surface, context.pal.edge, color ?? context.pal.ink, border ?? context.pal.rule, 4, null);
}

class _Wide extends StatelessWidget {
  final String label;
  final VoidCallback? onTap;
  final Color bg, edge, fg;
  final Color? border;
  final double depth;
  final IconData? icon;
  const _Wide(this.label, this.onTap, this.bg, this.edge, this.fg, this.border, this.depth, this.icon);
  @override
  Widget build(BuildContext context) => Opacity(
    opacity: onTap == null ? .45 : 1,
    child: Padding(
      padding: const EdgeInsets.only(bottom: 5),
      child: Tactile(
        onTap: onTap,
        color: bg,
        edge: edge,
        border: border,
        width: border == null ? 0 : 2,
        depth: depth,
        radius: 16,
        child: Container(
          constraints: const BoxConstraints(minHeight: 52, minWidth: double.infinity),
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
          alignment: Alignment.center,
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (icon != null) Padding(padding: const EdgeInsets.only(right: 10), child: Icon(icon, color: fg, size: 22)),
              Flexible(child: Text(label, textAlign: TextAlign.center, style: ui(18, b: true, c: fg, h: 1.2))),
            ],
          ),
        ),
      ),
    ),
  );
}

/// Two buttons side by side.
class Two extends StatelessWidget {
  final Widget a, b;
  const Two(this.a, this.b, {super.key});
  @override
  Widget build(BuildContext context) => Row(children: [Expanded(child: a), const SizedBox(width: 12), Expanded(child: b)]);
}

class TextLink extends StatelessWidget {
  final String label;
  final IconData? icon;
  final VoidCallback onTap;
  const TextLink(this.label, {super.key, this.icon, required this.onTap});
  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    child: GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 44),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (icon != null) Padding(padding: const EdgeInsets.only(right: 6), child: Icon(icon, size: 18, color: context.pal.ink)),
            Text(label, style: ui(17, b: true)),
          ],
        ),
      ),
    ),
  );
}

class RoundButton extends StatelessWidget {
  final IconData icon;
  final String label;
  final double size, glyph;
  final Color? color, fg;
  final VoidCallback onTap;
  const RoundButton({super.key, required this.icon, required this.label, this.size = 48, this.glyph = 24, this.color, this.fg, required this.onTap});
  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    label: label,
    child: GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: Container(
        width: size,
        height: size,
        decoration: BoxDecoration(shape: BoxShape.circle, color: color),
        child: Icon(icon, size: glyph, color: fg ?? context.pal.ink),
      ),
    ),
  );
}

/// Plays a voice. A rate below 1 makes it the slow button.
class Say extends StatelessWidget {
  final String? a;
  final String t, label;
  final double? rate;
  final bool big;
  const Say(this.a, this.t, {super.key, this.rate, this.big = false, this.label = 'Écouter'});
  @override
  Widget build(BuildContext context) {
    final p = context.pal, fg = big ? night : p.ink;
    return Tactile(
      label: label,
      onTap: () => Voice.play(a, t, rate),
      color: big ? p.gold : p.soft,
      edge: const Color(0xFFD99B12),
      width: 0,
      depth: big ? 4 : 0,
      radius: 40,
      child: SizedBox.square(
        dimension: big ? 66 : 46,
        child: Center(child: (rate ?? 1) < 1 && rate != null ? Text('Lent', style: ui(16, b: true, c: fg)) : Icon(Icons.volume_up_rounded, size: big ? 32 : 24, color: fg)),
      ),
    );
  }
}

/// The voice at normal speed, then slowly.
class Voices extends StatelessWidget {
  final String? a;
  final String t;
  const Voices(this.a, this.t, {super.key});
  @override
  Widget build(BuildContext context) => Row(
    mainAxisAlignment: MainAxisAlignment.center,
    children: [Say(a, t, big: true), const SizedBox(width: 16), Say(a, t, big: true, rate: .65, label: 'Écouter lentement')],
  );
}

class Fav extends StatelessWidget {
  final String k;
  const Fav(this.k, {super.key});
  @override
  Widget build(BuildContext context) {
    final on = store.favs.contains(k);
    return RoundButton(
      icon: on ? Icons.star_rounded : Icons.star_outline_rounded,
      glyph: 28,
      fg: on ? const Color(0xFFE0A000) : null,
      label: on ? 'Retirer des favoris' : 'Ajouter aux favoris',
      onTap: () {
        store.favourite(k, !on);
        toast(on ? 'Retiré de vos favoris.' : 'Ajouté à vos favoris.');
      },
    );
  }
}

class LineBadge extends StatelessWidget {
  final String line;
  final int? n;
  final bool sm;
  const LineBadge(this.line, {super.key, this.n, this.sm = false});
  @override
  Widget build(BuildContext context) {
    final fg = line == 'N3' ? night : Colors.white, s = sm ? 14.0 : 15.0;
    return Container(
      height: sm ? 26 : 32,
      constraints: BoxConstraints(minWidth: sm ? 36 : 42),
      padding: EdgeInsets.symmetric(horizontal: sm ? 7 : 9),
      decoration: BoxDecoration(color: lineColors[line], borderRadius: BorderRadius.circular(sm ? 8 : 10)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(line == 'K' ? 'か' : line, style: hd(s, c: fg, h: 1)),
          if (n != null) Text('  ${'$n'.padLeft(2, '0')}', style: hd(s, c: fg, h: 1)),
        ],
      ),
    );
  }
}

/// Vermilion name stamp, or in the colour of its series.
class Seal extends StatelessWidget {
  final String c;
  final String? skill;
  final bool small;
  const Seal(this.c, {super.key, this.skill, this.small = false});
  @override
  Widget build(BuildContext context) => ExcludeSemantics(
    child: Transform.rotate(
      angle: -4 * pi / 180,
      child: Container(
        width: small ? 40 : 44,
        height: small ? 40 : 44,
        alignment: Alignment.center,
        decoration: BoxDecoration(color: skill == null ? context.tint : skillColors[skill], borderRadius: BorderRadius.circular(12)),
        child: Text(c, style: jp(small ? 23 : 25, c: Colors.white, h: 1)),
      ),
    ),
  );
}

/// Split curtain hung above each card, as at a shop door.
class Noren extends StatelessWidget {
  final Color? color;
  const Noren({super.key, this.color});
  @override
  Widget build(BuildContext context) => SizedBox(height: 15, width: double.infinity, child: CustomPaint(painter: _Cloth(color ?? context.tint)));
}

class _Cloth extends CustomPainter {
  final Color c;
  _Cloth(this.c);
  @override
  void paint(Canvas canvas, Size s) {
    final p = Paint()..color = c;
    canvas.drawRect(Rect.fromLTWH(0, 0, s.width, 5), p);
    for (var x = 0.0; x < s.width; x += 24) {
      canvas.drawRect(Rect.fromLTWH(x, 4.5, min(21, s.width - x), s.height - 4.5), p);
    }
  }

  @override
  bool shouldRepaint(_Cloth old) => old.c != c;
}

/// Kippu speaking.
class Bubble extends StatelessWidget {
  final Mood mood;
  final String? title, text;
  final List<Widget> children;
  const Bubble({super.key, this.mood = Mood.calm, this.title, this.text, this.children = const []});
  @override
  Widget build(BuildContext context) {
    final p = context.pal;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        Transform.translate(offset: const Offset(-6, 0), child: Kippu(mood: mood, s: 92)),
        const SizedBox(width: 6),
        Expanded(
          child: Stack(
            clipBehavior: Clip.none,
            children: [
              Panel(
                border: p.gold,
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: gaps(8, [
                    if (title != null) Text(title!, style: hd(21)),
                    if (text != null) Text(text!, style: ui(17)),
                    ...children,
                  ]),
                ),
              ),
              Positioned(left: -8, bottom: 30, child: CustomPaint(size: const Size(12, 18), painter: _Tail(p))),
            ],
          ),
        ),
      ],
    );
  }
}

class _Tail extends CustomPainter {
  final Pal p;
  _Tail(this.p);
  @override
  void paint(Canvas c, Size s) {
    final t = Path()..moveTo(s.width, 0)..lineTo(0, s.height / 2)..lineTo(s.width, s.height);
    c.drawPath(t, Paint()..color = p.surface);
    c.drawPath(t, Paint()..color = p.gold..style = PaintingStyle.stroke..strokeWidth = 2);
  }

  @override
  bool shouldRepaint(_Tail old) => old.p != p;
}

List<Widget> gaps(double g, List<Widget> xs) => [
  for (final (i, x) in xs.indexed) ...[if (i > 0) SizedBox(height: g, width: g), x],
];

/// Dashed rule, as on a ticket.
class Dashes extends StatelessWidget {
  final Color? color;
  const Dashes({super.key, this.color});
  @override
  Widget build(BuildContext context) => SizedBox(height: 2, width: double.infinity, child: CustomPaint(painter: _Dash(color ?? context.pal.rule)));
}

class _Dash extends CustomPainter {
  final Color c;
  _Dash(this.c);
  @override
  void paint(Canvas canvas, Size s) {
    for (var x = 0.0; x < s.width; x += 9) {
      canvas.drawRect(Rect.fromLTWH(x, 0, min(5, s.width - x), s.height), Paint()..color = c);
    }
  }

  @override
  bool shouldRepaint(_Dash old) => old.c != c;
}

/// Rows on one card, with a dashed rule between them.
class Rows extends StatelessWidget {
  final List<Widget> children;
  const Rows(this.children, {super.key});
  @override
  Widget build(BuildContext context) => Panel(
    padding: EdgeInsets.zero,
    clip: true,
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final (i, x) in children.indexed) ...[if (i > 0) const Dashes(), x],
      ],
    ),
  );
}

/// A way in: seal or tick, name, explanation.
class Entry extends StatelessWidget {
  final String seal, title;
  final String? skill;
  final Widget? sub;
  final bool done;
  final VoidCallback onTap;
  Entry(this.seal, this.title, String text, {super.key, this.skill, this.done = false, required this.onTap}) : sub = _Small(text);
  const Entry.rich(this.seal, this.title, this.sub, {super.key, this.skill, this.done = false, required this.onTap});
  @override
  Widget build(BuildContext context) {
    final p = context.pal;
    return Pressable(
      onTap: onTap,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 68),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
          child: Row(
            children: [
              done
                  ? Container(
                      width: 44,
                      height: 44,
                      decoration: BoxDecoration(color: p.goodbg, border: Border.all(color: p.goode, width: 3), borderRadius: BorderRadius.circular(12)),
                      child: Icon(Icons.check_rounded, color: p.good, semanticLabel: 'fait'),
                    )
                  : Seal(seal, skill: skill),
              const SizedBox(width: 12),
              Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(title, style: ui(17, b: true, h: 1.3)), ?sub])),
              const SizedBox(width: 8),
              const Icon(Icons.chevron_right_rounded, size: 22),
            ],
          ),
        ),
      ),
    );
  }
}

class _Small extends StatelessWidget {
  final String t;
  const _Small(this.t);
  @override
  Widget build(BuildContext context) => Text(t, style: ui(15, c: context.pal.muted, h: 1.3));
}

/// A flat row that darkens under the finger.
class Pressable extends StatefulWidget {
  final VoidCallback? onTap;
  final Widget child;
  final String? label;
  const Pressable({super.key, this.onTap, required this.child, this.label});
  @override
  State<Pressable> createState() => _PressableState();
}

class _PressableState extends State<Pressable> {
  bool _down = false;
  @override
  Widget build(BuildContext context) => widget.onTap == null
      ? widget.child
      : Semantics(
          button: true,
          label: widget.label,
          child: GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTapDown: (_) => setState(() => _down = true),
            onTapUp: (_) => setState(() => _down = false),
            onTapCancel: () => setState(() => _down = false),
            onTap: widget.onTap,
            child: ColoredBox(color: _down ? context.pal.soft : Colors.transparent, child: widget.child),
          ),
        );
}

/// Heading inside a page.
class H2 extends StatelessWidget {
  final String t;
  final String? sub;
  const H2(this.t, {super.key, this.sub});
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 12),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Semantics(header: true, child: Text(t, style: hd(22))),
        if (sub != null) Padding(padding: const EdgeInsets.only(top: 3), child: Text(sub!, style: ui(16, c: context.pal.muted))),
      ],
    ),
  );
}

/// The question or the instruction of a screen.
class AskTitle extends StatelessWidget {
  final String t;
  const AskTitle(this.t, {super.key});
  @override
  Widget build(BuildContext context) => Semantics(header: true, child: Text(t, style: hd(24, h: 1.3)));
}

class Muted extends StatelessWidget {
  final String t;
  final double size;
  final TextAlign? align;
  const Muted(this.t, {super.key, this.size = 16, this.align});
  @override
  Widget build(BuildContext context) => Text(t, textAlign: align, style: ui(size, c: context.pal.muted));
}

class Bar extends StatelessWidget {
  final String title;
  final VoidCallback? onBack;
  final List<Widget> children;
  const Bar(this.title, {super.key, this.onBack, this.children = const []});
  @override
  Widget build(BuildContext context) => Row(
    children: [
      Transform.translate(offset: const Offset(-12, 0), child: RoundButton(icon: Icons.chevron_left_rounded, glyph: 30, label: 'Retour', onTap: onBack ?? back)),
      Expanded(child: Semantics(header: true, child: Text(title, style: hd(21, h: 1.15)))),
      ...gaps(8, children),
    ],
  );
}

/// Header of a lesson, a series or a review: leave, progress, then anything else.
class RunBar extends StatelessWidget {
  final double v;
  final String quit;
  final List<Widget> children;
  const RunBar(this.v, {super.key, required this.quit, this.children = const []});
  @override
  Widget build(BuildContext context) {
    final p = context.pal;
    return SizedBox(
      height: 48,
      child: Row(
        children: [
          Transform.translate(offset: const Offset(-12, 0), child: RoundButton(icon: Icons.close_rounded, label: quit, onTap: back)),
          Expanded(
            child: Semantics(
              label: 'Progression',
              value: '${(v * 100).round()} %',
              child: Container(
                height: 14,
                clipBehavior: Clip.antiAlias,
                decoration: BoxDecoration(color: p.soft, border: Border.all(color: p.rule, width: 2), borderRadius: BorderRadius.circular(7)),
                child: TweenAnimationBuilder(
                  tween: Tween(end: v),
                  duration: context.quick(300),
                  builder: (context, x, _) => FractionallySizedBox(alignment: Alignment.centerLeft, widthFactor: x.clamp(0, 1), child: ColoredBox(color: context.lineColor)),
                ),
              ),
            ),
          ),
          const SizedBox(width: 10),
          ...children,
        ],
      ),
    );
  }
}

/// One choice among a few.
class Segments<T> extends StatelessWidget {
  final List<(T, String)> options;
  final T value;
  final void Function(T) onPick;

  /// Labels of very different lengths share the row by their own width.
  final bool fit;
  const Segments(this.options, this.value, this.onPick, {super.key, this.fit = false});
  @override
  Widget build(BuildContext context) {
    final p = context.pal;
    return Container(
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(color: p.soft, borderRadius: BorderRadius.circular(16)),
      child: Row(
        children: [
          for (final (v, label) in options)
            Expanded(
              flex: fit ? 6 + label.length : 1,
              child: Semantics(
                button: true,
                selected: v == value,
                inMutuallyExclusiveGroup: true,
                child: GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: () => onPick(v),
                  child: AnimatedContainer(
                    duration: context.quick(120),
                    constraints: const BoxConstraints(minHeight: 44),
                    alignment: Alignment.center,
                    padding: const EdgeInsets.symmetric(horizontal: 2, vertical: 4),
                    decoration: BoxDecoration(color: v == value ? p.surface : null, borderRadius: BorderRadius.circular(12)),
                    child: fit
                        ? FittedBox(fit: BoxFit.scaleDown, child: Text(label, style: ui(15, b: true, c: v == value ? p.ink : p.muted, h: 1.15)))
                        : Text(label, textAlign: TextAlign.center, style: ui(15, b: true, c: v == value ? p.ink : p.muted, h: 1.15)),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

/// Reading aids, one tap away wherever Japanese is studied. The same settings are in Profil.
class Aids extends StatelessWidget {
  const Aids({super.key});
  @override
  Widget build(BuildContext context) {
    final p = context.pal, furi = store.furi != 'none';
    Widget chip(bool on, String label, VoidCallback tap) => Semantics(
      button: true,
      toggled: on,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: tap,
        child: Container(
          height: 44,
          padding: const EdgeInsets.symmetric(horizontal: 14),
          decoration: BoxDecoration(color: on ? p.soft : null, border: Border.all(color: p.rule, width: 2), borderRadius: BorderRadius.circular(22)),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(on ? Icons.visibility_outlined : Icons.visibility_off_outlined, size: 18, color: on ? p.ink : p.muted),
              const SizedBox(width: 6),
              Text(label, style: ui(15, b: true, c: on ? p.ink : p.muted, h: 1).copyWith(decoration: on ? null : TextDecoration.lineThrough)),
            ],
          ),
        ),
      ),
    );
    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: [
        chip(furi, 'Furigana', () => store.set(furi ? {'furi': 'none', 'furiWas': store.furi} : {'furi': store.setting('furiWas')})),
        chip(store.romaji, 'Romaji', () => store.set({'romaji': !store.romaji})),
      ],
    );
  }
}

/// Answers to choose from. The right one is shown as soon as one is picked.
class Choices extends StatelessWidget {
  final List<String> options;
  final String answer;
  final int? picked;
  final void Function(int, bool) onPick;
  final Widget Function(String, int) build_;
  const Choices({super.key, required this.options, required this.answer, required this.picked, required this.onPick, required Widget Function(String, int) builder}) : build_ = builder;
  @override
  Widget build(BuildContext context) {
    final p = context.pal, right = options.indexOf(answer);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: gaps(14, [
        for (final (i, o) in options.indexed)
          () {
            final good = i == right;
            final (bg, border, edge) = picked == null
                ? (p.surface, p.rule, p.edge)
                : good
                ? (p.goodbg, p.good, p.goode)
                : i == picked
                ? (p.badbg, p.bad, p.bade)
                : (p.surface, p.rule, p.edge);
            return Opacity(
              opacity: picked != null && !good && i != picked ? .55 : 1,
              child: Tactile(
                onTap: picked == null ? () => onPick(i, good) : null,
                color: bg,
                border: border,
                edge: edge,
                radius: 16,
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                child: ConstrainedBox(
                  constraints: const BoxConstraints(minHeight: 36),
                  child: Row(
                    children: [
                      Container(
                        width: 30,
                        height: 30,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(color: p.soft, borderRadius: BorderRadius.circular(9)),
                        child: Text('${i + 1}', style: hd(15, h: 1)),
                      ),
                      const SizedBox(width: 14),
                      Expanded(child: build_(o, i)),
                      if (picked != null && good) Icon(Icons.check_rounded, size: 22, color: p.good),
                    ],
                  ),
                ),
              ),
            );
          }(),
      ]),
    );
  }
}

/// Answer panel at the foot of a question.
class Verdict extends StatelessWidget {
  final bool ok;
  final String? title, note;
  final Widget? rich;
  final String next;
  final VoidCallback onNext;
  const Verdict({super.key, required this.ok, this.title, this.note, this.rich, this.next = 'Continuer', required this.onNext});
  @override
  Widget build(BuildContext context) {
    final p = context.pal;
    return TweenAnimationBuilder(
      tween: Tween(begin: 40.0, end: 0.0),
      duration: context.quick(180),
      curve: Curves.easeOut,
      builder: (context, y, child) => Transform.translate(offset: Offset(0, y), child: child),
      child: Container(
        padding: EdgeInsets.fromLTRB(18, 10, 18, MediaQuery.paddingOf(context).bottom + 12),
        decoration: BoxDecoration(color: ok ? p.goodbg : p.badbg, border: Border(top: BorderSide(color: ok ? p.goode : p.bade, width: 3))),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Row(
              children: [
                Kippu(mood: ok ? Mood.happy : Mood.sad, s: 62),
                const SizedBox(width: 12),
                Expanded(
                  child: Semantics(
                    liveRegion: true,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(title ?? (ok ? 'Exact !' : 'Pas encore'), style: hd(23, c: ok ? p.good : p.bad)),
                        rich ?? Text(note ?? (ok ? 'Bien joué, on continue.' : 'La bonne réponse est affichée au-dessus.'), style: ui(16, h: 1.25)),
                      ],
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            Cta(next, sure: ok, onTap: onNext),
          ],
        ),
      ),
    );
  }
}

/// Ink stamp of a finished journey.
class Stamp extends StatelessWidget {
  final String c, name;
  const Stamp(this.c, this.name, {super.key});
  @override
  Widget build(BuildContext context) {
    final p = context.pal;
    return Center(
      child: TweenAnimationBuilder(
        tween: Tween(begin: 0.0, end: 1.0),
        duration: context.quick(350),
        curve: Curves.easeIn,
        builder: (context, t, child) => Opacity(
          opacity: t,
          child: Transform.rotate(angle: (4 - 13 * t) * pi / 180, child: Transform.scale(scale: 1.9 - .9 * t, child: child)),
        ),
        child: Container(
          width: 132,
          height: 132,
          padding: const EdgeInsets.all(3),
          decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: p.cta, width: 2)),
          child: Container(
            alignment: Alignment.center,
            padding: const EdgeInsets.all(6),
            decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: p.cta, width: 2)),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(c, style: jp(35, c: p.cta, h: 1.1)),
                Text(name, textAlign: TextAlign.center, maxLines: 2, overflow: TextOverflow.ellipsis, style: hd(14, c: p.cta, h: 1.1)),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// The station nameboard: kana, kanji, romaji, and the line band when it has neighbours.
class Board extends StatelessWidget {
  final String line, face;
  final String? kana, ro, fr, prev, next;
  final int? size;
  final Widget? top;
  final List<Widget> children;
  const Board(this.line, this.face, {super.key, this.kana, this.ro, this.fr, this.prev, this.next, this.size, this.top, this.children = const []});
  @override
  Widget build(BuildContext context) {
    final p = context.pal, c = lineColors[line]!, n = size ?? face.length;
    Widget name(String? t) => Flexible(
      child: Opacity(
        opacity: t == null ? 0 : 1,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 1),
          decoration: BoxDecoration(color: night, borderRadius: BorderRadius.circular(7)),
          child: Text(t ?? '', maxLines: 1, overflow: TextOverflow.ellipsis, style: hd(14, c: Colors.white, h: 1.3)),
        ),
      ),
    );
    return Panel(
      padding: EdgeInsets.zero,
      clip: true,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          ColoredBox(color: c, child: const SizedBox(height: 12)),
          const SizedBox(height: 20),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Column(
              children: [
                if (kana != null) Text(kana!, textAlign: TextAlign.center, style: jp(21, b: false, c: p.muted).copyWith(letterSpacing: 2)),
                top ?? Text(face, textAlign: TextAlign.center, style: jp(n > 9 ? 28 : n > 5 ? 40 : context.small ? 46 : 62, h: 1.25)),
                if (ro != null) Text(ro!, textAlign: TextAlign.center, style: ui(18, c: p.muted, h: 1.4)),
              ],
            ),
          ),
          if (prev != null || next != null)
            Container(
              height: 26,
              margin: const EdgeInsets.only(top: 16),
              color: c,
              padding: const EdgeInsets.symmetric(horizontal: 10),
              child: Row(
                children: [
                  Expanded(child: Row(children: [name(prev)])),
                  SizedBox(
                    width: 32,
                    child: OverflowBox(
                      maxHeight: 32,
                      minHeight: 32,
                      child: Container(decoration: BoxDecoration(color: Colors.white, border: Border.all(color: night, width: 7), borderRadius: BorderRadius.circular(10))),
                    ),
                  ),
                  Expanded(child: Row(mainAxisAlignment: MainAxisAlignment.end, children: [name(next)])),
                ],
              ),
            ),
          if (fr != null) Padding(padding: const EdgeInsets.fromLTRB(18, 12, 18, 0), child: Text(fr!, textAlign: TextAlign.center, style: ui(23, b: true, h: 1.25))),
          SizedBox(height: children.isEmpty ? 18 : 14),
          ...children,
          if (children.isNotEmpty) const SizedBox(height: 20),
        ],
      ),
    );
  }
}

/// An example sentence with its voice.
class Sentence extends StatelessWidget {
  final Widget child;
  final String? a, t, fr;
  final Color? color;
  const Sentence({super.key, required this.child, this.a, this.t, this.fr, this.color});
  @override
  Widget build(BuildContext context) => Panel(
    color: color,
    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (a != null) Padding(padding: const EdgeInsets.only(right: 12, top: 4), child: Say(a, t ?? '', label: 'Écouter la phrase')),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [child, if (fr != null) Padding(padding: const EdgeInsets.only(top: 6), child: Muted(fr!))],
          ),
        ),
      ],
    ),
  );
}

// ---------- pages
/// Follows the previous widget closely instead of leaving the usual gap.
class Close extends StatelessWidget {
  final double by;
  final Widget child;
  const Close(this.child, {super.key, this.by = 0});
  @override
  Widget build(BuildContext context) => child;
}

double sideOf(BuildContext c) => max(18, (MediaQuery.sizeOf(c).width - 620) / 2 + 18);

/// A screen that scrolls. The rows far from the screen are not built.
class Screen extends StatelessWidget {
  final Widget? top;
  final List<Widget> children;

  /// Address of the tab lit in the bar below, when there is one.
  final String? tab;
  final ScrollController? controller;
  const Screen({super.key, this.top, required this.children, this.tab, this.controller});
  @override
  Widget build(BuildContext context) {
    final pad = MediaQuery.paddingOf(context), side = sideOf(context), all = [?top, ...children];
    return Scaffold(
      backgroundColor: context.pal.bg,
      bottomNavigationBar: tab == null ? null : Tabs(tab!),
      body: DefaultTextStyle(
        style: ui(17, c: context.pal.ink),
        child: IconTheme(
          data: IconThemeData(color: context.pal.ink),
          child: ListView.builder(
            controller: controller,
            keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
            padding: EdgeInsets.only(top: top == null ? pad.top + 12 : 0, bottom: (tab == null ? pad.bottom : 0) + 28),
            itemCount: all.length,
            itemBuilder: (context, i) {
              final x = all[i], next = i + 1 < all.length ? all[i + 1] : null;
              return Padding(
                padding: EdgeInsets.fromLTRB(i == 0 && top != null ? 0 : side, 0, i == 0 && top != null ? 0 : side, next is Close ? next.by : 16),
                child: x,
              );
            },
          ),
        ),
      ),
    );
  }
}

/// A screen for one thing at a time: a bar, what to look at, and the buttons at the foot.
class Stage extends StatelessWidget {
  final Widget? bar, head, foot;

  /// Takes the whole width of the foot, down to the edge of the screen.
  final Widget? panel;
  final List<Widget> children;

  /// Fills what is left instead of scrolling.
  final Widget? fill;
  final Key? stageKey;
  const Stage({super.key, this.bar, this.head, this.foot, this.panel, this.children = const [], this.fill, this.stageKey});
  @override
  Widget build(BuildContext context) {
    final pad = MediaQuery.paddingOf(context), side = sideOf(context), p = context.pal;
    return Scaffold(
      backgroundColor: p.bg,
      body: DefaultTextStyle(
        style: ui(17, c: p.ink),
        child: IconTheme(
          data: IconThemeData(color: p.ink),
          child: Padding(
            padding: EdgeInsets.only(top: pad.top + 8),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (bar != null) Padding(padding: EdgeInsets.symmetric(horizontal: side), child: bar),
                if (head != null) Padding(padding: EdgeInsets.fromLTRB(side, 10, side, 0), child: head),
                Expanded(
                  child: fill != null
                      ? Padding(padding: EdgeInsets.fromLTRB(side, 14, side, 12), child: fill)
                      : SlideIn(
                          key: stageKey,
                          child: ListView(
                            padding: EdgeInsets.fromLTRB(side, 14, side, 20),
                            children: gaps(18, children),
                          ),
                        ),
                ),
                if (panel != null) panel! else if (foot != null) Padding(padding: EdgeInsets.fromLTRB(side, 6, side, pad.bottom + 8), child: foot),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// A new question comes in from the right.
class SlideIn extends StatelessWidget {
  final Widget child;
  const SlideIn({super.key, required this.child});
  @override
  Widget build(BuildContext context) => TweenAnimationBuilder(
    tween: Tween(begin: 0.0, end: 1.0),
    duration: context.quick(220),
    curve: Curves.easeOut,
    builder: (context, t, child) => Opacity(opacity: t, child: Transform.translate(offset: Offset(14 * (1 - t), 0), child: child)),
    child: child,
  );
}

class Tabs extends StatelessWidget {
  final String at;
  const Tabs(this.at, {super.key});
  @override
  Widget build(BuildContext context) {
    final p = context.pal, n = store.due.length;
    return Container(
      decoration: BoxDecoration(color: p.surface, border: Border(top: BorderSide(color: p.rule, width: 2))),
      padding: EdgeInsets.fromLTRB(max(6, (MediaQuery.sizeOf(context).width - 600) / 2), 8, max(6, (MediaQuery.sizeOf(context).width - 600) / 2), MediaQuery.paddingOf(context).bottom + 7),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          for (final (path, seal, label) in tabs)
            Expanded(
              child: Center(
                heightFactor: 1,
                child: Semantics(
                  button: true,
                  selected: at == path,
                  label: path == '/reviser' && n > 0 ? '$label, ${pl(n, 'carte')}' : label,
                  excludeSemantics: true,
                  onTap: () => go(path),
                  child: GestureDetector(
                    behavior: HitTestBehavior.opaque,
                    onTap: () => go(path),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Stack(
                          clipBehavior: Clip.none,
                          children: [
                            Transform.rotate(
                              angle: at == path ? -4 * pi / 180 : 0,
                              child: Container(
                                width: 40,
                                height: 38,
                                alignment: Alignment.center,
                                decoration: BoxDecoration(color: at == path ? p.cta : null, borderRadius: BorderRadius.circular(12)),
                                child: Text(seal, style: jp(25, c: at == path ? p.ctat : p.muted, h: 1)),
                              ),
                            ),
                            if (path == '/reviser' && n > 0)
                              Positioned(
                                top: -5,
                                left: 29,
                                child: Container(
                                  constraints: const BoxConstraints(minWidth: 20),
                                  height: 20,
                                  padding: const EdgeInsets.symmetric(horizontal: 4),
                                  alignment: Alignment.center,
                                  decoration: BoxDecoration(color: p.gold, borderRadius: BorderRadius.circular(10)),
                                  child: Text('${min(n, 99)}', style: hd(13, c: night, h: 1.1)),
                                ),
                              ),
                          ],
                        ),
                        const SizedBox(height: 3),
                        FittedBox(fit: BoxFit.scaleDown, child: Text(label, maxLines: 1, style: ui(14, b: true, c: at == path ? p.ink : p.muted))),
                      ],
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

/// Rows of one long card, built only when they come near the screen.
List<Widget> slices(Iterable<Widget> rows) {
  final all = rows.toList();
  return [for (final (i, x) in all.indexed) i == 0 ? _Slice(x, true, all.length == 1) : Close(_Slice(x, false, i == all.length - 1))];
}

class _Slice extends StatelessWidget {
  final Widget child;
  final bool first, last;
  const _Slice(this.child, this.first, this.last);
  @override
  Widget build(BuildContext context) => CustomPaint(
    painter: _Edge(context.pal, first, last),
    child: Padding(
      padding: EdgeInsets.fromLTRB(2, first ? 2 : 0, 2, last ? 6 : 0),
      child: ClipRRect(
        borderRadius: BorderRadius.vertical(top: Radius.circular(first ? 18 : 0), bottom: Radius.circular(last ? 18 : 0)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [if (!first) const Dashes(), child]),
      ),
    ),
  );
}

class _Edge extends CustomPainter {
  final Pal p;
  final bool first, last;
  _Edge(this.p, this.first, this.last);
  @override
  void paint(Canvas c, Size s) {
    c.clipRect(Offset.zero & s);
    final r = RRect.fromRectAndRadius(Rect.fromLTRB(1, first ? 1 : -40, s.width - 1, last ? s.height - 5 : s.height + 40), const Radius.circular(19));
    if (last) c.drawRRect(r.inflate(1).shift(const Offset(0, 4)), Paint()..color = p.edge);
    c.drawRRect(r, Paint()..color = p.surface);
    c.drawRRect(r, Paint()..color = p.rule..style = PaintingStyle.stroke..strokeWidth = 2);
  }

  @override
  bool shouldRepaint(_Edge old) => old.p != p || old.first != first || old.last != last;
}

/// Small tiles, as many as fit on a line, for a page that builds its rows as they come.
List<Widget> tileRows(BuildContext context, double min, double height, List<Widget> tiles) {
  final cols = ((MediaQuery.sizeOf(context).width - 2 * sideOf(context) + 8) / (min + 8)).floor();
  return [
    for (var i = 0; i < tiles.length; i += cols)
      () {
        final row = SizedBox(
          height: height,
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (var j = i; j < i + cols; j++) ...[if (j > i) const SizedBox(width: 8), Expanded(child: j < tiles.length ? tiles[j] : const SizedBox.shrink())],
            ],
          ),
        );
        return i == 0 ? row : Close(row, by: 8);
      }(),
  ];
}

/// Tiles in columns, each row as high as its tallest one.
class Tiles extends StatelessWidget {
  final int cols;
  final double gap;
  final List<Widget> children;
  const Tiles({super.key, this.cols = 2, this.gap = 10, required this.children});

  /// As many columns as fit.
  static Widget auto({required double min, double gap = 8, required List<Widget> children}) => LayoutBuilder(
    builder: (context, box) => Tiles(cols: max(1, ((box.maxWidth + gap) / (min + gap)).floor()), gap: gap, children: children),
  );
  @override
  Widget build(BuildContext context) => Column(
    children: gaps(gap, [
      for (var i = 0; i < children.length; i += cols)
        IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (var j = i; j < i + cols; j++) ...[if (j > i) SizedBox(width: gap), Expanded(child: j < children.length ? children[j] : const SizedBox.shrink())],
            ],
          ),
        ),
    ]),
  );
}
