import 'dart:math';

import 'package:flutter/gestures.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/material.dart';

import '../core/content.dart';
import '../core/look.dart';
import '../core/store.dart';

enum Furi { exam, all, smart, tap, none }

/// Japanese text with furigana: 漢字[かんじ], *target*, <u>underlined</u>, 【1】 numbered gap.
class J extends StatefulWidget {
  final String t;

  /// `exam` shows furigana only above `level`; otherwise the reader's own setting applies. Hidden furigana stay hidden.
  final Furi? mode;
  final int level;

  /// Hides the *target*, or fills the gap with `answer`.
  final bool blank;
  final String? answer;

  /// The text is mostly French: keep the interface font.
  final bool mix;
  final TextStyle? style;
  final TextAlign align;

  /// Colour for the *target*, instead of the highlighter.
  final Color? target;
  const J(this.t, {super.key, this.mode, this.level = 9, this.blank = false, this.answer, this.mix = false, this.style, this.align = TextAlign.start, this.target});
  @override
  State<J> createState() => _JState();
}

class _JState extends State<J> {
  final _open = <int>{};
  static final _marks = RegExp(r'\*[^*]+\*|<u>.*?</u>|\n|【\d】');
  static final _word = RegExp(r'[^ ]+ *| +');

  /// Where a Japanese line may break: after punctuation, and where a kana ending gives way to a new word.
  static final _phrase = RegExp(r'.+?(?:[、。！？!?」』）…]+|(?<=[ぁ-ん])(?=[一-龯々ァ-ヴ「『（A-Za-z0-9])|(?<=[ァ-ヴー])(?=[一-龯「])| +|$)');

  @override
  Widget build(BuildContext context) {
    final pal = context.pal, exam = widget.mode == Furi.exam;
    final own = Furi.values.byName(store.furi);
    final pref = exam ? Furi.smart : own == Furi.none ? Furi.none : widget.mode ?? own;
    final lv = store.level == 'K' ? 6 : int.parse(store.level[1]), limit = exam ? widget.level : lv;
    final base = DefaultTextStyle.of(context).style.merge(widget.style ?? (widget.mix ? null : jp(20, b: false)));
    final ink = base.color ?? pal.ink;
    final style = widget.mix ? base : base.copyWith(fontFamily: 'Zen');
    final frags = <Frag>[];
    var id = 0;
    void add(String s, FragLook look, TextStyle st) {
      void text(String x) {
        for (final m in (widget.mix ? _word : _phrase).allMatches(x)) {
          if (m[0]!.isEmpty) continue;
          frags.add(Frag(m[0]!, st, look: look));
        }
      }

      var i = 0;
      for (final m in ruby.allMatches(s)) {
        if (m.start > i) text(s.substring(i, m.start));
        final k = m[1]!, me = id++;
        final hard = k.runes.any((r) => (D.kanji[String.fromCharCode(r)]?.l ?? 0) < limit);
        final shown = pref == Furi.all || (pref == Furi.smart && (hard || (!exam && limit == 5))) || (pref == Furi.tap && _open.contains(me));
        frags.add(Frag(k, st, look: look, rt: shown ? m[2] : pref == Furi.tap ? '・' : null, tap: pref == Furi.tap ? me : null));
        i = m.end;
      }
      if (i < s.length) text(s.substring(i));
    }

    var i = 0;
    void upTo(int end) {
      if (end > i) add(widget.t.substring(i, end), FragLook.none, style);
    }

    for (final m in _marks.allMatches(widget.t)) {
      upTo(m.start);
      final p = m[0]!;
      if (p == '\n') {
        frags.add(Frag('', style, look: FragLook.newline));
      } else if (p[0] == '*' && (widget.blank || widget.answer != null)) {
        frags.add(Frag(plain(widget.answer ?? ''), style.copyWith(fontWeight: FontWeight.w700), look: FragLook.gap));
      } else if (p[0] == '*') {
        add(p.substring(1, p.length - 1), widget.target == null ? FragLook.mark : FragLook.none, style.copyWith(fontWeight: FontWeight.w700, color: widget.target));
      } else if (p[0] == '<') {
        add(p.substring(3, p.length - 4), FragLook.line, style);
      } else {
        frags.add(Frag(p[1], style.copyWith(fontFamily: 'Baloo', fontWeight: FontWeight.w700, fontSize: style.fontSize! * .8), look: FragLook.box));
      }
      i = m.end;
    }
    upTo(widget.t.length);
    return Ruby(
      frags: frags,
      label: plain(widget.blank ? widget.t.replaceAll(RegExp(r'\*[^*]+\*'), '…') : widget.t),
      align: widget.align,
      scaler: MediaQuery.textScalerOf(context),
      ink: ink,
      muted: pal.muted,
      mark: context.lineColor.withValues(alpha: .38),
      // Room for the readings, even where this line has none, so that lines stay evenly spaced.
      room: frags.any((f) => f.rt != null),
      onTap: pref == Furi.tap ? (n) => setState(() => _open.remove(n) || _open.add(n)) : null,
    );
  }
}

