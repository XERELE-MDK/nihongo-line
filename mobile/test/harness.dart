import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nihongo_line/core/engine.dart';
import 'package:nihongo_line/core/nav.dart';
import 'package:nihongo_line/core/store.dart';
import 'package:nihongo_line/main.dart';

/// Opens every screen on a small, a common and a turned phone, by day and by night, with the real content and the
/// real engine. An overflow or an exception fails the test. With SHOTS set, each screen is also saved there as a picture.
///
/// NIHONGO_CORE, NIHONGO_HOME and NIHONGO_PUBLIC must be set: see tools/test_mobile.sh.
const _paths = [
  '/', '/expressions', '/expressions/salutations', '/expression/salutations/1', '/mots', '/mots/N5/tous', '/mots/N5-1', '/kana', '/kana/katakana', '/kana/K-1', //
  '/regle/allongements', '/confondre/hiragana', '/confondre/katakana', '/kanjis', '/kanjis/N5/tous', '/kanjis/N5-1', '/structure', '/radicaux', '/radicaux/1', '/radical/9', '/radical/85',
  '/verbes', '/verbes/groupes', '/verbes/paires', '/verbes/respect', '/verbes/oral', '/verbe/食べる', '/verbe/書く', '/forme/te', '/forme/cpas', '/videos', '/reviser', '/examen',
  '/chercher', '/station/N5-1', '/station/K-1', '/mot/0', '/mot/900', '/kanji/時', '/kanji/一', '/profil', '/immersion', '/immersion/konbini', '/immersion/rajio',
  '/serie/salutations/1', '/serie/salutations/2', '/serie-mots/N5-1/1', '/serie-kanji/N5-1/1', '/serie-kanji/N5-1/3', '/serie-kana/K-1/2', '/serie-radicaux/1/1', '/exercice/te', '/regle/allongements/essai',
  '/confondre/hiragana/essai', '/lecon/N5-1/w', '/lecon/N5-1/g', '/lecon/K-1/a', '/connexion',
];
final _shots = Platform.environment['SHOTS'];

Future<void> _fonts() async {
  const files = {
    'Nunito': ['Nunito-Regular', 'Nunito-Bold'],
    'Baloo': ['Baloo2-Bold', 'Baloo2-ExtraBold'],
    'Zen': ['zen-Bold', 'zen-Medium'],
  };
  for (final MapEntry(:key, :value) in files.entries) {
    final l = FontLoader(key);
    for (final f in value) {
      l.addFont(Future.value(ByteData.sublistView(File('fonts/$f.ttf').readAsBytesSync())));
    }
    await l.load();
  }
  final sdk = File(Platform.resolvedExecutable).parent.parent.parent.parent;
  final icons = File('${sdk.path}/artifacts/material_fonts/MaterialIcons-Regular.otf');
  if (icons.existsSync()) await (FontLoader('MaterialIcons')..addFont(Future.value(ByteData.sublistView(icons.readAsBytesSync())))).load();
}

final _paper = GlobalKey();
Future<void> open(WidgetTester t, Size size) async {
  t.view.devicePixelRatio = 2;
  t.view.physicalSize = size * 2;
  t.view.padding = const FakeViewPadding(top: 48, bottom: 32);
  addTearDown(t.view.reset);
  await t.runAsync(() async {
    await _fonts();
    await t.pumpWidget(RepaintBoundary(key: _paper, child: const App()));
    for (var i = 0; i < 200 && navigator.currentState == null; i++) {
      await Future<void>.delayed(const Duration(milliseconds: 50));
      await t.pump();
    }
  });
  await t.pump(const Duration(seconds: 2));
  expect(navigator.currentState, isNotNull, reason: 'the app never opened');
}

Future<void> shot(WidgetTester t, String name) async {
  if (_shots == null) return;
  await t.runAsync(() async {
    final image = await (_paper.currentContext!.findRenderObject()! as RenderRepaintBoundary).toImage();
    final png = await image.toByteData(format: ui.ImageByteFormat.png);
    File('$_shots/$name.png').writeAsBytesSync(png!.buffer.asUint8List());
  });
}

Future<void> settle(WidgetTester t) async {
  for (var i = 0; i < 8; i++) {
    await t.pump(const Duration(milliseconds: 300));
  }
}

void everyScreen(String name, Size size, {bool dark = false}) =>
    testWidgets('every screen, $name', (t) async {
      // All the faults of a run are told at once, each with its screen and the line of the widget.
      final faults = <String>{}, usual = FlutterError.onError;
      var at = 'opening';
      FlutterError.onError = (d) {
        final text = d.toString(), lines = text.split('\n'), where = RegExp(r'\S+/lib/(\S+:\d+)').firstMatch(text)?[1];
        faults.add('$at: ${d.exceptionAsString().split('\n').take(3).join(' ')} [${where ?? lines.where((l) => l.contains('package:nihongo_line')).take(2).join(' ')}]');
      };
      addTearDown(() => FlutterError.onError = usual);
      await open(t, size);
      await shot(t, '$name-welcome');
      store.set({'welcomed': true, 'level': 'N5', 'theme': dark ? 'dark' : 'light', 'palette': dark ? 'sumi' : 'shu'});
      if (store.cards.isEmpty) {
        for (final k in ['e:はじめまして', 'w:時間|じかん', 'k:一', 'k:二', 'a:あ']) {
          Engine.call('log', {'e': {'k': 'r', 'c': k, 'g': 1}});
        }
        store.refresh();
      }
      for (final path in _paths) {
        at = path;
        go(path);
        await settle(t);
        await shot(t, '$name${path.replaceAll('/', '_')}');
        final list = find.byType(Scrollable).evaluate().where((e) => (e.widget as Scrollable).axisDirection == AxisDirection.down).firstOrNull;
        if (list != null) {
          final state = (list as StatefulElement).state as ScrollableState;
          for (var i = 0; i < 40 && state.mounted && state.position.pixels < state.position.maxScrollExtent; i++) {
            state.position.jumpTo((state.position.pixels + size.height * .8).clamp(0, state.position.maxScrollExtent));
            await t.pump(const Duration(milliseconds: 50));
            if (i == 0) await shot(t, '$name${path.replaceAll('/', '_')}~2');
          }
        }
        if (path.split('/').length > 2) navigator.currentState!.popUntil((r) => r.isFirst);
        await settle(t);
      }
      await t.pumpWidget(const SizedBox());
      await t.pump(const Duration(seconds: 20));
      FlutterError.onError = usual;
      expect(faults.join('\n'), isEmpty);
    });
