import 'dart:async';
import 'dart:math';

import 'package:flutter/material.dart';

import '../core/content.dart';
import '../core/look.dart';
import '../core/native.dart';
import '../core/nav.dart';
import '../core/store.dart';
import '../ui/cast.dart';
import '../ui/japanese.dart';
import '../ui/parts.dart';
import '../ui/scene.dart';
import '../ui/toast.dart';
import 'lesson.dart';
import 'profile.dart';
import 'speak.dart';

bool _seen(SceneInfo s) => store.done.contains('I-${s.id}');
Color _tint(SceneInfo s) => tintOf(D.scenes.indexOf(s));
String _line(SceneInfo s) => 'N${s.l}';

/// The next scene to live: at the reader's level first, then easier ones, then harder ones.
SceneInfo? _next() {
  final lv = store.level == 'K' ? 5 : max(3, int.parse(store.level[1]));
  final left = D.scenes.where((s) => !_seen(s)).toList()..sort((a, b) => _far(a.l, lv).compareTo(_far(b.l, lv)));
  return left.firstOrNull;
}

int _far(int l, int lv) => l >= lv ? l - lv : 10 + lv - l;

// ---------- ways in
class _SceneCard extends StatelessWidget {
  final SceneInfo s;
  final String label;
  const _SceneCard(this.s, this.label);
  @override
  Widget build(BuildContext context) => Tint(
    _tint(s),
    child: Tactile(
      onTap: () => go('/immersion/${s.id}'),
      clip: true,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Theatre(s, height: 150, names: false),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 10, 12, 14),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [Muted(label, size: 15), J(s.jp, mode: Furi.all, style: jp(22)), Text(s.fr, style: ui(16))],
                  ),
                ),
                LineBadge(_line(s)),
                const Icon(Icons.chevron_right_rounded),
              ],
            ),
          ),
        ],
      ),
    ),
  );
}

/// The day's scene, on the home page.
class NextScene extends StatelessWidget {
  const NextScene({super.key});
  @override
  Widget build(BuildContext context) {
    final s = _next();
    return s == null
        ? Rows([Entry('浸', 'Immersion', 'Toutes les scènes sont vues. Place au bain d’écoute.', done: true, onTap: () => go('/immersion'))])
        : _SceneCard(s, 'Immersion, tout en japonais');
  }
}

/// The way into the scenes, from the expressions.
class SceneLink extends StatelessWidget {
  const SceneLink({super.key});
  @override
  Widget build(BuildContext context) {
    final n = D.scenes.where(_seen).length;
    return Rows([Entry('浸', 'Séances d’immersion', n > 0 ? '$n sur ${D.scenes.length} scènes vécues' : 'Vivre ${D.scenes.length} scènes, tout en japonais', onTap: () => go('/immersion'))]);
  }
}

const _bathLevels = ['N5', 'N4', 'N3'];

class Immersions extends StatefulWidget {
  const Immersions({super.key});
  @override
  State<Immersions> createState() => _ImmersionsState();
}

