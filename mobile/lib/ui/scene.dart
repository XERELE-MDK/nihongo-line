import 'dart:math';

import 'package:flutter/material.dart';

import '../core/look.dart';
import '../core/store.dart';
import 'drawing.dart';

enum Mood { calm, happy, sad, sleep }

/// Kippu ("ticket"), the shiba stationmaster.
class Kippu extends StatefulWidget {
  final Mood mood;
  final double s;
  const Kippu({super.key, this.mood = Mood.calm, this.s = 96});
  @override
  State<Kippu> createState() => _KippuState();
}

class _KippuState extends State<Kippu> with SingleTickerProviderStateMixin {
  late final _nod = AnimationController(vsync: this, duration: const Duration(milliseconds: 1000));
  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (widget.mood == Mood.happy && _nod.value == 0 && !MediaQuery.disableAnimationsOf(context)) _nod.forward();
  }

  @override
  void dispose() {
    _nod.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
    animation: _nod,
    builder: (context, _) => CustomPaint(size: Size.square(widget.s), painter: _Shiba(widget.mood, _nod.value, context.pal.muted)),
  );
}

class _Shiba extends CustomPainter {
  final Mood mood;
  final double t;
  final Color z;
  _Shiba(this.mood, this.t, this.z);
  @override
  void paint(Canvas c, Size size) {
    c.scale(size.width / 120);
    void fill(String d, int color, [double alpha = 1]) => c.drawPath(svg(d), Paint()..color = Color(color).withValues(alpha: alpha));
    void oval(double x, double y, double rx, double ry, int color, [double alpha = 1]) =>
        c.drawOval(Rect.fromCenter(center: Offset(x, y), width: rx * 2, height: ry * 2), Paint()..color = Color(color).withValues(alpha: alpha));
    final pen = Paint()
      ..color = night
      ..style = PaintingStyle.stroke
      ..strokeWidth = 3.4
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;
    void draw(String d) => c.drawPath(svg(d), pen);
    fill('M26 120C26 99 42 93 60 93s34 6 34 27z', 0xFF2F3F7A);
    fill('M42 95q18 12 36 0l-3 11q-15 7-30 0z', 0xFFD63E26);
    oval(60, 113, 3, 3, 0xFFFFC845);
    c.save();
    // Two nods, or the head bowed.
    final nod = mood == Mood.happy ? sin(t * 2 * pi).abs() : 0.0;
    c.translate(60, 95 - 5 * nod);
    c.rotate(mood == Mood.sad ? -6 * pi / 180 : 4 * nod * pi / 180);
    c.translate(-60, -95);
    fill('M21 58 24 19Q25 14 30 17L50 32zM99 58 96 19Q95 14 90 17L70 32z', 0xFFDB7F35);
    fill('M28 44 30 26l12 10zM92 44 90 26 78 36z', 0xFFFFE3C2);
    oval(60, 63, 42, 34, 0xFFEC9548);
    fill('M60 64C52 57 27 62 21 73c5 17 21 25 39 25s34-8 39-25c-6-11-31-16-39-9z', 0xFFFFF4E1);
    oval(44, 52, 5, 3.5, 0xFFFFF4E1);
    oval(76, 52, 5, 3.5, 0xFFFFF4E1);
    oval(31, 77, 6, 4, 0xFFFF9E8A, .65);
    oval(89, 77, 6, 4, 0xFFFF9E8A, .65);
    switch (mood) {
      case Mood.happy:
        draw('M37 68q6-8 12 0M71 68q6-8 12 0');
        fill('M51 80q9 13 18 0z', 0xFFD63E26);
        draw('M51 80q9 13 18 0z');
      case Mood.sleep:
        draw('M37 66q6 5 12 0M71 66q6 5 12 0');
        draw('M60 78v3M50 81q5 5 10 0 5 5 10 0');
      case Mood.sad || Mood.calm:
        oval(43, 66, 4.3, 5.2, 0xFF33243A);
        oval(77, 66, 4.3, 5.2, 0xFF33243A);
        if (mood == Mood.sad) {
          draw('M36 57l11-4M84 57l-11-4');
          draw('M53 86q7-6 14 0');
        } else {
          draw('M60 78v3M50 81q5 5 10 0 5 5 10 0');
          oval(44.5, 64, 1.5, 1.5, 0xFFFFFFFF);
          oval(78.5, 64, 1.5, 1.5, 0xFFFFFFFF);
        }
    }
    fill('M54 73q6-3 12 0-1 6-6 6t-6-6z', 0xFF33243A);
    fill('M36 36Q34 10 60 9t24 27q-24-8-48 0z', 0xFF2F3F7A);
    fill('M35 34q25-9 50 0v7q-25-8-50 0z', 0xFFD63E26);
    fill('M34 41q26-9 52 0-7 7-26 5-19 2-26-5z', 0xFF1E2A57);
    oval(60, 21, 6.5, 6.5, 0xFFFFC845);
    fill('M57 18.5h6v4.5h-6z', 0xFF2F3F7A);
    c.drawPath(svg('M57.5 25.2l-1 1.5M62.5 25.2l1 1.5'), Paint()..color = const Color(0xFF2F3F7A)..style = PaintingStyle.stroke..strokeWidth = 1);
    c.restore();
    if (mood == Mood.sleep) {
      for (final (x, y, s) in [(96.0, 18.0, 17.0), (107.0, 7.0, 12.0)]) {
        (TextPainter(text: TextSpan(text: 'z', style: hd(s, c: z)), textDirection: TextDirection.ltr)..layout()).paint(c, Offset(x, y - 2));
      }
    }
  }

