import 'package:flutter/material.dart';

import '../core/store.dart';
import 'decks.dart';
import 'exam.dart';
import 'home.dart';
import 'immersion.dart';
import 'kana_rules.dart';
import 'lesson.dart';
import 'profile.dart';
import 'review.dart';
import 'search.dart';
import 'structure.dart';
import 'verbs.dart';
import 'videos.dart';

/// The screen at an address. Unknown ones lead home.
Widget screen(String path) {
  final p = path.split('/').skip(1).toList(), b = p.length > 1 ? p[1] : '', c = p.length > 2 ? p[2] : '', n = int.tryParse(c) ?? 0;
  return switch (p.firstOrNull) {
    'expressions' => b.isEmpty ? const Expressions() : ThemePage(b),
    'serie' => Series('expr', b, n),
    'expression' => ExpressionPage(b, n),
    'mots' => Words(b, all: c == 'tous'),
    'serie-mots' => Series('words', b, n),
    'kana' => Kanas(b),
    'serie-kana' => Series('kana', b, n),
    'regle' => c.isEmpty ? RulePage(b) : RuleTest(b),
    'confondre' => c.isEmpty ? AlikePage(b) : AlikeTest(b),
    'kanjis' => Kanjis(b, all: c == 'tous'),
    'serie-kanji' => Series('kanji', b, n),
    'structure' => const Structure(),
    'radicaux' => Radicals(b),
    'serie-radicaux' => Series('radicals', b, n),
    'radical' => RadicalPage(int.tryParse(b) ?? 0),
    'verbes' => b.isEmpty ? const Verbs() : Topic(b),
    'verbe' => VerbPage(b),
    'forme' => FormPage(b),
    'exercice' => Drill(b),
    'videos' => const Videos(),
    'reviser' => const ReviewHome(),
    'cartes' => const Cards(),
    'liste' => ItemList(b),
    'seance' => Practice(b),
    'examen' => const ExamHome(),
    'epreuve' => const Exam(),
    'chercher' => const Search(),
    'mot' => WordPage(int.tryParse(b) ?? 0),
    'kanji' => KanjiPage(b),
    'station' => StationPage(b),
    'lecon' => LessonPage(b, c),
    'immersion' => b.isEmpty ? const Immersions() : b == 'bain' ? Bath(c) : Immersion(b),
    'profil' => const Profile(),
    'connexion' => const SignIn(),
    _ => store.welcomed ? const Home() : const Welcome(),
  };
}