class _ImmersionsState extends State<Immersions> {
  String _l = store.level == 'K' ? 'N5' : 'N${max(3, int.parse(store.level[1]))}';
  int _min = 10;
  @override
  Widget build(BuildContext context) {
    final s = _next(), p = context.pal;
    return Screen(
      top: Top('浸る', 'Immersion', sub: store.heard > 0 ? '${spell(store.heard)} en japonais' : 'Une scène, une langue'),
      children: [
        const Bar('Séances'),
        if (s != null) _SceneCard(s, _seen(D.scenes.first) ? 'La suite' : 'Pour commencer'),
        const Bubble(text: 'Écoutez, répondez, lisez, répétez, puis jouez votre rôle. Le français reste caché : gardez le doigt sur l’œil pour un coup d’œil.'),
        const H2('Bain d’écoute', sub: 'Des scènes à la suite, sans rien toucher. L’écran reste allumé.'),
        Panel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: gaps(12, [
              Segments([for (final l in _bathLevels) (l, l)], _l, (v) => setState(() => _l = v)),
              Segments(const [(10, '10 min'), (20, '20 min'), (30, '30 min')], _min, (v) => setState(() => _min = v)),
              Cta('Plonger $_min minutes', icon: Icons.headphones_rounded, onTap: () => go('/immersion/bain/$_l-$_min')),
            ]),
          ),
        ),
        for (final l in _bathLevels) ...[
          H2('Scènes $l'),
          Tiles(
            children: [
              for (final x in D.scenes)
                if (_line(x) == l)
                  Tint(
                    _tint(x),
                    child: Tactile(
                      onTap: () => go('/immersion/${x.id}'),
                      color: _seen(x) ? p.goodbg : null,
                      border: _seen(x) ? p.good : null,
                      padding: const EdgeInsets.all(12),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [Builder(builder: (context) => Seal(x.c)), if (_seen(x)) Icon(Icons.check_circle_rounded, color: p.good, semanticLabel: 'fait')],
                          ),
                          const Spacer(),
                          const SizedBox(height: 8),
                          J(x.jp, mode: Furi.all, style: jp(17)),
                          Text(x.fr, style: ui(15, c: p.muted, h: 1.2)),
                        ],
                      ),
                    ),
                  ),
            ],
          ),
        ],
      ],
    );
  }
}

// ---------- shared by a session and a bath
/// Time really spent: it stops while the app is behind another one.
mixin _Timed<T extends StatefulWidget> on State<T> implements WidgetsBindingObserver {
  final watch = Stopwatch()..start();
  void onLeave();
  void _begin() {
    WidgetsBinding.instance.addObserver(this);
    Native.awake(true).ignore();
  }

  void _finish() {
    watch.stop();
    WidgetsBinding.instance.removeObserver(this);
    Native.awake(false).ignore();
    Voice.stop();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      watch.start();
    } else if (state == AppLifecycleState.paused) {
      watch.stop();
      onLeave();
    }
  }
}

/// Shows the French only while it is held, and says when it was looked at.
class _Peek extends StatefulWidget {
  final String fr;
  final VoidCallback onPeek;
  const _Peek(this.fr, this.onPeek, {super.key});
  @override
  State<_Peek> createState() => _PeekState();
}

class _PeekState extends State<_Peek> {
  bool _on = false;
  Timer? _off;
  @override
  void dispose() {
    _off?.cancel();
    super.dispose();
  }

  void _show() {
    _off?.cancel();
    if (!_on) widget.onPeek();
    setState(() => _on = true);
  }

