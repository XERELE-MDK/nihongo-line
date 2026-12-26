import 'dart:math';

import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';

import '../core/content.dart';
import '../core/look.dart';
import '../core/store.dart';
import 'parts.dart';

final _paths = <String, Path>{};

/// Reads the path notation of SVG, which the strokes of KanjiVG and the drawings of the app use.
Path svg(String d) => _paths[d] ??= _parse(d);
Path _parse(String d) {
  final path = Path(), it = RegExp(r'[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?').allMatches(d).map((m) => m[0]!).toList();
  var i = 0, x = 0.0, y = 0.0, sx = 0.0, sy = 0.0, cx = 0.0, cy = 0.0, cmd = '', last = '';
  double n() => double.parse(it[i++]);
  while (i < it.length) {
    if (RegExp('[A-Za-z]').hasMatch(it[i])) cmd = it[i++];
    final rel = cmd == cmd.toLowerCase(), ox = rel ? x : 0.0, oy = rel ? y : 0.0;
    switch (cmd.toUpperCase()) {
      case 'M':
        sx = x = ox + n();
        sy = y = oy + n();
        path.moveTo(x, y);
        cmd = rel ? 'l' : 'L';
        last = 'M';
        continue;
      case 'L':
        x = ox + n();
        y = oy + n();
        path.lineTo(x, y);
      case 'H':
        x = ox + n();
        path.lineTo(x, y);
      case 'V':
        y = oy + n();
        path.lineTo(x, y);
      case 'C':
        final a = ox + n(), b = oy + n();
        cx = ox + n();
        cy = oy + n();
        x = ox + n();
        y = oy + n();
        path.cubicTo(a, b, cx, cy, x, y);
      case 'S':
        final a = 'CS'.contains(last) ? 2 * x - cx : x, b = 'CS'.contains(last) ? 2 * y - cy : y;
        cx = ox + n();
        cy = oy + n();
        x = ox + n();
        y = oy + n();
        path.cubicTo(a, b, cx, cy, x, y);
      case 'Q':
        cx = ox + n();
        cy = oy + n();
        x = ox + n();
        y = oy + n();
        path.quadraticBezierTo(cx, cy, x, y);
      case 'T':
        cx = 'QT'.contains(last) ? 2 * x - cx : x;
        cy = 'QT'.contains(last) ? 2 * y - cy : y;
        x = ox + n();
        y = oy + n();
        path.quadraticBezierTo(cx, cy, x, y);
      case 'A':
        final rx = n(), ry = n(), turn = n();
        final large = n() == 1, sweep = n() == 1;
        x = ox + n();
        y = oy + n();
        path.arcToPoint(Offset(x, y), radius: Radius.elliptical(rx, ry), rotation: turn, largeArc: large, clockwise: sweep);
      default: // Z
        path.close();
        x = sx;
        y = sy;
        // A stray number after Z would loop for ever.
        if (i < it.length && !RegExp('[A-Za-z]').hasMatch(it[i])) i++;
    }
    last = cmd.toUpperCase();
  }
  return path;
}

Paint _pen(Color c, double w) => Paint()
  ..color = c
  ..style = PaintingStyle.stroke
  ..strokeWidth = w
  ..strokeCap = StrokeCap.round
  ..strokeJoin = StrokeJoin.round;

/// Part of a path, from `a` to `b` along its length (0 to 1).
Path stretch(Path p, double a, double b) {
  final out = Path();
  for (final m in p.computeMetrics()) {
    out.addPath(m.extractPath(m.length * a, m.length * b), Offset.zero);
  }
  return out;
}

typedef Ink = ({String d, Color color, double width, double from, double to});

class Drawn extends StatelessWidget {
  final List<Ink> inks;
  final Rect box;
  final double s;
  final String? label;
  const Drawn(this.inks, {super.key, this.box = const Rect.fromLTWH(4, 4, 101, 101), required this.s, this.label});
  @override
  Widget build(BuildContext context) => Semantics(
    label: label,
    image: label != null,
    child: CustomPaint(size: Size.square(s), painter: _Drawing(inks, box)),
  );
}