  @override
  bool shouldRepaint(_Shiba old) => old.mood != mood || old.t != t || old.z != z;
}

enum _Season { winter, spring, summer, autumn }

_Season get _now => switch (DateTime.now().month) {
  12 || 1 || 2 => _Season.winter,
  < 6 => _Season.spring,
  < 10 => _Season.summer,
  _ => _Season.autumn,
};
typedef _Land = ({Color hill1, Color hill2, Color tree, Color fuji});

/// The countryside follows the season, the theme, and the night.
_Land _land(Pal p, String id, bool dark, _Season s) {
  Color c(int v) => Color(0xFF000000 | v);
  if (id == 'sumi') {
    return dark ? (hill1: c(0x2F2E2B), hill2: c(0x3B3A36), tree: c(0x55534D), fuji: c(0x34332F)) : (hill1: c(0xA5A29B), hill2: c(0xC6C3BC), tree: c(0x5D5A55), fuji: c(0x8F8C86));
  }
  if (dark && s == _Season.winter && id != 'shu') {
    Color mix(double a, Color o) => Color.lerp(o, p.sky2, a)!;
    return (hill1: mix(.62, c(0xE6E9F5)), hill2: mix(.82, c(0xE6E9F5)), tree: mix(.35, c(0xEEF0FA)), fuji: mix(.45, p.sky1));
  }
  return switch ((s, dark)) {
    (_Season.winter, false) => (hill1: c(0xF4FAFB), hill2: c(0xD3E6EC), tree: c(0xFFFFFF), fuji: c(0x8AA3CF)),
    (_Season.winter, true) => (hill1: c(0x8D8FC4), hill2: c(0x5D5C9B), tree: c(0xB9BAE0), fuji: c(0x40407F)),
    (_Season.spring, false) => (hill1: p.hill1, hill2: p.hill2, tree: c(0xF6A5BE), fuji: p.fuji),
    (_Season.spring, true) => (hill1: p.hill1, hill2: p.hill2, tree: c(0xA85C8C), fuji: p.fuji),
    (_Season.autumn, false) => (hill1: c(0xC9B04E), hill2: c(0xE0CD7D), tree: c(0xE07B2E), fuji: p.fuji),
    (_Season.autumn, true) => (hill1: c(0x4B3F5C), hill2: c(0x41386A), tree: c(0x9A4F45), fuji: p.fuji),
    _ => (hill1: p.hill1, hill2: p.hill2, tree: p.tree, fuji: p.fuji),
  };
}

const _trees = [(18.0, 148.0, 1.0), (44.0, 152.0, .75), (262.0, 150.0, .8), (292.0, 146.0, 1.1), (372.0, 149.0, .9)];
const _flakes = [(40.0, 30.0), (96.0, 70.0), (150.0, 24.0), (208.0, 58.0), (250.0, 18.0), (300.0, 82.0), (352.0, 96.0), (386.0, 40.0), (128.0, 104.0), (22.0, 88.0)];

