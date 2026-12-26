import 'dart:async';
import 'dart:math';

import 'package:flutter/material.dart';

import '../core/content.dart';
import '../core/look.dart';
import '../core/native.dart';
import '../core/store.dart';
import '../ui/faces.dart';
import '../ui/japanese.dart';
import '../ui/parts.dart';
import '../ui/scene.dart';
import '../ui/toast.dart';

class Phrase extends StatefulWidget {
  final Expr x;
  const Phrase(this.x, {super.key});
  @override
  State<Phrase> createState() => _PhraseState();
}

class _PhraseState extends State<Phrase> {
  @override
  void initState() {
    super.initState();
    Voice.play(widget.x.a, widget.x.kana);
  }

  @override
  void dispose() {
    Voice.stop();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final x = widget.x;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: gaps(16, [
        Board(
          'K',
          x.jp,
          top: Padding(padding: const EdgeInsets.only(bottom: 4), child: J(x.j, mode: Furi.all, align: TextAlign.center, style: jp(fit(context, x.jp.length, 38, 27)))),
          ro: store.romaji ? x.ro : null,
          fr: x.fr,
          children: [Center(child: Politeness(x.pol)), const SizedBox(height: 16), Voices(x.a, x.kana)],
        ),
        Use(x),
        Recorder(x.j, x.a),
      ]),
    );
  }
}

/// Compares the learner's voice with the model: loudness side by side, then what a phone understands.
class Recorder extends StatefulWidget {
  final String j, a;
  const Recorder(this.j, this.a, {super.key});
  @override
  State<Recorder> createState() => _RecorderState();
}

class _RecorderState extends State<Recorder> {
  String _st = '';
  Loudness? _mine, _model;
  ({String text, int pct})? _heard;
  Timer? _limit;
  @override
  void dispose() {
    _limit?.cancel();
    if (_st == 'rec') Native.stopRecord().ignore();
    super.dispose();
  }

  Future<void> _record() async {
    Voice.stop();
    setState(() => _mine = _model = _heard = null);
    try {
      await Native.askMic();
      await Native.record();
      if (!mounted) return Native.stopRecord().ignore();
      setState(() => _st = 'rec');
      _limit = Timer(const Duration(seconds: 10), _stop);
    } on NativeError catch (e) {
      toast(e.message);
    }
  }

  Future<void> _stop() async {
    _limit?.cancel();
    if (_st != 'rec') return;
    setState(() => _st = '');
    try {
      final mine = await Native.stopRecord(), model = Voice.has(widget.a) ? await Native.loudness(widget.a) : null;
      if (mounted) setState(() {
      _mine = mine;
      _model = model;
    });
    } on NativeError catch (e) {
      toast(e.message);
    }
  }

  Future<void> _check() async {
    Voice.stop();
    setState(() {
      _heard = null;
      _st = 'reco';
    });
    try {
      final r = closest(await Native.listen(), widget.j);
      if (mounted) setState(() => _heard = r);
    } on NativeError catch (e) {
      toast(e.message);
    }
    if (mounted) setState(() => _st = '');
  }

  Widget _wave(BuildContext context, Loudness w, String label) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [Muted(label, size: 15), Muted('${w.sec.toStringAsFixed(1).replaceAll('.', ',')} s', size: 15)]),
      SizedBox(height: 44, child: CustomPaint(painter: _Wave(w.e, context.lineColor))),
    ],
  );
  @override
  Widget build(BuildContext context) {
    final mine = _mine, model = _model, heard = _heard;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: gaps(12, [
        Two(
          Cta(_st == 'rec' ? 'Arrêter' : 'Enregistrer ma voix', icon: _st == 'rec' ? Icons.stop_rounded : Icons.mic_rounded, live: _st == 'rec', onTap: _st == 'reco' ? null : (_st == 'rec' ? _stop : _record)),
          Ghost(_st == 'reco' ? 'J’écoute…' : 'Vérifier ma phrase', onTap: _st.isEmpty ? _check : null),
        ),
        if (mine != null)
          Panel(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: gaps(10, [
                if (model != null) _wave(context, model, 'Modèle'),
                _wave(context, mine, 'Vous'),
                Two(
                  Ghost('Me réécouter', onTap: () {
                    Voice.stop();
                    Native.playMine().ignore();
                  }),
                  Ghost('Modèle puis moi', onTap: () async {
                    if (await Voice.play(widget.a, widget.j)) await Native.playMine();
                  }),
                ),
                if (model != null)
                  Muted(
                    mine.sec > model.sec * 1.35
                        ? 'Vous êtes plus lent que le modèle. Enchaînez les syllabes sans pause.'
                        : mine.sec < model.sec * .7
                        ? 'Vous êtes plus rapide que le modèle. Tenez bien les voyelles longues.'
                        : 'Votre rythme est proche du modèle.',
                  ),
              ]),
            ),
          ),
        if (heard != null)
          Panel(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(verdictOf(heard.pct), style: ui(17, b: true)),
                Text(heard.text, style: jp(21)),
                Muted('${heard.pct} % de caractères identiques à la phrase attendue', size: 15),
              ],
            ),
          ),
      ]),
    );
  }
}