class _Drawing extends CustomPainter {
  final List<Ink> inks;
  final Rect box;
  _Drawing(this.inks, this.box);
  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / box.width);
    canvas.translate(-box.left, -box.top);
    for (final i in inks) {
      final p = svg(i.d);
      canvas.drawPath(i.from == 0 && i.to == 1 ? p : stretch(p, i.from, i.to), _pen(i.color, i.width));
    }
  }

  @override
  bool shouldRepaint(_Drawing old) => old.box != box || old.inks.length != inks.length || old.inks.indexed.any((x) => inks[x.$1] != x.$2);
}

/// Which parts of a kanji are in colour: the radical in vermilion, the part that gives the reading in blue.
enum Show { all, radical, none }

class Painted extends StatelessWidget {
  final String c;
  final double s;
  final Show show;
  const Painted(this.c, {super.key, required this.s, this.show = Show.all});
  @override
  Widget build(BuildContext context) {
    final p = context.pal, b = D.build[c]!;
    final red = show == Show.none ? <int>{} : b.strokes.toSet();
    final blue = show == Show.all ? {for (final x in b.parts) if (x.sound.isNotEmpty) ...x.strokes} : <int>{};
    return Drawn([
      for (final (i, d) in D.kanji[c]!.s.indexed)
        (d: d, color: red.contains(i) ? p.cta : blue.contains(i) ? p.sound : p.ink, width: 6, from: 0, to: 1),
    ], s: s, label: c);
  }
}

/// One part alone, cut out of a kanji that holds it. Fonts lack many of these shapes: 氵, 亻, 扌.
class Cut extends StatelessWidget {
  final String c;
  final List<int> strokes;
  final double s;
  final Color? color;
  const Cut(this.c, this.strokes, {super.key, this.s = 40, this.color});
  @override
  Widget build(BuildContext context) {
    final ds = [for (final i in strokes) D.kanji[c]!.s[i]];
    final b = ds.map((d) => svg(d).getBounds()).reduce((a, x) => a.expandToInclude(x));
    final side = max(max(b.width, b.height), 34) + 9.0;
    // The line keeps the same thickness on screen whatever the zoom.
    return Drawn([for (final d in ds) (d: d, color: color ?? context.pal.ink, width: side * .078, from: 0, to: 1)], box: Rect.fromCenter(center: b.center, width: side, height: side), s: s);
  }
}

/// The radical alone.
class Shape extends StatelessWidget {
  final Radical x;
  final double s;
  final Color? color;
  const Shape(this.x, {super.key, required this.s, this.color});
  @override
  Widget build(BuildContext context) => Cut(x.from, x.strokes, s: s, color: color ?? context.pal.cta);
}

/// A kana drawn from its strokes, with the detail that sets it apart in colour.
class Marked extends StatelessWidget {
  final String c;
  final List<(int, double, double)> marks;
  const Marked(this.c, this.marks, {super.key});
  @override
  Widget build(BuildContext context) {
    final paths = (D.byKey['a:$c'] as Kana).s.first, p = context.pal;
    return Drawn([
      for (final d in paths) (d: d, color: p.ink, width: 7, from: 0, to: 1),
      for (final (i, a, b) in marks) (d: paths[i], color: p.cta, width: 9, from: a, to: b),
    ], s: 76, label: c);
  }
}

// ---------- strokes
void _grid(Canvas c, Pal p) {
  final pen = _pen(p.rule, .7);
  for (var i = 2.0; i < 107; i += 5) {
    c.drawLine(Offset(54.5, i), Offset(54.5, i + 2.5), pen);
    c.drawLine(Offset(i, 54.5), Offset(i + 2.5, 54.5), pen);
  }
}

BoxDecoration _paper(Pal p) => BoxDecoration(color: p.surface, border: Border.all(color: p.rule, width: 2), borderRadius: BorderRadius.circular(20));

