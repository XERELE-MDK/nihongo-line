import 'package:flutter/material.dart';

import '../core/content.dart';
import '../core/generated.dart';
import '../core/look.dart';
import '../core/native.dart';
import '../core/nav.dart';
import '../ui/japanese.dart';
import '../ui/parts.dart';
import '../ui/toast.dart';

void _open(String url) => Native.openVideo(url).catchError((Object e) => toast('$e'));

class VideoRow extends StatelessWidget {
  final Video v;
  final String? lesson;
  const VideoRow(this.v, {super.key, this.lesson});
  @override
  Widget build(BuildContext context) => Row(
    children: [
      Expanded(
        child: Pressable(
          onTap: () => _open('https://www.youtube.com/watch?v=${v.id}'),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
            child: Row(
              children: [
                Icon(Icons.play_circle_outline_rounded, size: 32, color: context.pal.cta),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [Text(v.t, style: ui(17, b: true, h: 1.25)), Muted('${(v.s / 60).round()} min, sur YouTube', size: 15)],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
      if (lesson != null)
        Padding(
          padding: const EdgeInsets.only(right: 8),
          child: Semantics(
            button: true,
            label: 'Leçon de l’application : ${v.t}',
            excludeSemantics: true,
            child: GestureDetector(
              onTap: () => go(lesson!),
              child: Container(
                height: 44,
                padding: const EdgeInsets.only(left: 12, right: 4),
                decoration: BoxDecoration(color: context.pal.soft, borderRadius: BorderRadius.circular(12)),
                child: Row(children: [Text('Leçon', style: ui(16, b: true)), const Icon(Icons.chevron_right_rounded, size: 20)]),
              ),
            ),
          ),
        ),
    ],
  );
}

/// The videos that go with a lesson, if there are any.
List<Widget> watch(String on) {
  final list = [
    for (final c in course)
      for (final v in c.v)
        if (v.on.contains(on)) v,
  ];
  return list.isEmpty
      ? const []
      : [
          const H2('En vidéo, avec Julien Fontanier'),
          Rows([for (final v in list) VideoRow(v)]),
        ];
}

/// Where the app covers the same point as a video.
String? _here(Video v) {
  if (v.on.isEmpty) return null;
  final x = v.on.first;
  if (x == 'alike') return '/confondre/hiragana';
  if (D.rules.any((r) => r.id == x)) return '/regle/$x';
  if (D.deck('words', x) != null) return '/mots/$x';
  if (x == 'groupes') return '/verbes/$x';
  return D.form(x) != null ? '/forme/$x' : D.lessonOf(x);
}

class Videos extends StatelessWidget {
  const Videos({super.key});
  @override
  Widget build(BuildContext context) => Screen(
    children: [
      const Bar('Cours en vidéo'),
      const Bubble(text: 'Julien Fontanier enseigne le japonais en français, gratuitement, sur sa chaîne « Cours de japonais ! ». Ses vidéos s’ouvrent dans YouTube et demandent Internet.'),
      for (final c in course) ...[
        Padding(
          padding: const EdgeInsets.only(top: 8),
          child: Row(
            children: [
              Seal(c.seal),
              const SizedBox(width: 12),
              Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(c.t, style: hd(22)), Muted(c.x)])),
            ],
          ),
        ),
        if (c.seal == '動')
          Panel(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: gaps(8, [
                Text('Ses mots et ceux de l’application', style: hd(18)),
                for (final (name, base, text) in terms)
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Wrap(crossAxisAlignment: WrapCrossAlignment.end, spacing: 8, children: [Text(name, style: ui(17, b: true)), J(base, mode: Furi.all, style: jp(17))]),
                      J(text, mode: Furi.all, mix: true, style: ui(16)),
                    ],
                  ),
              ]),
            ),
          ),
        Rows([for (final v in c.v) VideoRow(v, lesson: _here(v))]),
      ],
      Ghost('Voir sa chaîne YouTube', onTap: () => _open(channel)),
    ],
  );
}
