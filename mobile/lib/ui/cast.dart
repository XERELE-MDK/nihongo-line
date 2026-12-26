import 'dart:math';

import 'package:flutter/material.dart';

import '../core/content.dart';
import '../core/look.dart';
import 'drawing.dart';
import 'japanese.dart';

/// The two people of a scene, drawn as animals: the learner is always the shiba.
enum Actor { shiba, cat, bear, rabbit }

const _fur = {
  Actor.shiba: (0xFFEC9548, 0xFFDB7F35, 0xFFFFF4E1),
  Actor.cat: (0xFF8E93A8, 0xFF757A91, 0xFFF3F1F4),
  Actor.bear: (0xFF9A6A45, 0xFF7F5434, 0xFFF1DDBF),
  Actor.rabbit: (0xFFF4EDE6, 0xFFE2D6CB, 0xFFFFFFFF),
};
Actor partnerOf(SceneInfo s) => [Actor.cat, Actor.bear, Actor.rabbit][D.scenes.indexOf(s) % 3];
const _outside = {'eki', 'hajimete', 'shumatsu', 'sasou', 'tonari', 'hotel'};

class _Head extends CustomPainter {
  final Actor who;
  final Color coat;

  /// From 0 to 1: the mouth opens and the head moves with the voice.
  final double talk;
  _Head(this.who, this.coat, this.talk);
  @override
  void paint(Canvas c, Size size) {
    c.scale(size.width / 120);
    final (fur, dark, face) = _fur[who]!;
    void fill(String d, Color color) => c.drawPath(svg(d), Paint()..color = color);
    void oval(double x, double y, double rx, double ry, Color color) => c.drawOval(Rect.fromCenter(center: Offset(x, y), width: rx * 2, height: ry * 2), Paint()..color = color);
    final pen = Paint()
      ..color = night
      ..style = PaintingStyle.stroke
      ..strokeWidth = 3.2
      ..strokeCap = StrokeCap.round;
    fill('M22 130C22 101 40 93 60 93s38 8 38 37z', coat);
    fill('M48 94l12 14 12-14z', const Color(0xFFFFFFFF));
    c.translate(0, -4 * talk);
    switch (who) {
      case Actor.shiba:
        fill('M21 58 24 19Q25 14 30 17L50 32zM99 58 96 19Q95 14 90 17L70 32z', Color(dark));
        fill('M28 44 30 26l12 10zM92 44 90 26 78 36z', const Color(0xFFFFE3C2));
      case Actor.cat:
        fill('M20 60 18 24Q18 18 24 21L52 34zM100 60 102 24Q102 18 96 21L68 34z', Color(dark));
        fill('M26 46 25 31l14 8zM94 46 95 31 81 39z', const Color(0xFFFFB9B0));
      case Actor.bear:
        oval(28, 34, 14, 14, Color(dark));
        oval(92, 34, 14, 14, Color(dark));
        oval(28, 35, 7, 7, const Color(0xFFE7BE93));
        oval(92, 35, 7, 7, const Color(0xFFE7BE93));
      case Actor.rabbit:
        oval(42, 18, 9, 27, Color(dark));
        oval(78, 18, 9, 27, Color(dark));
        oval(42, 19, 4.5, 20, const Color(0xFFFFC2BC));
        oval(78, 19, 4.5, 20, const Color(0xFFFFC2BC));
    }
    oval(60, 63, 42, 34, Color(fur));
    who == Actor.shiba ? fill('M60 64C52 57 27 62 21 73c5 17 21 25 39 25s34-8 39-25c-6-11-31-16-39-9z', Color(face)) : oval(60, 80, 21, 15, Color(face));
    for (final x in [43.0, 77.0]) {
      oval(x, 64, 4.3, 5.2, night);
      oval(x + 1.5, 62, 1.5, 1.5, const Color(0xFFFFFFFF));
    }
    oval(30, 77, 6, 4, const Color(0xA6FF9E8A));
    oval(90, 77, 6, 4, const Color(0xA6FF9E8A));
    if (who == Actor.cat) c.drawPath(svg('M20 72l12 2M19 80l13-1M100 72l-12 2M101 80l-13-1'), pen..strokeWidth = 2);
    pen.strokeWidth = 3.2;
    if (talk > .08) {
      final m = Rect.fromCenter(center: Offset(60, 84 + 2 * talk), width: 15, height: 4 + 9 * talk);
      c.drawOval(m, Paint()..color = const Color(0xFFD63E26));
      c.drawOval(m, pen);
    } else {
      c.drawPath(svg('M50 82q5 5 10 0 5 5 10 0'), pen);
    }
    fill('M54 73q6-3 12 0-1 6-6 6t-6-6z', night);
  }

  @override
  bool shouldRepaint(_Head old) => old.talk != talk || old.who != who || old.coat != coat;
}