/// Stroke order for one character, then guided tracing. Paths use KanjiVG's 109-unit box.
class Strokes extends StatefulWidget {
  final List<String> paths;
  final bool trace;
  final double size;

  /// Two signs side by side: less room for words.
  final bool compact;
  const Strokes(this.paths, {super.key, this.trace = false, this.size = 300, this.compact = false});
  @override
  State<Strokes> createState() => StrokesState();
}

class StrokesState extends State<Strokes> with SingleTickerProviderStateMixin {
  late final _run = AnimationController(vsync: this);
  int done = 0, errors = 0;
  bool _hint = false;
  List<Offset> _finger = [];
  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!_run.isAnimating && _run.value == 0 && !widget.trace) _draw(widget.paths.length);
  }

  @override
  void didUpdateWidget(covariant Strokes old) {
    super.didUpdateWidget(old);
    if (old.trace != widget.trace || old.paths != widget.paths) _again();
  }

  void _draw(int n) {
    _run.duration = context.quick(500 * n);
    _run.forward(from: 0);
  }

  void _again() {
    setState(() {
      done = errors = 0;
      _hint = false;
    });
    if (!widget.trace) _draw(widget.paths.length);
  }

  @override
  void dispose() {
    _run.dispose();
    super.dispose();
  }

  void _up() {
    final p = _finger;
    setState(() => _finger = []);
    if (p.length < 2 || done >= widget.paths.length) return;
    if (traced(widget.paths[done], p)) {
      setState(() {
        done++;
        _hint = false;
      });
    } else {
      setState(() {
        errors++;
        _hint = true;
      });
      _draw(1);
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = context.pal, n = widget.paths.length;
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        LayoutBuilder(
          builder: (context, box) {
            final s = min(min(box.maxWidth, widget.size), MediaQuery.sizeOf(context).height * .44);
            Offset at(Offset o) => o * (109 / s);
            final canvas = Container(
              width: s,
              height: s,
              decoration: _paper(p),
              child: AnimatedBuilder(
                animation: _run,
                builder: (context, _) => CustomPaint(
                  painter: _Tracing(widget.paths, p, context.lineColor, widget.trace ? done.toDouble() : _run.value * n, _hint ? (done, _run.value) : null, _finger),
                ),
              ),
            );
            return Center(
              child: Semantics(
                label: widget.trace ? 'Zone de tracé' : 'Ordre des traits',
                child: !widget.trace
                    ? canvas
                    : _Pen(
                        start: (o) => setState(() => _finger = [at(o)]),
                        move: (o) => setState(() => _finger = [..._finger, at(o)]),
                        end: _up,
                        child: canvas,
                      ),
              ),
            );
          },
        ),
        const SizedBox(height: 4),
        ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 300),
          child: Flex(
            direction: widget.compact ? Axis.vertical : Axis.horizontal,
            mainAxisSize: widget.compact ? MainAxisSize.min : MainAxisSize.max,
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                !widget.trace
                    ? pl(n, 'trait')
                    : done < n
                    ? 'Trait ${done + 1} sur $n'
                    : errors > 0
                    ? 'Terminé, ${pl(errors, 'reprise')}'
                    : 'Terminé sans faute',
                style: ui(15, c: p.muted),
              ),
              TextLink(widget.trace ? 'Recommencer' : 'Revoir le tracé', icon: widget.compact ? null : Icons.undo_rounded, onTap: _again),
            ],
          ),
        ),
      ],
    );
  }
}

/// Whether a finger followed a stroke: same path, same direction, and most of its length.
bool traced(String d, List<Offset> p) {
  final m = svg(d).computeMetrics().first, cum = [0.0];
  for (var i = 1; i < p.length; i++) {
    cum.add(cum[i - 1] + (p[i] - p[i - 1]).distance);
  }
  final total = cum.last;
  final gaps = [
    for (final k in [0.0, .25, .5, .75, 1.0]) (m.getTangentForOffset(m.length * k)!.position - p[max(0, cum.indexWhere((c) => c >= total * k))]).distance,
  ];
  return gaps.reduce(max) < 30 && gaps.reduce((a, b) => a + b) / 5 < 19 && total > m.length * .4;
}