enum FragLook { none, mark, line, gap, box, newline }

/// A piece of text that stays on one line, with the reading written above it.
class Frag {
  final String text;
  final String? rt;
  final TextStyle style;
  final FragLook look;
  final int? tap;
  const Frag(this.text, this.style, {this.rt, this.look = FragLook.none, this.tap});
  @override
  bool operator ==(Object o) => o is Frag && o.text == text && o.rt == rt && o.style == style && o.look == look && o.tap == tap;
  @override
  int get hashCode => Object.hash(text, rt, style, look, tap);
}

class Ruby extends LeafRenderObjectWidget {
  final List<Frag> frags;
  final String label;
  final TextAlign align;
  final TextScaler scaler;
  final Color ink, muted, mark;
  final bool room;
  final void Function(int)? onTap;
  const Ruby({super.key, required this.frags, required this.label, required this.align, required this.scaler, required this.ink, required this.muted, required this.mark, required this.room, this.onTap});
  @override
  RenderRuby createRenderObject(BuildContext context) => RenderRuby(this);
  @override
  void updateRenderObject(BuildContext context, RenderRuby r) => r.widget = this;
}

class _Box {
  final Frag f;
  final TextPainter text;
  final TextPainter? rt;
  final double w;

  /// The kana that follow a kanji stay with it.
  final bool glued;
  Offset at = Offset.zero;
  _Box(this.f, this.text, this.rt, this.w, this.glued);
}

class RenderRuby extends RenderBox {
  RenderRuby(this._w);
  Ruby _w;
  set widget(Ruby w) {
    final same = _w.room == w.room && _w.align == w.align && _w.scaler == w.scaler && _w.muted == w.muted && _w.frags.length == w.frags.length && _w.frags.indexed.every((x) => x.$2 == w.frags[x.$1]);
    final paint = _w.mark != w.mark || _w.ink != w.ink;
    _w = w;
    if (!same) {
      _drop();
      markNeedsLayout();
      markNeedsSemanticsUpdate();
    } else if (paint) {
      markNeedsPaint();
    }
  }

  List<_Box>? _boxes;
  double _rise = 0, _baseline = 0;
  void _drop() {
    for (final b in _boxes ?? const <_Box>[]) {
      b.text.dispose();
      b.rt?.dispose();
    }
    _boxes = null;
  }

  @override
  void dispose() {
    _tap.dispose();
    _drop();
    super.dispose();
  }

  TextPainter _paint(String s, TextStyle st) =>
      TextPainter(text: TextSpan(text: s, style: st), textDirection: TextDirection.ltr, textScaler: _w.scaler, maxLines: 1)..layout();
  static final _ends = RegExp(r'[、。！？!?」』）… ]$');
  static final _starts = RegExp(r'^[一-龯々ァ-ヴ「『（A-Za-z0-9]');
  static final _never = RegExp(r'^[、。！？!?」』）…ー」,.;:»%]');