class _Place extends CustomPainter {
  final Pal p;
  final bool out;
  final Color tint;
  _Place(this.p, this.out, this.tint);
  void _land(Canvas c, Rect r) {
    c.save();
    c.translate(r.left, r.top);
    c.drawRect(Offset.zero & r.size, Paint()..shader = LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [p.sky1, p.sky2]).createShader(Offset.zero & r.size));
    c.drawCircle(Offset(r.width * .78, r.height * .27), r.height * .11, Paint()..color = p.sun);
    c.scale(r.width / 160, r.height / 74);
    void fill(String d, Color color) => c.drawPath(svg(d), Paint()..color = color);
    fill('M20 68q32-14 45-38 3-5 7-5h6q4 0 7 5 13 24 45 38z', p.fuji);
    fill('M58 40q4-6 7-10 3-5 7-5h6q4 0 7 5 3 4 7 10l-6-2-4 4-5-5-4 5-5-4-4 4z', Colors.white);
    fill('M0 58q30-12 70-3t90-4v23H0z', p.hill2);
    fill('M0 66q50-8 90-2t70-2v12H0z', p.hill1);
    c.restore();
  }

  @override
  void paint(Canvas c, Size s) {
    final all = Offset.zero & s;
    c.clipRect(all);
    if (out) {
      _land(c, Rect.fromLTWH(0, 0, s.width, s.height * .84));
    } else {
      // A paper wall, a round window, a low shelf.
      c.drawRect(all, Paint()..color = p.goldbg);
      final m = Offset(s.width / 2, s.height * .5), r = s.height * .27;
      c.save();
      c.clipPath(Path()..addOval(Rect.fromCircle(center: m, radius: r)));
      _land(c, Rect.fromCenter(center: m, width: r * 3.6, height: r * 2.1));
      c.restore();
      final wood = Paint()
        ..color = tint
        ..style = PaintingStyle.stroke
        ..strokeWidth = 7;
      c.drawCircle(m, r, wood);
      c.drawLine(m - Offset(r, 0), m + Offset(r, 0), wood..strokeWidth = 3);
      c.drawLine(m - Offset(0, r), m + Offset(0, r), wood);
    }
    c.drawRect(Rect.fromLTWH(0, s.height * .84, s.width, s.height * .16), Paint()..color = out ? p.hill1 : Color.lerp(p.goldbg, tint, .32)!);
  }

  @override
  bool shouldRepaint(_Place old) => old.p != p || old.tint != tint || old.out != out;
}

/// The scene on stage. `speaker` is A or B while that person talks, `_` while the voice sets the place.
class Theatre extends StatefulWidget {
  final SceneInfo s;
  final String? speaker;
  final double height;

  /// Names under the two people.
  final bool names;
  const Theatre(this.s, {super.key, this.speaker, this.height = 230, this.names = true});
  @override
  State<Theatre> createState() => _TheatreState();
}

class _TheatreState extends State<Theatre> with SingleTickerProviderStateMixin {
  late final _voice = AnimationController(vsync: this, duration: const Duration(milliseconds: 900));
  void _move() {
    final talk = widget.speaker != null && widget.speaker != '_';
    if (!talk || MediaQuery.disableAnimationsOf(context)) {
      _voice.stop();
      _voice.value = talk ? .2 : 0;
    } else if (!_voice.isAnimating) {
      _voice.repeat();
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _move();
  }

  @override
  void didUpdateWidget(Theatre old) {
    super.didUpdateWidget(old);
    _move();
  }

  @override
  void dispose() {
    _voice.dispose();
    super.dispose();
  }

  Widget _person(BuildContext context, String who) {
    final s = widget.s, p = context.pal, me = who == s.me, on = widget.speaker == who, other = widget.speaker != null && !on;
    return Expanded(
      child: Opacity(
        opacity: other && widget.speaker != '_' ? .6 : 1,
        child: Column(
          mainAxisAlignment: MainAxisAlignment.end,
          children: [
            CustomPaint(
              size: Size.square(widget.height * .5),
              painter: _Head(me ? Actor.shiba : partnerOf(s), me ? p.cta : context.tint, on ? (sin(_voice.value * 6 * pi) * .5 + .5) * (.55 + .45 * sin(_voice.value * 2 * pi)) : 0),
            ),
            if (widget.names)
              Container(
                margin: const EdgeInsets.only(bottom: 8),
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 2),
                decoration: BoxDecoration(color: on ? p.ink : p.surface, borderRadius: BorderRadius.circular(12)),
                child: FittedBox(fit: BoxFit.scaleDown, child: J(s.who[who]!, mode: Furi.all, style: jp(15, c: on ? p.surface : p.ink, h: 1.25))),
              ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final s = widget.s, p = context.pal;
    return ClipRRect(
      borderRadius: BorderRadius.circular(22),
      child: SizedBox(
        height: widget.height,
        child: Stack(
          fit: StackFit.expand,
          children: [
            CustomPaint(painter: _Place(p, _outside.contains(s.id), context.tint)),
            Positioned(
              top: 0,
              left: 0,
              right: 0,
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  for (final (i, t) in ['', s.c, ''].indexed)
                    Container(
                      width: 52,
                      height: 44,
                      margin: EdgeInsets.only(left: i == 0 ? 0 : 3),
                      alignment: Alignment.center,
                      decoration: BoxDecoration(color: context.tint, borderRadius: const BorderRadius.vertical(bottom: Radius.circular(8))),
                      child: Text(t, style: jp(26, c: Colors.white, h: 1)),
                    ),
                ],
              ),
            ),
            AnimatedBuilder(
              animation: _voice,
              builder: (context, _) => Row(crossAxisAlignment: CrossAxisAlignment.end, children: [_person(context, s.me == 'A' ? 'B' : 'A'), _person(context, s.me)]),
            ),
          ],
        ),
      ),
    );
  }
}
