import 'package:flutter/material.dart';

import '../screens/screens.dart';
import 'store.dart';

final navigator = GlobalKey<NavigatorState>();
const tabs = [('/', '家', 'Accueil'), ('/expressions', '札', 'Flashcards'), ('/reviser', '復', 'Réviser'), ('/examen', '試', 'Examen'), ('/chercher', '辞', 'Chercher')];
bool _isTab(String p) => p == '/' || p == '/reviser' || p == '/examen' || p == '/chercher' || RegExp(r'^/(expressions|mots|kana|kanjis|verbes)$').hasMatch(p);

/// Opens a screen by its address, the same ones as in the web app: /serie/saluer/1.
void go(String path) {
  final n = navigator.currentState!;
  if (path == '/') {
    n.popUntil((r) => r.isFirst);
  } else if (_isTab(path)) {
    n.pushAndRemoveUntil(_route(path, still: true), (r) => r.isFirst);
  } else {
    n.push(_route(path));
  }
}

/// Opens a screen in place of this one.
void replace(String path) => navigator.currentState!.pushReplacement(_route(path, still: true));
void back() {
  final n = navigator.currentState!;
  if (n.canPop()) n.pop();
}

Route<void> _route(String path, {bool still = false}) => _Slide(path, still);
Route<void> route(String path) => _route(path, still: true);

class _Slide extends PageRouteBuilder<void> {
  _Slide(String path, bool still)
    : super(
        settings: RouteSettings(name: path),
        transitionDuration: Duration(milliseconds: still ? 0 : 220),
        reverseTransitionDuration: Duration(milliseconds: still ? 0 : 180),
        pageBuilder: (_, _, _) => _Live(path),
        transitionsBuilder: (context, a, _, child) {
          if (MediaQuery.disableAnimationsOf(context)) return child;
          final t = CurvedAnimation(parent: a, curve: Curves.easeOut);
          return FadeTransition(
            opacity: t,
            child: SlideTransition(position: Tween(begin: const Offset(.05, 0), end: Offset.zero).animate(t), child: child),
          );
        },
      );
}

/// Any change to the settings or the journal redraws the screen in front. The ones behind wait until they come back.
class _Live extends StatefulWidget {
  final String path;
  const _Live(this.path);
  @override
  State<_Live> createState() => _LiveState();
}

class _LiveState extends State<_Live> {
  void _changed() {
    if (mounted && ModalRoute.of(context)!.isCurrent) _redraw();
  }

  /// Reaches the constant widgets too, which Flutter would otherwise never build twice.
  void _redraw() {
    void mark(Element e) {
      e.markNeedsBuild();
      e.visitChildren(mark);
    }

    context.visitChildElements(mark);
  }

  bool _front = true;
  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final front = ModalRoute.isCurrentOf(context) ?? true;
    if (front && !_front) WidgetsBinding.instance.addPostFrameCallback((_) => mounted ? _redraw() : null);
    _front = front;
  }

  @override
  void initState() {
    super.initState();
    store.addListener(_changed);
  }

  @override
  void dispose() {
    store.removeListener(_changed);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => screen(widget.path);
}