  _Box _box(Frag f, bool glued) {
    final t = _paint(f.text, f.style);
    final size = f.style.fontSize ?? 16;
    final r = f.rt == null ? null : _paint(f.rt!, TextStyle(fontFamily: 'Zen', fontWeight: FontWeight.w500, fontSize: max(size * .5, 9), height: 1.1, color: _w.muted, leadingDistribution: TextLeadingDistribution.even));
    final w = switch (f.look) {
      FragLook.gap => max(t.width + 12, _w.scaler.scale(size) * 3),
      FragLook.box => _w.scaler.scale(size) * 2.6,
      _ => max(t.width, r?.width ?? 0),
    };
    return _Box(f, t, r, w, glued);
  }

  List<_Box> _build() {
    if (_boxes != null) return _boxes!;
    final out = <_Box>[];
    Frag? last;
    for (final f in _w.frags) {
      final free = last == null || last.look == FragLook.newline || f.look == FragLook.newline || _ends.hasMatch(last.text) && !_never.hasMatch(f.text) || f.rt != null && last.rt == null && RegExp(r'[ぁ-んァ-ヴーA-Za-z0-9]$').hasMatch(last.text) && last.text != 'お' && last.text != 'ご' || last.rt == null && _starts.hasMatch(f.text) && RegExp(r'[ぁ-ん]$').hasMatch(last.text) || f.look == FragLook.gap || last.look == FragLook.gap && !_never.hasMatch(f.text);
      out.add(_box(f, !free));
      last = f;
    }
    _rise = !_w.room ? 0 : out.fold(0.0, (a, b) => max(a, b.rt?.height ?? 0));
    return _boxes = out;
  }

  /// Cuts text wider than the page into its letters.
  List<_Box> _fit(List<_Box> all, double width) {
    if (!all.any((b) => b.w > width && b.f.text.length > 1 && b.f.look != FragLook.gap)) return all;
    final out = <_Box>[];
    for (final b in all) {
      if (b.w <= width || b.f.text.length < 2 || b.f.look == FragLook.gap) {
        out.add(b);
        continue;
      }
      for (final (i, r) in b.f.text.runes.indexed) {
        out.add(_box(Frag(String.fromCharCode(r), b.f.style, look: b.f.look, tap: b.f.tap), i == 0 && b.glued));
      }
      b.text.dispose();
      b.rt?.dispose();
    }
    return _boxes = out;
  }

  Size _flow(double width, {bool place = true}) {
    final boxes = place ? _fit(_build(), width) : _build();
    final rows = <List<_Box>>[[]];
    var x = 0.0;
    for (var i = 0; i < boxes.length;) {
      if (boxes[i].f.look == FragLook.newline) {
        rows.add([]);
        x = 0;
        i++;
        continue;
      }
      var j = i + 1, w = boxes[i].w;
      while (j < boxes.length && boxes[j].glued) {
        w += boxes[j++].w;
      }
      // A phrase longer than the line is spread over several.
      if (w > width) {
        j = i + 1;
        w = boxes[i].w;
      }
      // The space that ends a line takes no room.
      final tail = boxes[j - 1].f.text.endsWith(' ') ? boxes[j - 1].text.width - _trim(boxes[j - 1]) : 0.0;
      if (x > 0 && x + w - tail > width + .5) {
        rows.add([]);
        x = 0;
      }
      rows.last.addAll(boxes.getRange(i, j));
      x += w;
      i = j;
    }
    double used(List<_Box> r) => r.fold(0.0, (a, b) => a + b.w) - (r.isNotEmpty && r.last.f.text.endsWith(' ') ? r.last.text.width - _trim(r.last) : 0);
    final wide = min(width, rows.fold(0.0, (a, r) => max(a, used(r))));
    var y = 0.0;
    for (final (n, r) in rows.indexed) {
      final up = r.fold(0.0, (a, b) => max(a, b.text.computeDistanceToActualBaseline(TextBaseline.alphabetic)));
      final h = r.fold(0.0, (a, b) => max(a, b.text.height));
      if (place) {
        var x = _w.align == TextAlign.center ? (wide - used(r)) / 2 : 0.0;
        for (final b in r) {
          b.at = Offset(x, y + _rise + up - b.text.computeDistanceToActualBaseline(TextBaseline.alphabetic));
          x += b.w;
        }
        if (n == 0) _baseline = _rise + up;
      }
      y += _rise + (r.isEmpty ? (_w.scaler.scale(16)) : h);
    }
    return Size(wide, y);
  }

