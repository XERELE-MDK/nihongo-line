import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nihongo_line/core/content.dart';
import 'package:nihongo_line/core/native.dart';
import 'package:nihongo_line/core/nav.dart';
import 'package:nihongo_line/core/store.dart';
import 'package:nihongo_line/ui/parts.dart';

import 'harness.dart';

/// Lives through the app as a learner does: cards, lesson, exam, immersion, bath.
void main() {
  Future<void> tap(WidgetTester t, String label) async {
    final f = find.text(label).hitTestable();
    expect(f, findsWidgets, reason: 'no « $label » to press');
    await t.tap(f.last);
    await settle(t);
  }

  Future<void> begin(WidgetTester t) async {
    await open(t, const Size(390, 844));
    store.set({'welcomed': true, 'level': 'N5', 'theme': 'light'});
    await settle(t);
  }

  Future<void> close(WidgetTester t) async {
    await t.pumpWidget(const SizedBox());
    await t.pump(const Duration(seconds: 20));
  }

  testWidgets('a series, then its reviews', (t) async {
    await begin(t);
    go('/serie/bienvenue/1');
    await settle(t);
    final n = (D.deck('expr', 'bienvenue')!).items.length;
    await tap(t, 'Retourner la carte');
    await shot(t, 'card-back');
    await tap(t, 'À revoir');
    for (var i = 1; i < n; i++) {
      await tap(t, 'Retourner la carte');
      await tap(t, 'Je sais');
    }
    expect(find.textContaining('premier coup'), findsNothing, reason: 'the missed card must come back');
    await t.fling(find.text('Touchez la carte pour la retourner'), const Offset(200, 0), 900); // a closed card stays
    await settle(t);
    await tap(t, 'Retourner la carte');
    await tap(t, 'Je sais');
    expect(find.text('${n - 1} sur $n du premier coup'), findsOneWidget);
    await shot(t, 'series-end');
    expect(store.cards.length, n);
    expect(store.done, contains('E-bienvenue/1'));
    for (final (i, x) in D.deck('words', 'N5-1')!.items.take(4).indexed) {
      store.review(x.key, i == 0 ? 1 : 3);
    }
    store.review('k:時', 1);
    store.review('a:あ', 1);
    store.review(D.grammar.first.key, 1);
    store.refresh();
    go('/reviser');
    await settle(t);
    await shot(t, 'review-home');
    if (store.due.isNotEmpty) {
      go('/cartes');
      await settle(t);
      for (var i = 0; i < 60 && find.text('Voir la réponse').evaluate().isNotEmpty; i++) {
        await tap(t, 'Voir la réponse');
        await shot(t, 'review-$i');
        await tap(t, 'Su');
      }
      expect(find.text('Révision terminée'), findsOneWidget);
    }
    expect(t.takeException(), isNull);
    await close(t);
  });

  testWidgets('a whole lesson, with one mistake', (t) async {
    await begin(t);
    store.set({'typing': false});
    go('/lecon/N5-2/w');
    await settle(t);
    var wrong = false, asked = 0;
    for (var i = 0; i < 120 && find.textContaining('partie terminée').evaluate().isEmpty; i++) {
      final choices = find.byType(Choices).evaluate().map((e) => e.widget as Choices).firstOrNull;
      if (choices != null && choices.picked == null) {
        asked++;
        final right = choices.options.indexOf(choices.answer), j = wrong ? right : (right + 1) % choices.options.length;
        wrong = true;
        final option = find.descendant(of: find.byType(Choices), matching: find.byType(Tactile)).at(j);
        await t.ensureVisible(option);
        await t.tap(option);
        await settle(t);
        if (asked < 3) await shot(t, 'lesson-$asked');
      }
      await tap(t, 'Continuer');
    }
    expect(find.text('1 élément à retravailler.', findRichText: true).evaluate().isNotEmpty || find.textContaining('1 élément à retravailler').evaluate().isNotEmpty, isTrue);
    expect(store.done, contains('N5-2/w'));
    await shot(t, 'lesson-end');
    expect(t.takeException(), isNull);
    await close(t);
  });

  testWidgets('a written reading', (t) async {
    await begin(t);
    store.set({'typing': true});
    go('/lecon/N5-2/w');
    await settle(t);
    for (var i = 0; i < 80 && find.byType(TextField).evaluate().isEmpty; i++) {
      final choices = find.byType(Choices).evaluate().map((e) => e.widget as Choices).firstOrNull;
      if (choices != null) {
        final option = find.descendant(of: find.byType(Choices), matching: find.byType(Tactile)).at(choices.options.indexOf(choices.answer));
        await t.ensureVisible(option);
        await t.tap(option);
        await settle(t);
      }
      await tap(t, 'Continuer');
    }
    final w = D.words.firstWhere((w) => w.jp == (find.byType(Board).evaluate().first.widget as Board).face);
    await t.enterText(find.byType(TextField), w.ro);
    await settle(t);
    await shot(t, 'typing');
    await tap(t, 'Vérifier');
    await shot(t, 'typing-checked');
    expect(find.text('Exact\u00a0!'), findsOneWidget);
    await shot(t, 'typing-right');
    expect(t.takeException(), isNull);
    await close(t);
  });

  testWidgets('a mock exam, paused and taken again', (t) async {
    await begin(t);
    go('/examen');
    await settle(t);
    await tap(t, 'Commencer l’examen blanc');
    var n = 0;
    for (var i = 0; i < 200 && find.text('Résultat').evaluate().isEmpty; i++) {
      final fault = t.takeException();
      expect(fault, isNull, reason: 'exam question $n');
      // The answers of a long text lie below the screen: one scrolls down to them, as on the phone.
      final options = find.descendant(of: find.byType(ListView), matching: find.byWidgetPredicate((w) => w is Tactile && w.radius == 16));
      for (var k = 0; k < 6 && options.hitTestable().evaluate().isEmpty; k++) {
        await t.drag(find.byType(ListView), const Offset(0, -300));
        await t.pump(const Duration(milliseconds: 300));
      }
      await t.tap(options.hitTestable().first);
      await t.pump(const Duration(milliseconds: 300));
      if (n++ % 9 == 0) await shot(t, 'exam-$n');
      if (n == 12) {
        back();
        await settle(t);
        await shot(t, 'exam-paused');
        await tap(t, 'Reprendre l’épreuve');
        continue;
      }
      if (find.text('Suivant').evaluate().isNotEmpty) {
        await t.tap(find.text('Suivant'));
        await t.pump(const Duration(milliseconds: 400));
      } else {
        await tap(t, 'Terminer');
        if (n < 30) await shot(t, 'exam-sheet');
        final last = find.text('Rendre la copie').evaluate().isNotEmpty;
        await tap(t, last ? 'Rendre la copie' : 'Rendre la section et passer à la suivante');
      }
    }
    expect(find.text('Résultat'), findsOneWidget);
    expect(store.exams.length, 1);
    await shot(t, 'exam-result');
    expect(t.takeException(), isNull);
    await close(t);
  });

  testWidgets('an immersion session', (t) async {
    await begin(t);
    final s = D.scenes.first;
    go('/immersion/${s.id}');
    await settle(t);
    await t.scrollUntilVisible(find.text('Commencer'), 200, scrollable: find.byType(Scrollable).last);
    await tap(t, 'Commencer');
    await shot(t, 'im-0');
    expect(find.text(s.at.f), findsNothing, reason: 'the French stays hidden');
    await t.pump(const Duration(seconds: 2));
    await shot(t, 'im-0b');
    for (var i = 0; i < 60 && find.byType(Choices).evaluate().isEmpty; i++) {
      await t.pump(const Duration(milliseconds: 500));
    }
    for (var i = 0; i < s.q.length; i++) {
      final c = find.byType(Choices).evaluate().first.widget as Choices;
      await t.tap(find.descendant(of: find.byType(Choices), matching: find.byType(Tactile)).at(c.options.indexOf(c.answer)));
      await settle(t);
      if (i == 0) await shot(t, 'im-1');
      await tap(t, 'つぎへ');
    }
    await shot(t, 'im-2');
    final eye = find.byIcon(Icons.visibility_off_outlined);
    final finger = await t.startGesture(t.getCenter(eye));
    await t.pump(const Duration(milliseconds: 300));
    expect(find.text(s.at.f), findsOneWidget);
    await shot(t, 'im-2-eye');
    await finger.up();
    await t.pump(const Duration(seconds: 2));
    expect(find.text(s.at.f), findsNothing);
    await tap(t, 'つぎへ');
    await shot(t, 'im-3');
    await tap(t, 'とめる');
    await tap(t, 'つづける');
    await tap(t, 'つぎへ');
    for (var i = 0; i < 80 && find.text('Terminer').evaluate().isEmpty; i++) {
      if (find.text('言いました').evaluate().isNotEmpty) {
        if (i < 6) await shot(t, 'im-4');
        await t.tap(find.text('言いました'));
      }
      await t.pump(const Duration(milliseconds: 700));
    }
    await settle(t);
    await shot(t, 'im-5');
    expect(find.textContaining('3 bonnes réponses sur 3'), findsOneWidget);
    expect(find.textContaining('1 coup'), findsOneWidget);
    expect(store.done, contains('I-${s.id}'));
    // The first journey has already learnt some of them: the app of all the journeys is the same one.
    final before = store.cards.length, known = s.k.where((k) => !store.cards.containsKey(k)).length;
    final add = find.textContaining('Ajouter à mes révisions');
    for (var i = 0; i < 12 && add.hitTestable().evaluate().isEmpty; i++) {
      await t.drag(find.byType(ListView), const Offset(0, -200));
      await t.pump(const Duration(milliseconds: 300));
    }
    await settle(t);
    await t.tap(add);
    await settle(t);
    expect(store.cards.length, before + known);
    expect(t.takeException(), isNull);
    await close(t);
  });

  testWidgets('a listening bath', (t) async {
    await begin(t);
    go('/immersion/bain/N5-10');
    await settle(t);
    final first = Voice.last;
    await shot(t, 'bath');
    await t.pump(const Duration(seconds: 3));
    await t.pump(const Duration(seconds: 3));
    expect(Voice.last, isNot(first));
    await tap(t, '文を見る');
    await shot(t, 'bath-text');
    await tap(t, 'とめる');
    final held = Voice.last;
    await t.pump(const Duration(seconds: 5));
    expect(Voice.last, held);
    await tap(t, 'つぎの話');
    expect(Voice.last, isNot(held));
    expect(t.takeException(), isNull);
    await close(t);
  });
}