  /// A short tap still leaves the time to read.
  void _hide() => _off = Timer(const Duration(milliseconds: 1400), () => mounted ? setState(() => _on = false) : null);
  @override
  Widget build(BuildContext context) {
    final p = context.pal;
    return Semantics(
      button: true,
      label: 'Coup d’œil en français',
      excludeSemantics: !_on,
      onTap: () {
        _show();
        _hide();
      },
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTapDown: (_) => _show(),
        onTapUp: (_) => _hide(),
        onTapCancel: _hide,
        child: Container(
          constraints: const BoxConstraints(minHeight: 50),
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
          decoration: BoxDecoration(color: _on ? p.goldbg : null, border: Border.all(color: _on ? p.gold : p.rule, width: 2), borderRadius: BorderRadius.circular(25)),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(_on ? Icons.visibility_outlined : Icons.visibility_off_outlined, size: 20, color: _on ? p.ink : p.muted),
              const SizedBox(width: 8),
              Flexible(
                child: _on ? Text(widget.fr, textAlign: TextAlign.center, style: ui(16, b: true, h: 1.25)) : J('ちょっと見[み]る', mode: Furi.all, style: jp(16, c: p.muted)),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// One line of the dialogue, on the side of the person who says it.
class _Said extends StatefulWidget {
  final SceneInfo s;
  final Line x;
  final bool on, hidden;
  final double size;
  final VoidCallback? onTap;
  const _Said(this.s, this.x, {this.on = false, this.hidden = false, this.size = 20, this.onTap});
  @override
  State<_Said> createState() => _SaidState();
}

class _SaidState extends State<_Said> {
  @override
  void didUpdateWidget(_Said old) {
    super.didUpdateWidget(old);
    // The page follows the voice down the dialogue.
    if (widget.on && !old.on && widget.onTap != null) Scrollable.ensureVisible(context, alignment: .5, duration: context.quick(220), curve: Curves.easeOut);
  }

  @override
  Widget build(BuildContext context) {
    final _Said(:s, :x, :on, :hidden, :size, :onTap) = widget;
    final p = context.pal, me = x.who == s.me;
    return Padding(
      padding: EdgeInsets.only(left: me ? 34 : 0, right: me ? 0 : 34),
      child: Tactile(
        onTap: onTap,
        depth: onTap == null ? 0 : 3,
        radius: 18,
        color: on ? p.goldbg : me ? p.soft : p.surface,
        border: on ? p.gold : p.rule,
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            J(s.who[x.who]!, mode: Furi.none, style: jp(13, c: me ? p.cta : p.muted)),
            hidden ? Text('・・・', style: jp(size, c: p.muted)) : J(x.j, style: jp(size, b: false)),
          ],
        ),
      ),
    );
  }
}

// ---------- the session
const _phases = [
  ('聴', '聞[き]く', '目[め]を閉[と]じて、聞[き]いてください。'),
  ('答', '答[こた]える', '質問[しつもん]に答[こた]えてください。'),
  ('読', '読[よ]む', '読[よ]みながら、もう一度[いちど]聞[き]いてください。'),
  ('真', 'まねする', '声[こえ]のあとに、同[おな]じように言[い]ってください。'),
  ('話', '話[はな]す', '今度[こんど]は、あなたの番[ばん]です。'),
];

class Immersion extends StatefulWidget {
  final String id;
  const Immersion(this.id, {super.key});
  @override
  State<Immersion> createState() => _ImmersionState();
}

class _ImmersionState extends State<Immersion> with WidgetsBindingObserver, _Timed {
  late final SceneInfo? s = D.scenes.where((x) => x.id == widget.id).firstOrNull;

  /// -1 before the start, then a phase of `_phases`, then 5 for the end.
  int _phase = -1;

  /// Line being said, -1 for the sentence that sets the place.
  int _at = -1;
  String? _speaker;
  bool _playing = false, _turn = false, _hide = false, _asked = false;
  int _run = 0, _glances = 0, _q = 0, _right = 0;
  int? _pick;
  double _wait = 0;
  ({String text, int pct})? _heard;
  bool _mic = false;

  /// How long each line lasts, once heard.
  final _length = <int, Duration>{};
  late final List<List<String>> _options = [for (final q in s!.q) [...q.o]..shuffle()];

  @override
  void initState() {
    super.initState();
    _begin();
  }

  @override
  void dispose() {
    _run++;
    _finish();
    super.dispose();
  }

  @override
  void onLeave() => _pause();

  void _peek() => _glances++;
  void _pause() {
    _run++;
    Voice.stop();
    if (mounted) setState(() {
      _playing = false;
      _speaker = null;
      _wait = 0;
    });
  }

  /// Says a line. False when something else took over meanwhile.
  Future<bool> _say(int i, int run) async {
    if (run != _run || !mounted) return false;
    final x = i < 0 ? null : s!.t[i], t = Stopwatch()..start();
    setState(() {
      _at = i;
      _speaker = x?.who ?? '_';
    });
    final whole = await Voice.play(x?.a ?? s!.at.a, x?.j ?? s!.at.j);
    if (run != _run || !mounted) return false;
    if (!whole) {
      _pause();
      return false;
    }
    _length[i] = t.elapsed;
    setState(() => _speaker = null);
    return true;
  }

  Future<bool> _rest(int ms, int run) async {
    await Future<void>.delayed(Duration(milliseconds: ms));
    return run == _run && mounted;
  }

  Future<void> _playAll(int from) async {
    final run = ++_run;
    setState(() => _playing = true);
    for (var i = from; i < s!.t.length; i++) {
      if (!await _say(i, run) || !await _rest(i < 0 ? 900 : 450, run)) return;
    }
    if (_phase == 0) return _go(1);
    setState(() {
      _playing = false;
      _at = s!.t.length;
    });
  }

  /// The voice, then silence to say it back, a little longer than the line itself.
  Future<void> _shadow(int from) async {
    final run = ++_run;
    setState(() => _playing = true);
    for (var i = from; i < s!.t.length; i++) {
      if (!await _rest(250, run) || !await _say(i, run)) return;
      final ms = max(1600, _length[i]!.inMilliseconds * 1.35 + 500).round();
      for (var k = 1; k <= 20; k++) {
        setState(() => _wait = k / 20);
        if (!await _rest(ms ~/ 20, run)) return;
      }
      setState(() => _wait = 0);
    }
    _go(4);
  }

  /// The other person speaks, then waits for the learner.
  Future<void> _act(int from) async {
    final run = ++_run;
    setState(() {
      _playing = true;
      _turn = false;
    });
    for (var i = from; i < s!.t.length; i++) {
      if (s!.t[i].who == s!.me) return setState(() {
      _at = i;
      _turn = true;
      _playing = false;
      _speaker = null;
      _heard = null;
    });
      if (!await _rest(300, run) || !await _say(i, run)) return;
    }
    _go(5);
  }

  /// After the learner's line: how it is said, then what follows.
  Future<void> _spoken() async {
    final i = _at, run = ++_run;
    setState(() {
      _turn = false;
      _playing = true;
    });
    if (!await _say(i, run) || !await _rest(350, run)) return;
    await _act(i + 1);
  }

  Future<void> _check() async {
    Voice.stop();
    setState(() {
      _mic = true;
      _heard = null;
    });
    try {
      final r = closest(await Native.listen(), s!.t[_at].j);
      if (mounted) setState(() => _heard = r);
    } on NativeError catch (e) {
      toast(e.message);
    }
    if (mounted) setState(() => _mic = false);
  }

  void _go(int phase) {
    _run++;
    Voice.stop();
    if (!mounted) return;
    setState(() {
      _phase = phase;
      _at = -1;
      _speaker = null;
      _playing = false;
      _turn = false;
      _wait = 0;
    });
    switch (phase) {
      case 0:
        _playAll(-1);
      case 1:
        _ask();
      case 3:
        _shadow(0);
      case 4:
        _act(0);
      case 5:
        watch.stop();
        store.finish('I-${s!.id}', seconds: watch.elapsed.inSeconds);
    }
  }

  void _ask() {
    final q = s!.q[_q];
    Voice.play(q.a, q.j);
    setState(() => _asked = true);
  }

  @override
  Widget build(BuildContext context) {
    final s = this.s;
    if (s == null) return const Immersions();
    return LineTint(_line(s), child: Tint(_tint(s), child: _phase < 0 ? _intro(s) : _phase > 4 ? _End(s, watch.elapsed.inSeconds, _glances, _right) : _live(s)));
  }

  Widget _intro(SceneInfo s) => Screen(
    children: [
      Bar(s.fr, children: [LineBadge(_line(s))]),
      Theatre(s),
      Center(child: J(s.jp, mode: Furi.all, style: jp(30))),
      Wrap(
        alignment: WrapAlignment.center,
        crossAxisAlignment: WrapCrossAlignment.center,
        spacing: 8,
        children: [const Text('Votre rôle :'), J(s.who[s.me]!, mode: Furi.all, style: jp(18))],
      ),
      Rows([
        for (final (i, (seal, name, _)) in _phases.indexed)
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
            child: Row(
              children: [
                Seal(seal, small: true),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      J(name, mode: Furi.all, style: jp(17)),
                      Muted(const ['La scène entière, sans texte', 'Trois questions en japonais', 'Le dialogue, ligne par ligne', 'La voix, puis vous', 'Le dialogue avec vous dedans'][i], size: 15),
                    ],
                  ),
                ),
              ],
            ),
          ),
      ]),
      const Muted('Comptez cinq à huit minutes, au calme. À partir d’ici, tout est en japonais.'),
      Cta('Commencer', onTap: () => _go(0)),
    ],
  );

  Widget _live(SceneInfo s) {
    final (seal, name, how) = _phases[_phase];
    final part = switch (_phase) {
      1 => _q / s.q.length,
      _ => max(0, _at) / s.t.length,
    };
    final now = _at < 0 || _at >= s.t.length ? null : s.t[_at];
    return Stage(
      stageKey: ValueKey('$_phase${_phase == 1 ? _q : ''}'),
      bar: RunBar((_phase + part) / 5, quit: 'Quitter la séance'),
      head: Row(
        children: [
          Seal(seal, small: true),
          const SizedBox(width: 10),
          J(name, mode: Furi.all, style: jp(20)),
        ],
      ),
      children: [
        J(how, mode: Furi.all, style: jp(18, b: false)),
        ...switch (_phase) {
          0 => _listen(s, now),
          1 => _question(s),
          2 => _read(s),
          3 => _mimic(s, now),
          _ => _role(s, now),
        },
      ],
      panel: _phase == 1 && _pick != null
          ? Verdict(
              ok: _options[_q][_pick!] == s.q[_q].o.first,
              title: _options[_q][_pick!] == s.q[_q].o.first ? 'せいかい！' : 'ざんねん！',
              next: 'つぎへ',
              onNext: () {
                setState(() {
      _pick = null;
      _q = _q + 1;
    });
                _q < s.q.length ? _ask() : _go(2);
              },
            )
          : null,
      foot: _phase == 1
          ? null
          : Column(
              mainAxisSize: MainAxisSize.min,
              children: gaps(10, [_Peek(now?.f ?? s.at.f, _peek, key: ValueKey(_at)), _buttons(s)]),
            ),
    );
  }

  Widget _buttons(SceneInfo s) => switch (_phase) {
    0 => Two(_toggle(() => _playAll(_at)), Cta('つぎへ', onTap: () => _go(1))),
    2 => Two(_toggle(() => _playAll(_at >= s.t.length ? -1 : _at), idle: 'ぜんぶ聞く'), Cta('つぎへ', onTap: () => _go(3))),
    3 => Two(_toggle(() => _shadow(max(0, _at))), Cta('つぎへ', onTap: () => _go(4))),
    _ when _turn => Two(Ghost(_mic ? '聞いています…' : 'マイクで確認', onTap: _mic ? null : _check), Cta('言いました', icon: Icons.check_rounded, onTap: _spoken)),
    _ => Two(_toggle(() => _act(max(0, _at))), Ghost('終わる', onTap: () => _go(5))),
  };

  Widget _toggle(VoidCallback play, {String idle = 'つづける'}) => _playing ? Ghost('とめる', onTap: _pause) : Ghost(idle, onTap: play);

  List<Widget> _listen(SceneInfo s, Line? now) => [
    Theatre(s, speaker: _speaker, height: 280),
    _Dots(s.t.length, _at),
  ];

  List<Widget> _question(SceneInfo s) {
    if (_q >= s.q.length || !_asked) return const [];
    final q = s.q[_q];
    return [
      Panel(
        child: Row(children: [Say(q.a, q.j), const SizedBox(width: 12), Expanded(child: J(q.j, style: jp(21)))]),
      ),
      Choices(
        options: _options[_q],
        answer: q.o.first,
        picked: _pick,
        onPick: (j, ok) => setState(() {
          _pick = j;
          if (ok) _right++;
        }),
        builder: (t, _) => J(t, style: jp(21)),
      ),
    ];
  }

  List<Widget> _read(SceneInfo s) => [
    Column(
      children: gaps(10, [
        for (final (i, x) in s.t.indexed)
          _Said(
            s,
            x,
            on: i == _at && _speaker != null,
            onTap: () {
              _run++;
              setState(() => _playing = false);
              _say(i, _run);
            },
          ),
      ]),
    ),
  ];

  List<Widget> _mimic(SceneInfo s, Line? now) {
    final p = context.pal;
    return [
      Theatre(s, speaker: _speaker, height: 180),
      if (now != null) _Said(s, now, on: _speaker != null, size: 26),
      SizedBox(
        height: 64,
        child: _wait == 0
            ? Icon(Icons.volume_up_rounded, size: 38, color: p.muted)
            : Column(
                children: [
                  Icon(Icons.record_voice_over_rounded, size: 34, color: p.cta),
                  const SizedBox(height: 10),
                  ClipRRect(borderRadius: BorderRadius.circular(5), child: LinearProgressIndicator(value: 1 - _wait, minHeight: 9, color: p.cta, backgroundColor: p.soft)),
                ],
              ),
      ),
    ];
  }

  List<Widget> _role(SceneInfo s, Line? now) {
    final heard = _heard;
    return [
      Theatre(s, speaker: _turn ? s.me : _speaker, height: 180),
      if (now != null) _Said(s, now, on: true, size: 24, hidden: _turn && _hide),
      if (_turn) Center(child: TextLink(_hide ? '文を見る' : '文をかくす', icon: _hide ? Icons.visibility_outlined : Icons.visibility_off_outlined, onTap: () => setState(() => _hide = !_hide))),
      if (heard != null)
        Panel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [Text(heard.text, style: jp(20)), Text(heard.pct >= 90 ? 'とてもよく分かりました。' : heard.pct >= 60 ? 'だいたい分かりました。' : 'もう一度言ってみてください。', style: jp(17, b: false))],
          ),
        ),
    ];
  }
}