/// Countryside line below Mount Fuji, with the train of the reader's level.
class Scene extends StatefulWidget {
  final String line;
  final bool tall;
  final List<Widget> children;
  const Scene({super.key, required this.line, this.tall = false, required this.children});
  @override
  State<Scene> createState() => _SceneState();
}

class _SceneState extends State<Scene> with SingleTickerProviderStateMixin {
  late final _train = AnimationController(vsync: this, duration: const Duration(milliseconds: 1500));
  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_train.value == 0 && !_train.isAnimating) {
      MediaQuery.disableAnimationsOf(context) ? _train.value = 1 : _train.forward();
    }
  }

  @override
  void dispose() {
    _train.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final p = context.pal, look = Look.of(context), top = MediaQuery.paddingOf(context).top;
    final wide = MediaQuery.sizeOf(context).width > 660;
    return ClipRRect(
      borderRadius: BorderRadius.vertical(bottom: Radius.circular(wide ? 26 : 0)),
      child: SizedBox(
        height: top + (widget.tall ? 250 : 178),
        child: Stack(
          fit: StackFit.expand,
          children: [
            RepaintBoundary(
              child: AnimatedBuilder(
                animation: _train,
                builder: (context, _) => CustomPaint(
                  painter: _View(p, _land(p, look.id, look.dark, _now), look.dark, lineColors[widget.line]!, _now == _Season.winter, const Cubic(.15, .7, .25, 1).transform(_train.value)),
                ),
              ),
            ),
            Positioned(
              left: 18,
              right: 18,
              top: top + 14,
              child: DefaultTextStyle.merge(
                style: TextStyle(color: p.skyt),
                child: Row(crossAxisAlignment: CrossAxisAlignment.start, mainAxisAlignment: MainAxisAlignment.spaceBetween, children: widget.children),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _View extends CustomPainter {
  final Pal p;
  final _Land l;
  final bool dark, snow;
  final Color line;
  final double t;
  _View(this.p, this.l, this.dark, this.line, this.snow, this.t);
  @override
  void paint(Canvas c, Size size) {
    c.drawRect(Offset.zero & size, Paint()..shader = LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [p.sky1, p.sky2], stops: const [0, .88]).createShader(Offset.zero & size));
    // Fills the width, keeps the ground at the foot.
    final k = max(size.width / 400, size.height / 200);
    c.translate((size.width - 400 * k) / 2, size.height - 200 * k);
    c.scale(k);
    void fill(String d, Color color) => c.drawPath(svg(d), Paint()..color = color);
    void dot(double x, double y, double r, Color color) => c.drawCircle(Offset(x, y), r, Paint()..color = color);
    void draw(String d, double w) => c.drawPath(svg(d), Paint()..color = p.metal..style = PaintingStyle.stroke..strokeWidth = w);
    if (dark) {
      for (final (i, (x, y)) in _flakes.indexed) {
        dot(x, y * .8, i % 3 == 0 ? 1.7 : 1, const Color(0xFFFFF3CF));
      }
    }
    dot(262, 46, 21, p.sun);
    fill('M42 84a11 11 0 0 1 20-7 14 14 0 0 1 25 5 9 9 0 0 1 3 17H46a8 8 0 0 1-4-15zM300 92a8 8 0 0 1 14-5 10 10 0 0 1 18 4 6 6 0 0 1 2 12h-31a6 6 0 0 1-3-11z', p.cloud);
    fill('M66 168q66-32 92-86 5-9 12-9h12q7 0 12 9 26 54 92 86z', l.fuji);
    fill('M145 106q8-12 13-24 5-9 12-9h12q7 0 12 9 5 12 13 24l-11-5-8 9-9-10-8 11-9-10-7 8z', Colors.white.withValues(alpha: dark ? .75 : 1));
    fill('M0 150q60-28 128-6t132-2 140-4v62H0z', l.hill2);
    for (final (x, y, s) in _trees) {
      c.drawLine(Offset(x, y), Offset(x, y + 13 * s), Paint()..color = const Color(0xFF6E4B3A)..strokeWidth = 3.5 * s);
      dot(x, y - 8 * s, 12 * s, l.tree);
      dot(x - 8 * s, y - s, 8 * s, l.tree);
      dot(x + 8 * s, y - s, 8 * s, l.tree);
    }
    fill('M0 164q100-14 200-4t200-3v43H0z', l.hill1);
    draw('M0 128h400', 1);
    draw('M58 124v44M58 130h14M226 124v44M226 130h14M384 124v44M384 130h14', 2.2);
    draw('M0 169h400', 3);
    for (var x = 0.0; x < 400; x += 11) {
      c.drawRect(Rect.fromLTWH(x, 171, 5, 4), Paint()..color = p.metal);
    }
    c.save();
    c.translate(-240 * (1 - t), 0);
    c.drawRRect(RRect.fromRectAndRadius(const Rect.fromLTWH(86, 141, 62, 24), const Radius.circular(4)), Paint()..color = p.car);
    fill('M152 141h44q15 2 18 14 1 10-7 10h-55z', p.car);
    c.drawPath(svg('M86 156h62M152 156h62'), Paint()..color = line..style = PaintingStyle.stroke..strokeWidth = 5);
    fill('M92 145h11v7H92zM107 145h11v7h-11zM122 145h11v7h-11zM137 145h7v7h-7zM158 145h11v7h-11zM173 145h11v7h-11zM190 145h6q9 1 12 7h-18z', p.win);
    for (final x in [98.0, 136.0, 164.0, 200.0]) {
      dot(x, 167, 2.5, p.metal);
    }
    c.restore();
    if (snow) {
      for (final (i, (x, y)) in _flakes.indexed) {
        dot(x + 9, y + 14, i.isOdd ? 1.6 : 2.4, Colors.white);
      }
    }
    fill('M0 186q50-9 100 0t100 0 100 0 100 0v15H0z', p.bg);
  }

  @override
  bool shouldRepaint(_View old) => old.t != t || old.p != p || old.line != line || old.dark != dark;
}

/// A theme shows itself: the same landscape in its own colours.
class Swatch extends StatelessWidget {
  final Pal p;
  const Swatch(this.p, {super.key});
  @override
  Widget build(BuildContext context) => AspectRatio(aspectRatio: 160 / 74, child: CustomPaint(painter: _Swatch(p)));
}

class _Swatch extends CustomPainter {
  final Pal p;
  _Swatch(this.p);
  @override
  void paint(Canvas c, Size size) {
    c.drawRect(Offset.zero & size, Paint()..shader = LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [p.sky1, p.sky2]).createShader(Offset.zero & size));
    c.scale(size.width / 160);
    void fill(String d, Color color) => c.drawPath(svg(d), Paint()..color = color);
    c.drawCircle(const Offset(126, 20), 10, Paint()..color = p.sun);
    fill('M20 68q32-14 45-38 3-5 7-5h6q4 0 7 5 13 24 45 38z', p.fuji);
    fill('M58 40q4-6 7-10 3-5 7-5h6q4 0 7 5 3 4 7 10l-6-2-4 4-5-5-4 5-5-4-4 4z', Colors.white);
    fill('M0 58q30-12 70-3t90-4v23H0z', p.hill2);
    c.drawCircle(const Offset(18, 53), 8, Paint()..color = p.tree);
    c.drawCircle(const Offset(144, 50), 9, Paint()..color = p.tree);
    fill('M0 66q50-8 90-2t70-2v12H0z', p.hill1);
  }

  @override
  bool shouldRepaint(_Swatch old) => old.p != p;
}

/// Heading used by every tab: kanji, then its French name.
class Top extends StatelessWidget {
  final String jpName, title;
  final String? sub, line;
  const Top(this.jpName, this.title, {super.key, this.sub, this.line});
  @override
  Widget build(BuildContext context) => Scene(
    line: line ?? store.level,
    children: [
      Expanded(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Semantics(
              header: true,
              child: Text.rich(TextSpan(children: [TextSpan(text: '$jpName ', style: jp(28, h: 1.1)), TextSpan(text: title, style: hd(31, x: true, h: 1.1))])),
            ),
            if (sub != null) Padding(padding: const EdgeInsets.only(top: 2), child: Text(sub!, style: ui(16, b: true, h: 1.3))),
          ],
        ),
      ),
    ],
  );
}
