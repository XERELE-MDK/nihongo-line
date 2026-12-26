import 'dart:async';

import 'package:flutter/material.dart';

import '../core/look.dart';

final _message = ValueNotifier<String?>(null);
Timer? _timer;

/// A short message above the navigation bar.
void toast(String m) {
  _message.value = m;
  _timer?.cancel();
  _timer = Timer(const Duration(milliseconds: 3600), () => _message.value = null);
}

class Toasts extends StatelessWidget {
  const Toasts({super.key});
  @override
  Widget build(BuildContext context) => ValueListenableBuilder(
    valueListenable: _message,
    builder: (context, m, _) {
      final p = context.pal;
      return Positioned(
        left: 16,
        right: 16,
        bottom: MediaQuery.paddingOf(context).bottom + 92,
        child: IgnorePointer(
          child: AnimatedSwitcher(
            duration: context.quick(200),
            child: m == null
                ? const SizedBox.shrink()
                : Center(
                    child: Container(
                      constraints: const BoxConstraints(maxWidth: 460),
                      padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
                      decoration: BoxDecoration(color: p.ink, borderRadius: BorderRadius.circular(16)),
                      child: Semantics(liveRegion: true, child: Text(m, style: ui(16, b: true, c: p.surface))),
                    ),
                  ),
          ),
        ),
      );
    },
  );
}