class _Dots extends StatelessWidget {
  final int n, at;
  const _Dots(this.n, this.at);
  @override
  Widget build(BuildContext context) => ExcludeSemantics(
    child: Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: gaps(6, [
        for (var i = 0; i < n; i++)
          AnimatedContainer(
            duration: context.quick(160),
            width: i == at ? 20 : 9,
            height: 9,
            margin: const EdgeInsets.symmetric(horizontal: 3),
            decoration: BoxDecoration(color: i <= at ? context.pal.cta : context.pal.rule, borderRadius: BorderRadius.circular(5)),
          ),
      ]),
    ),
  );
}

/// Back in French: how long, how many glances, what to keep.
class _End extends StatelessWidget {
  final SceneInfo s;
  final int seconds, glances, right;
  const _End(this.s, this.seconds, this.glances, this.right);
  @override
  Widget build(BuildContext context) {
    final keep = [for (final k in s.k) ?D.byKey[k]], fresh = keep.where((x) => !store.knows(x)).toList(), nx = _next();
    return Stage(
      children: [
        const SizedBox(height: 8),
        const Stamp('おわり', 'Immersion'),
        Bubble(
          mood: Mood.happy,
          title: '${spell(seconds)} en japonais',
          text:
              '$right ${right > 1 ? 'bonnes réponses' : 'bonne réponse'} sur ${s.q.length}. ${glances == 0 ? 'Et sans un seul coup d’œil au français !' : '${pl(glances, 'coup')} d’œil au français : essayez avec moins la prochaine fois.'}',
        ),
        if (keep.isNotEmpty) ...[H2('À garder de cette scène', sub: fresh.isEmpty ? 'Tout est déjà dans vos révisions.' : null), Rows([for (final x in keep) itemRow(x, link: true)])],
        if (fresh.isNotEmpty)
          Ghost(
            'Ajouter à mes révisions (${fresh.length})',
            onTap: () {
              for (final x in fresh) {
                store.review(x.key, 3);
              }
              toast('Ajouté à vos révisions.');
            },
          ),
      ],
      foot: Column(
        mainAxisSize: MainAxisSize.min,
        children: gaps(6, [
          if (nx != null) Cta('Scène suivante : ${lower(nx.fr)}', onTap: () => replace('/immersion/${nx.id}')) else Cta('Le bain d’écoute', onTap: () => replace('/immersion')),
          const Ghost('Terminer', onTap: back),
        ]),
      ),
    );
  }
}