  double _trim(_Box b) => b.f.text.trim().isEmpty ? 0 : b.text.getOffsetForCaret(TextPosition(offset: b.f.text.trimRight().length), Rect.zero).dx;

  @override
  void performLayout() => size = constraints.constrain(_flow(constraints.maxWidth));
  @override
  Size computeDryLayout(BoxConstraints constraints) => constraints.constrain(_flow(constraints.maxWidth, place: false));
  @override
  double? computeDistanceToActualBaseline(TextBaseline baseline) => _baseline;
  @override
  double computeMaxIntrinsicWidth(double height) => _flow(double.infinity, place: false).width.ceilToDouble();
  @override
  double computeMinIntrinsicWidth(double height) => _build().fold(0.0, (a, b) => max(a, min(b.w, 60)));
  @override
  double computeMinIntrinsicHeight(double width) => _flow(width, place: false).height;
  @override
  double computeMaxIntrinsicHeight(double width) => _flow(width, place: false).height;

  @override
  void paint(PaintingContext context, Offset offset) {
    final c = context.canvas;
    for (final b in _boxes ?? const <_Box>[]) {
      final at = offset + b.at, p = Paint()..color = _w.ink;
      final font = _w.scaler.scale(b.f.style.fontSize ?? 16);
      final base = at.dy + b.text.computeDistanceToActualBaseline(TextBaseline.alphabetic);
      switch (b.f.look) {
        case FragLook.mark:
          c.drawRect(Rect.fromLTRB(at.dx, base - font * .18, at.dx + b.w, base + font * .14), Paint()..color = _w.mark);
        case FragLook.line:
          c.drawRect(Rect.fromLTWH(at.dx, base + font * .22, b.w, 2.5), p);
        case FragLook.gap:
          c.drawRect(Rect.fromLTWH(at.dx + 3, base + font * .22, b.w - 6, 3), p);
        case FragLook.box:
          c.drawRect(Rect.fromLTWH(at.dx + 3, base - font * 1.15, b.w - 6, font * 1.6), p..style = PaintingStyle.stroke..strokeWidth = 2);
        case FragLook.none || FragLook.newline:
      }
      b.text.paint(c, at + Offset((b.w - b.text.width) / 2, 0));
      if (b.rt case final r?) {
        // Close above the letters, whatever the line height.
        final top = base - font * .92;
        r.paint(c, Offset(at.dx + (b.w - r.width) / 2, top - r.height));
      }
    }
  }

  @override
  bool hitTestSelf(Offset position) => _w.onTap != null && _hit(position) != null;
  int? _hit(Offset p) {
    for (final b in _boxes ?? const <_Box>[]) {
      if (b.f.tap != null && Rect.fromLTWH(b.at.dx - 4, b.at.dy - _rise - 4, b.w + 8, b.text.height + _rise + 8).contains(p)) return b.f.tap;
    }
    return null;
  }

  /// Wins over the card underneath, which would turn over.
  late final _tap = TapGestureRecognizer(debugOwner: this)..onTapUp = _tapped;
  void _tapped(TapUpDetails d) {
    final n = _hit(d.localPosition);
    if (n != null) _w.onTap?.call(n);
  }

  @override
  void handleEvent(PointerEvent event, BoxHitTestEntry entry) {
    if (event is PointerDownEvent && _w.onTap != null) _tap.addPointer(event);
  }

  @override
  void describeSemanticsConfiguration(SemanticsConfiguration config) {
    super.describeSemanticsConfiguration(config);
    config
      ..isSemanticBoundary = false
      ..label = _w.label
      ..textDirection = TextDirection.ltr;
  }
}