class _Tracing extends CustomPainter {
  final List<String> paths;
  final Pal p;
  final Color line;
  final double shown;
  final (int, double)? hint;
  final List<Offset> finger;
  _Tracing(this.paths, this.p, this.line, this.shown, this.hint, this.finger);
  @override
  void paint(Canvas c, Size size) {
    c.scale(size.width / 109);
    _grid(c, p);
    for (final d in paths) {
      c.drawPath(svg(d), _pen(p.soft, 4.5));
    }
    for (final (i, d) in paths.indexed) {
      if (shown <= i) break;
      c.drawPath(shown >= i + 1 ? svg(d) : stretch(svg(d), 0, Curves.easeOut.transform(shown - i)), _pen(p.ink, 4.5));
    }
    if (hint case (final i, final t) when i < paths.length) c.drawPath(stretch(svg(paths[i]), 0, t), _pen(line, 4.5));
    if (finger.length > 1) c.drawPath(Path()..addPolygon(finger, false), _pen(line, 3.5));
  }

  @override
  bool shouldRepaint(_Tracing old) => true;
}

/// Takes the finger at once: neither the page nor the card may move under it.
class _Pen extends StatelessWidget {
  final void Function(Offset) start, move;
  final VoidCallback end;
  final Widget child;
  const _Pen({required this.start, required this.move, required this.end, required this.child});
  @override
  Widget build(BuildContext context) => RawGestureDetector(
    behavior: HitTestBehavior.opaque,
    gestures: {EagerGestureRecognizer: GestureRecognizerFactoryWithHandlers<EagerGestureRecognizer>(EagerGestureRecognizer.new, (_) {})},
    child: Listener(
      behavior: HitTestBehavior.opaque,
      onPointerDown: (e) => start(e.localPosition),
      onPointerMove: (e) => move(e.localPosition),
      onPointerUp: (_) => end(),
      onPointerCancel: (_) => end(),
      child: child,
    ),
  );
}

/// Blank square to write a character from memory. Nothing is checked: the card's back shows the model.
class Pad extends StatefulWidget {
  const Pad({super.key});
  @override
  State<Pad> createState() => _PadState();
}

class _PadState extends State<Pad> {
  final _lines = <List<Offset>>[];
  @override
  Widget build(BuildContext context) {
    final p = context.pal, s = min(180.0, MediaQuery.sizeOf(context).height * .22);
    Offset at(Offset o) => o * (109 / s);
    return SizedBox(
      width: double.infinity,
      height: s,
      child: Stack(
        children: [
          Center(
            child: Semantics(
              label: 'Zone pour écrire de mémoire',
              child: _Pen(
                start: (o) => setState(() => _lines.add([at(o)])),
                move: (o) => setState(() => _lines.last.add(at(o))),
                end: () {},
                child: Container(width: s, height: s, decoration: _paper(p), child: CustomPaint(painter: _Page(_lines, p))),
              ),
            ),
          ),
          if (_lines.isNotEmpty)
            Positioned(
              right: 0,
              bottom: 0,
              child: RoundButton(icon: Icons.undo_rounded, label: 'Effacer', size: 48, color: p.soft, onTap: () => setState(_lines.clear)),
            ),
        ],
      ),
    );
  }
}

class _Page extends CustomPainter {
  final List<List<Offset>> lines;
  final Pal p;
  _Page(this.lines, this.p);
  @override
  void paint(Canvas c, Size size) {
    c.scale(size.width / 109);
    _grid(c, p);
    for (final l in lines) {
      c.drawPath(Path()..addPolygon(l.length < 2 ? [l.first, l.first + const Offset(.1, 0)] : l, false), _pen(p.ink, 4.5));
    }
  }

  @override
  bool shouldRepaint(_Page old) => true;
}