// ---------- listening bath
/// Scenes one after the other until time runs out, for listening while doing something else.
class Bath extends StatefulWidget {
  /// Level and minutes: N5-10.
  final String of;
  const Bath(this.of, {super.key});
  @override
  State<Bath> createState() => _BathState();
}

class _BathState extends State<Bath> with WidgetsBindingObserver, _Timed {
  late final String _l = widget.of.split('-').first;
  late final int _total = 60 * (int.tryParse(widget.of.split('-').last) ?? 10);
  final _queue = <SceneInfo>[];
  int _i = 0, _at = -1, _run = 0;
  String? _speaker;
  bool _playing = true, _text = false, _over = false, _logged = false;
  Timer? _tick;
  @override
  void initState() {
    super.initState();
    _begin();
    _more();
    _tick = Timer.periodic(const Duration(seconds: 1), (_) => setState(() {}));
    _play();
  }

  @override
  void dispose() {
    _run++;
    _tick?.cancel();
    _finish();
    // Left early: what was heard still counts. Not during dispose, when no screen may be redrawn.
    if (!_logged && watch.elapsed.inSeconds >= 60) {
      final n = watch.elapsed.inSeconds;
      scheduleMicrotask(() => store.finish('I-bain', seconds: n));
    }
    super.dispose();
  }