String verdictOf(int pct) => pct >= 90
    ? 'Compris sans hésitation'
    : pct >= 60
    ? 'Presque : comparez les passages différents'
    : 'Pas encore reconnu';

class _Wave extends CustomPainter {
  final List<double> e;
  final Color c;
  _Wave(this.e, this.c);
  @override
  void paint(Canvas canvas, Size s) {
    final w = s.width / max(1, e.length);
    for (final (i, v) in e.indexed) {
      final h = max(.045, v) * s.height * .94;
      canvas.drawRRect(RRect.fromRectAndRadius(Rect.fromLTWH(i * w, (s.height - h) / 2, w * .65, h), const Radius.circular(2)), Paint()..color = c);
    }
  }

  @override
  bool shouldRepaint(_Wave old) => old.e != e || old.c != c;
}

String _bare(String s) => plain(s).replaceAll(RegExp(r'[\s。、！？!?.,・「」]'), '');

/// Among what the phone heard, the text nearest to the sentence, written in kanji or in kana.
({String text, int pct}) closest(List<String> heard, String target) {
  final full = _bare(target), kana = _bare(readings(target));
  double like(String a, String b) {
    final d = List.generate(b.length + 1, (i) => i);
    for (var i = 1; i <= a.length; i++) {
      var p = d[0];
      d[0] = i;
      for (var j = 1; j <= b.length; j++) {
        final t = d[j];
        d[j] = min(min(d[j] + 1, d[j - 1] + 1), p + (a[i - 1] == b[j - 1] ? 0 : 1));
        p = t;
      }
    }
    return 1 - d[b.length] / max(1, max(a.length, b.length));
  }

  final all = [for (final t in heard) (text: t, pct: (100 * max(like(_bare(t), full), like(_bare(t), kana))).round())]..sort((a, b) => b.pct - a.pct);
  return all.firstOrNull ?? (text: '', pct: 0);
}

/// Eight expressions of a theme, to find among others of the same theme.
class Quiz extends StatefulWidget {
  final Deck<Expr> d;
  final VoidCallback close;
  const Quiz(this.d, {super.key, required this.close});
  @override
  State<Quiz> createState() => _QuizState();
}

class _QuizState extends State<Quiz> {
  late final _qs = [
    for (final x in ([...widget.d.items]..shuffle()).take(8))
      (x: x, o: [x, ...(widget.d.items.where((y) => y != x).toList()..shuffle()).take(3)]..shuffle()),
  ];
  int _i = 0, _ok = 0;
  int? _pick;
  @override
  void dispose() {
    Voice.stop();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (_i >= _qs.length) {
      final all = _ok == _qs.length;
      return Stage(
        children: [Bubble(mood: all ? Mood.happy : Mood.calm, title: '$_ok sur ${_qs.length}', text: all ? 'Tout est su.' : 'Réécoutez les phrases manquées, puis recommencez.')],
        foot: Cta('Revenir aux phrases', onTap: widget.close),
      );
    }
    final (:x, :o) = _qs[_i];
    return Stage(
      stageKey: ValueKey(_i),
      bar: Row(
        children: [
          RoundButton(icon: Icons.close_rounded, label: 'Quitter', onTap: widget.close),
          Expanded(child: Text('${_i + 1} / ${_qs.length}', style: hd(21))),
        ],
      ),
      children: [
        AskTitle('Comment dit-on « ${x.fr.replaceFirst(RegExp(r'[.]$'), '')} » ?'),
        Choices(
          options: [for (final y in o) y.j],
          answer: x.j,
          picked: _pick,
          onPick: (j, good) {
            setState(() {
              _pick = j;
              if (good) _ok++;
            });
            Voice.play(x.a, x.kana);
          },
          builder: (t, _) => J(t, mode: Furi.all, style: jp(21)),
        ),
      ],
      panel: _pick == null
          ? null
          : Verdict(
              ok: o[_pick!] == x,
              onNext: () => setState(() {
                _pick = null;
                _i++;
              }),
            ),
    );
  }
}
