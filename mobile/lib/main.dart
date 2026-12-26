import 'dart:async';
import 'dart:io';
import 'dart:isolate';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'core/content.dart';
import 'core/engine.dart';
import 'core/generated.dart';
import 'core/look.dart';
import 'core/native.dart';
import 'core/nav.dart';
import 'core/store.dart';
import 'screens/exam.dart';
import 'ui/scene.dart';
import 'ui/toast.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
  runApp(const App());
}

/// Reads the content and the journal. The heavy part runs beside the interface, which keeps drawing.
Future<void> start() async {
  const names = ['core', 'kanji', 'guide', 'exams', 'audio', 'immersion'];
  final dir = await Native.filesDir();
  final bytes = await Future.wait([for (final n in names) Native.asset('data/$n.json')]);
  final files = {for (final (i, n) in names.indexed) n: bytes[i]};
  final (content, settings, state) = await _load(files, dir);
  D = content;
  Sitting.file = File('$dir/exam.json');
  store.start(settings, state);
  if (!store.imported) {
    // First start of this version: the progress made in the former app is taken over, once.
    try {
      final old = await Native.formerApp();
      Engine.call('import', {'events': old?['events'] ?? const [], 'settings': old?['settings'] ?? const {}});
      store.start(Engine.call('settings'), Engine.call('state'));
    } on NativeError {
      // Not marked as done: the next start tries again, and adds the old progress to the new one.
      toast('La progression de l’ancienne version n’a pas pu être reprise. Fermez puis rouvrez l’application pour réessayer.');
    }
  }
}

Future<(Content, Map<String, dynamic>, Map<String, dynamic>)> _load(Map<String, Uint8List> files, String dir) {
  final library = Engine.library;
  return Isolate.run(() {
    Engine.library = library;
    files.forEach(Engine.file);
    final r = Engine.call('open', {'dir': dir}) as Map<String, dynamic>;
    return (Content(files, r['catalog']), r['settings'] as Map<String, dynamic>, r['state'] as Map<String, dynamic>);
  });
}

class App extends StatefulWidget {
  const App({super.key});
  @override
  State<App> createState() => _AppState();
}

class _AppState extends State<App> with WidgetsBindingObserver {
  bool _ready = false;
  Object? _error;
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    store.addListener(_changed);
    _start();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    store.removeListener(_changed);
    super.dispose();
  }

  Future<void> _start() async {
    setState(() => _error = null);
    try {
      await start();
      setState(() => _ready = true);
      if (store.token.isNotEmpty) store.sync().ignore();
    } catch (e) {
      setState(() => _error = e);
    }
  }

  (bool, String, bool)? _was;
  void _changed() {
    final now = (store.welcomed, store.palette, _dark);
    if (now != _was) setState(() => _was = now);
  }

  @override
  void didChangePlatformBrightness() => setState(() {});
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (!_ready) return;
    if (state == AppLifecycleState.resumed) {
      store.refresh(); // the day may have changed
      if (store.token.isNotEmpty) store.sync().ignore();
    } else if (state == AppLifecycleState.paused) {
      Voice.stop();
    }
  }

  bool get _dark => switch (store.theme) {
    'light' => false,
    'dark' => true,
    _ => WidgetsBinding.instance.platformDispatcher.platformBrightness == Brightness.dark,
  };

  @override
  Widget build(BuildContext context) {
    final dark = _dark, id = palettes.containsKey(store.palette) ? store.palette : 'shu', x = palettes[id]!, pal = dark ? x.night : x.day;
    final light = dark ? Brightness.light : Brightness.dark;
    return Look(
      id: id,
      dark: dark,
      pal: pal,
      child: AnnotatedRegion<SystemUiOverlayStyle>(
        value: SystemUiOverlayStyle(
          statusBarColor: Colors.transparent,
          systemNavigationBarColor: Colors.transparent,
          systemNavigationBarContrastEnforced: false,
          statusBarIconBrightness: light,
          systemNavigationBarIconBrightness: light,
        ),
        child: MaterialApp(
          title: 'Nihongo Line',
          debugShowCheckedModeBanner: false,
          navigatorKey: navigator,
          color: pal.cta,
          theme: ThemeData(
            brightness: dark ? Brightness.dark : Brightness.light,
            scaffoldBackgroundColor: pal.bg,
            splashFactory: NoSplash.splashFactory,
            highlightColor: Colors.transparent,
            textSelectionTheme: TextSelectionThemeData(cursorColor: pal.cta, selectionColor: pal.gold.withValues(alpha: .5), selectionHandleColor: pal.cta),
          ),
          onGenerateRoute: (s) => route(s.name ?? '/'),
          home: null,
          initialRoute: '/',
          builder: (context, child) => ColoredBox(
            color: pal.bg,
            child: Stack(
              children: [
                if (_ready) child! else _Opening(_error, _start),
                const Toasts(),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// The few tenths of a second while the content is read.
class _Opening extends StatelessWidget {
  final Object? error;
  final VoidCallback again;
  const _Opening(this.error, this.again);
  @override
  Widget build(BuildContext context) => Material(
    type: MaterialType.transparency,
    child: Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Kippu(mood: error == null ? Mood.calm : Mood.sad, s: 128),
          const SizedBox(height: 14),
          Text('日本語ライン', style: jp(26, c: context.pal.ink)),
          if (error != null) ...[
            Padding(padding: const EdgeInsets.all(24), child: Text('L’application n’a pas pu lire ses données : $error', textAlign: TextAlign.center, style: ui(17, c: context.pal.ink))),
            TextButton(onPressed: again, child: Text('Réessayer', style: ui(18, b: true, c: context.pal.cta))),
          ],
        ],
      ),
    ),
  );
}