  @override
  void onLeave() => _pause();

  void _more() => _queue.addAll(D.scenes.where((s) => _line(s) == _l).toList()..shuffle());
  void _pause() {
    _run++;
    watch.stop();
    Voice.stop();
    if (mounted) setState(() {
      _playing = false;
      _speaker = null;
    });
  }

  void _resume() {
    watch.start();
    _play();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.paused) onLeave();
  }

  Future<void> _play() async {
    final run = ++_run;
    setState(() => _playing = true);
    Future<bool> rest(int ms) async {
      await Future<void>.delayed(Duration(milliseconds: ms));
      return run == _run && mounted;
    }

    while (watch.elapsed.inSeconds < _total) {
      if (_i >= _queue.length) _more();
      final s = _queue[_i];
      for (; _at < s.t.length; _at++) {
        final x = _at < 0 ? null : s.t[_at];
        setState(() => _speaker = x?.who ?? '_');
        final whole = await Voice.play(x?.a ?? s.at.a, x?.j ?? s.at.j);
        if (run != _run || !mounted) return;
        if (!whole) return _pause();
        setState(() => _speaker = null);
        if (!await rest(_at < 0 ? 900 : 500)) return;
      }
      if (!await rest(1600)) return;
      setState(() {
      _i = _i + 1;
      _at = -1;
    });
    }
    watch.stop();
    _logged = true;
    store.finish('I-bain', seconds: watch.elapsed.inSeconds);
    setState(() => _over = true);
  }

  void _skip() {
    _run++;
    Voice.stop();
    setState(() {
      _i = _i + 1;
      _at = -1;
    });
    _resume();
  }

  @override
  Widget build(BuildContext context) {
    if (_over) {
      return Stage(
        children: [const SizedBox(height: 8), const Stamp('おわり', 'Bain d’écoute'), Bubble(mood: Mood.happy, title: '${spell(watch.elapsed.inSeconds)} en japonais', text: 'Les scènes déjà entendues deviennent plus claires à chaque passage.')],
        foot: const Cta('Terminer', onTap: back),
      );
    }
    if (_i >= _queue.length) _more();
    final s = _queue[_i], left = max(0, _total - watch.elapsed.inSeconds), x = _at < 0 || _at >= s.t.length ? null : s.t[_at];
    return LineTint(
      _l,
      child: Tint(
        _tint(s),
        child: Stage(
          stageKey: ValueKey(_i),
          bar: RunBar(1 - left / _total, quit: 'Quitter le bain', children: [Text('${left ~/ 60}:${'${left % 60}'.padLeft(2, '0')}', style: hd(20))]),
          children: [
            Theatre(s, speaker: _speaker, height: 300),
            Center(child: J(s.jp, mode: Furi.all, style: jp(24))),
            _Dots(s.t.length, _at),
            if (_text && x != null) _Said(s, x, on: true, size: 22),
          ],
          foot: Column(
            mainAxisSize: MainAxisSize.min,
            children: gaps(8, [
              Center(child: TextLink(_text ? '文をかくす' : '文を見る', icon: _text ? Icons.visibility_off_outlined : Icons.visibility_outlined, onTap: () => setState(() => _text = !_text))),
              Two(Ghost('つぎの話', onTap: _skip), Cta(_playing ? 'とめる' : 'つづける', icon: _playing ? Icons.pause_rounded : Icons.play_arrow_rounded, onTap: _playing ? _pause : _resume)),
            ]),
          ),
        ),
      ),
    );
  }
}
