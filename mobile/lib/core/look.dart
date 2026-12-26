import 'dart:math';

import 'package:flutter/material.dart';

import 'generated.dart';

export 'generated.dart' show Pal;

const night = Color(0xFF33243A);
const cream = Color(0xFFFFF3DC);
const lineColors = {
  'K': Color(0xFF8457B0),
  'N5': Color(0xFF2A9D48),
  'N4': Color(0xFF1583CF),
  'N3': Color(0xFFEE7F00),
  'N2': Color(0xFFD23C86),
  'N1': Color(0xFFD32B36),
};
const skillColors = {'voc': Color(0xFF4F7F22), 'kan': Color(0xFFC03A78), 'gra': Color(0xFF3558A8), 'kana': Color(0xFF8457B0), 'oral': Color(0xFFC25A00)};
const _tints = [Color(0xFFC25A00), Color(0xFF4F7F22), Color(0xFFC03A78), Color(0xFF3558A8), Color(0xFF8457B0)];

/// Each series has its own curtain colour.
Color tintOf(int n) => _tints[n % _tints.length];

/// The colour theme, by day or by night.
class Look extends InheritedWidget {
  final String id;
  final bool dark;
  final Pal pal;
  const Look({super.key, required this.id, required this.dark, required this.pal, required super.child});
  static Look of(BuildContext c) => c.dependOnInheritedWidgetOfExactType<Look>()!;
  @override
  bool updateShouldNotify(Look old) => id != old.id || dark != old.dark;
}

/// The colour of a series: curtain, seals, rings.
class Tint extends InheritedWidget {
  final Color color;
  const Tint(this.color, {super.key, required super.child});
  @override
  bool updateShouldNotify(Tint old) => color != old.color;
}

/// The colour of a line: N5, N4…
class LineTint extends InheritedWidget {
  final String line;
  const LineTint(this.line, {super.key, required super.child});
  @override
  bool updateShouldNotify(LineTint old) => line != old.line;
}

extension LookOf on BuildContext {
  Pal get pal => Look.of(this).pal;
  bool get dark => Look.of(this).dark;
  Color get tint => dependOnInheritedWidgetOfExactType<Tint>()?.color ?? pal.seal;
  Color get lineColor => lineColors[dependOnInheritedWidgetOfExactType<LineTint>()?.line ?? 'N5']!;

  /// The tint as text: at night the curtain colours are too deep to be read.
  Color get tintText => dark ? pal.gold : tint;

  /// Nothing moves for a reader who asked the phone for less motion.
  Duration quick(int ms) => MediaQuery.disableAnimationsOf(this) ? Duration.zero : Duration(milliseconds: ms);
  bool get small => MediaQuery.sizeOf(this).width <= 350;
}

TextStyle _style(String f, double s, FontWeight w, Color? c, double h) => TextStyle(
  fontFamily: f,
  // The Japanese font holds no Latin letter, not even the space, and the others no kana.
  fontFamilyFallback: f == 'Zen' ? const ['Nunito'] : const ['Zen'],
  fontSize: s,
  fontWeight: w,
  color: c,
  height: h,
  leadingDistribution: TextLeadingDistribution.even,
  letterSpacing: 0,
);

/// Interface text, headings, and Japanese.
TextStyle ui(double s, {bool b = false, Color? c, double h = 1.35}) => _style('Nunito', s, b ? FontWeight.w700 : FontWeight.w400, c, h);
TextStyle hd(double s, {bool x = false, Color? c, double h = 1.2}) => _style('Baloo', s, x ? FontWeight.w800 : FontWeight.w700, c, h);
TextStyle jp(double s, {bool b = true, Color? c, double h = 1.3}) => _style('Zen', s, b ? FontWeight.w700 : FontWeight.w500, c, h);

/// The size at which `n` Japanese signs hold on one line of a card, between `least` and `most`.
double fit(BuildContext c, int n, double most, [double least = 24]) => ((min(MediaQuery.sizeOf(c).width, 620) - 76) / max(1, n)).clamp(least, most).floorToDouble();
