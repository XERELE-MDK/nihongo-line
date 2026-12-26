import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';

import '../core/content.dart';
import '../core/engine.dart';
import '../core/look.dart';
import '../core/native.dart';
import '../core/nav.dart';
import '../core/store.dart';
import '../ui/japanese.dart';
import '../ui/parts.dart';
import '../ui/scene.dart';
import '../ui/toast.dart';
import 'home.dart';

typedef Json = Map<String, dynamic>;

const _type = {
  'yomi': ('漢字読み', 'Lecture des kanji'),
  'kaki': ('表記', 'Écriture en kanji'),
  'context': ('文脈規定', 'Mot selon le contexte'),
  'synonym': ('言い換え類義', 'Phrase équivalente'),
  'usage': ('用法', 'Emploi du mot'),
  'gram': ('文法形式', 'Forme grammaticale'),
  'star': ('文の組み立て', 'Remettre dans l’ordre'),
  'cloze': ('文章の文法', 'Grammaire d’un texte'),
  'read': ('読解', 'Compréhension écrite'),
  'task': ('課題理解', 'Comprendre la tâche'),
  'point': ('ポイント理解', 'Saisir le point clé'),
  'say': ('発話表現', 'Choisir quoi dire'),
  'quick': ('即時応答', 'Répondre du tac au tac'),
  'voc': ('語彙', 'Vocabulaire'),
  'lis': ('聴解', 'Écoute'),
};
const _do = {
  'yomi': 'Comment se lit le mot souligné ?',
  'kaki': 'Comment s’écrit le mot souligné ?',
  'context': 'Quel mot complète la phrase ?',
  'synonym': 'Quelle phrase a presque le même sens ?',
  'usage': 'Dans quelle phrase ce mot est-il bien employé ?',
  'gram': 'Quelle forme complète la phrase ?',
  'star': 'Quel élément va à la place de l’étoile ?',
  'cloze': 'Que mettre dans la case ?',
  'task': 'Écoutez, puis répondez.',
  'point': 'Écoutez, puis répondez.',
  'say': 'Écoutez la situation et les trois propositions.',
  'quick': 'Écoutez la phrase et les trois réponses.',
};
typedef _Section = (String name, int min, List<List<Object>> mix);

/// Sections, minutes and pass marks. Marks follow the official scale: total and per-section minimum.
const _full = <String, ({List<_Section> sec, int pass})>{
  'N5': (
    sec: [
      ('Vocabulaire', 15, [['yomi', 7], ['kaki', 5], ['context', 6], ['synonym', 3]]),
      ('Grammaire et lecture', 30, [['gram', 9], ['star', 4], ['cloze', 1], ['read-short', 2], ['read-mid', 1], ['read-info', 1]]),
      ('Écoute', 20, [['task', 4], ['point', 4], ['say', 5], ['quick', 6]]),
    ],
    pass: 80,
  ),
  'N4': (
    sec: [
      ('Vocabulaire', 20, [['yomi', 7], ['kaki', 5], ['context', 8], ['synonym', 4], ['usage', 4]]),
      ('Grammaire et lecture', 40, [['gram', 13], ['star', 4], ['cloze', 1], ['read-short', 3], ['read-mid', 1], ['read-info', 1]]),
      ('Écoute', 25, [['task', 4], ['point', 4], ['say', 5], ['quick', 6]]),
    ],
    pass: 90,
  ),
};
const List<_Section> _quick = [('Test rapide', 10, [['yomi', 3], ['kaki', 2], ['context', 3], ['gram', 4], ['star', 1], ['read-short', 1], ['quick', 2]])];

/// The sitting in progress, kept in a file: closing the app stops the clock. Keys of `ans` are section.question; a
/// leading p marks a recording already played.
class Sitting {
  static late File file;
  static Json? _x;
  static bool _read = false;
  static Json? get now {
    if (!_read) {
      _read = true;
      try {
        if (file.existsSync()) _x = jsonDecode(file.readAsStringSync()) as Json;
      } catch (_) {
        _x = null;
      }
    }
    return _x;
  }

  static void set(Json? x) {
    _read = true;
    _x = x;
    save();
  }

  static void save() {
    if (_x != null) {
      file.writeAsStringSync(jsonEncode(_x));
    } else if (file.existsSync()) {
      file.deleteSync();
    }
  }
}

class ExamHome extends StatefulWidget {
  const ExamHome({super.key});
  @override
  State<ExamHome> createState() => _ExamHomeState();
}

class _ExamHomeState extends State<ExamHome> {
  void _start(String lv, String kind) {
    final List<_Section> sec = kind == 'full' ? _full[lv]!.sec : kind == 'quick' ? _quick : const [('Vocabulaire et kanji', 10, [])];
    Sitting.set({
      'lv': lv,
      'kind': kind,
      's': 0,
      'left': sec.first.$2 * 60,
      'sec': [
        for (final (name, min, mix) in sec) {'name': name, 'min': min, 'q': mix.isEmpty ? Engine.call('vocab', {'lv': lv}) : Engine.call('exam', {'lv': lv, 'mix': mix})},
      ],
      'ans': <String, dynamic>{},
    });
    go('/epreuve');
  }

  @override
  Widget build(BuildContext context) {
    final lv = store.cardLevel, full = _full[lv], cur = Sitting.now, p = context.pal;
    final hist = store.exams.where((e) => e['l'] == lv).toList().reversed.take(6).toList();
    Widget paper(String t, String x, List<Widget> more) => Panel(
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: gaps(12, [Text(t, style: hd(22)), Text(x, style: ui(17)), ...more])),
    );
    return LineTint(
      lv,
      child: Screen(
        tab: '/examen',
        top: Top('試験', 'Examen', sub: 'Niveau $lv', line: lv),
        children: [
          if (cur != null)
            Panel(
              color: p.goldbg,
              border: p.gold,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: gaps(10, [
                  Text.rich(TextSpan(style: ui(17), children: [TextSpan(text: 'Épreuve ${cur['lv']} en pause. ', style: ui(17, b: true)), const TextSpan(text: 'Le chrono s’est arrêté avec elle.')])),
                  Cta('Reprendre l’épreuve', onTap: () => go('/epreuve')),
                  Ghost('L’abandonner', onTap: () => setState(() => Sitting.set(null))),
                ]),
              ),
            ),
          if (full != null) ...[
            paper('Examen blanc', 'Les trois sections du JLPT dans l’ordre, chronométrées. L’écoute ne passe qu’une fois.', [
              for (final (name, min, mix) in full.sec)
                Row(
                  children: [
                    Expanded(child: Text(name, style: ui(17, b: true))),
                    Text('$min min', style: ui(16)),
                    const SizedBox(width: 14),
                    Muted('${mix.length} exercices'),
                  ],
                ),
              Cta('Commencer l’examen blanc', onTap: () => _start(lv, 'full')),
            ]),
            paper('Test rapide', 'Une quinzaine de questions mélangées, en dix minutes.', [Ghost('Commencer le test rapide', onTap: () => _start(lv, 'quick'))]),
          ] else
            paper('Test de vocabulaire', 'Vingt mots du $lv, lecture et sens, en dix minutes. L’examen blanc complet existe pour le N5 et le N4.', [Cta('Commencer le test', onTap: () => _start(lv, 'voc'))]),
          if (hist.isNotEmpty) ...[
            const H2('Vos résultats'),
            Rows([
              for (final e in hist)
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                  child: Row(
                    children: [
                      Expanded(child: Text(dayMonth(DateTime.fromMillisecondsSinceEpoch(e['t'])), style: ui(17))),
                      Text(e['m'] == 'full' ? '${e['p']} / 180' : '${e['ok']} / ${e['n']}', style: hd(18)),
                      const SizedBox(width: 14),
                      Text(e['m'] == 'full' ? (e['pass'] == 1 ? 'Reçu' : 'Pas encore') : 'Test rapide', style: ui(15, b: e['pass'] == 1, c: e['pass'] == 1 ? p.good : p.muted)),
                    ],
                  ),
                ),
            ]),
          ],
          const Muted('Questions originales écrites au format du JLPT. Ce ne sont pas des sujets officiels.'),
        ],
      ),
    );
  }
}

int _lv(Json x) => int.parse((x['lv'] as String)[1]);
bool _bare(Json q) => q['k'] == 'yomi' || q['k'] == 'kaki';

class Exam extends StatefulWidget {
  const Exam({super.key});
  @override
  State<Exam> createState() => _ExamState();
}

class _ExamState extends State<Exam> with WidgetsBindingObserver {
  final Json? x = Sitting.now;
  int _i = 0;
  Timer? _clock;
  Json? _res;
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    if (x != null) _clock = Timer.periodic(const Duration(seconds: 1), _tick);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _clock?.cancel();
    Voice.stop();
    if (_res == null && x != null) Sitting.save();
    super.dispose();
  }

  void _tick(Timer _) {
    if (_res != null || WidgetsBinding.instance.lifecycleState == AppLifecycleState.paused) return;
    setState(() => x!['left']--);
    if (x!['left'] <= 0) {
      toast('Temps écoulé pour cette section.');
      if (!ModalRoute.of(context)!.isCurrent) Navigator.of(context).pop();
      _endSection();
    } else if (x!['left'] % 10 == 0) {
      Sitting.save();
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.paused && _res == null && x != null) Sitting.save();
  }

  void _endSection() {
    Voice.stop();
    final x = this.x!, s = x['s'] as int, sec = x['sec'] as List;
    if (s + 1 < sec.length) {
      setState(() {
        x['s'] = s + 1;
        x['left'] = sec[s + 1]['min'] * 60;
        _i = 0;
      });
      return Sitting.save();
    }
    final r = score(x);
    Sitting.set(null);
    setState(() => _res = r);
    store.log({'k': 'x', 'l': x['lv'], 'm': x['kind'], 'ok': r['ok'], 'n': r['n'], if (r['total'] != null) 'p': r['total'], 'pass': r['pass'] == true ? 1 : 0, 'by': r['by']});
  }

  void _to(int i) {
    Voice.stop();
    setState(() => _i = i);
  }

  void _sheet() {
    final x = this.x!, s = x['s'] as int, q = x['sec'][s]['q'] as List, ans = x['ans'] as Json, p = context.pal;
    final un = [for (var j = 0; j < q.length; j++) if (ans['$s.$j'] == null) j].length;
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: p.bg,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(26))),
      builder: (sheet) => SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(18),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: gaps(14, [
              Text('Feuille de réponses', style: hd(22, c: p.ink)),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (var j = 0; j < q.length; j++)
                    GestureDetector(
                      onTap: () {
                        Navigator.of(sheet).pop();
                        _to(j);
                      },
                      child: Container(
                        width: 48,
                        height: 44,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: ans['$s.$j'] != null ? p.ink : p.surface,
                          border: Border.all(color: j == _i ? p.cta : p.edge, width: j == _i ? 3 : 2),
                          borderRadius: BorderRadius.circular(22),
                        ),
                        child: Text('${j + 1}', style: hd(16, c: ans['$s.$j'] != null ? p.surface : p.ink)),
                      ),
                    ),
                ],
              ),
              Muted(un > 0 ? '${pl(un, 'question')} sans réponse.' : 'Toutes les questions ont une réponse.'),
              Cta(
                s + 1 < (x['sec'] as List).length ? 'Rendre la section et passer à la suivante' : 'Rendre la copie',
                onTap: () {
                  Navigator.of(sheet).pop();
                  _endSection();
                },
              ),
            ]),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final x = this.x;
    if (x == null) return const ExamHome();
    if (_res != null) return _Result(x, _res!);
    final p = context.pal, s = x['s'] as int, sec = x['sec'][s], qs = sec['q'] as List, q = qs[_i] as Json, id = '$s.$_i', ans = x['ans'] as Json, left = x['left'] as int;
    final (tj, tf) = _type[q['k']]!;
    return LineTint(
      x['lv'],
      child: Stage(
        stageKey: ValueKey(id),
        bar: Row(
          children: [
            Transform.translate(offset: const Offset(-12, 0), child: const RoundButton(icon: Icons.close_rounded, label: 'Mettre en pause', onTap: back)),
            Expanded(child: Text(sec['name'], style: hd(20, h: 1.1))),
            Text('${left ~/ 60}:${'${left % 60}'.padLeft(2, '0')}', style: hd(22, c: left < 120 ? p.bad : p.ink)),
          ],
        ),
        children: [
          Text.rich(TextSpan(style: ui(16, c: p.muted), children: [TextSpan(text: '$tj  ', style: jp(16, c: p.ink)), TextSpan(text: tf)])),
          Paper(
            q,
            _lv(x),
            played: ans['p$id'] != null,
            onPlayed: () {
              ans['p$id'] = 1;
              Sitting.save();
              if (mounted) setState(() {});
            },
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: gaps(10, [
              for (final (j, o) in (q['o'] as List).indexed)
                Tactile(
                  selected: ans[id] == j,
                  onTap: () {
                    setState(() => ans[id] = j);
                    Sitting.save();
                  },
                  radius: 16,
                  border: ans[id] == j ? p.ink : null,
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                  child: Row(
                    children: [
                      Container(
                        width: 42,
                        height: 30,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(color: ans[id] == j ? p.ink : null, border: Border.all(color: p.ink, width: 2), borderRadius: BorderRadius.circular(16)),
                        child: Text('${j + 1}', style: hd(15, c: ans[id] == j ? p.surface : p.ink, h: 1)),
                      ),
                      if (q['k'] != 'say' && q['k'] != 'quick') ...[
                        const SizedBox(width: 14),
                        Expanded(child: q['k'] == 'voc' && q['jp'] != true ? Text(o, style: ui(18)) : J(o, mode: _bare(q) ? Furi.none : Furi.exam, level: _lv(x), style: jp(20, b: false))),
                      ],
                    ],
                  ),
                ),
            ]),
          ),
        ],
        foot: Row(
          children: gaps(10, [
            Expanded(child: Ghost('Précédent', onTap: _i == 0 ? null : () => _to(_i - 1))),
            Pressable(
              onTap: _sheet,
              label: 'Feuille de réponses',
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 13),
                decoration: BoxDecoration(color: p.soft, borderRadius: BorderRadius.circular(14)),
                child: Text('${_i + 1} / ${qs.length}', style: hd(17)),
              ),
            ),
            Expanded(child: _i + 1 < qs.length ? Cta('Suivant', onTap: () => _to(_i + 1)) : Cta('Terminer', onTap: _sheet)),
          ]),
        ),
      ),
    );
  }
}

/// The statement of a question: a text, a recording, a sentence with a gap.
class Paper extends StatefulWidget {
  final Json q;
  final int level;
  final bool played, review;
  final VoidCallback? onPlayed;
  const Paper(this.q, this.level, {super.key, this.played = false, this.review = false, this.onPlayed});
  @override
  State<Paper> createState() => _PaperState();
}

class _PaperState extends State<Paper> {
  bool _on = false;
  Future<void> _hear() async {
    if (_on) return;
    setState(() => _on = true);
    final whole = await Voice.play(widget.q['au'], '', 1);
    if (mounted) setState(() => _on = false);
    if (whole || !widget.review) widget.onPlayed?.call();
  }

  @override
  Widget build(BuildContext context) {
    final q = widget.q, L = widget.level;
    Widget exam(String t, TextStyle s, {bool blank = false}) => J(t, mode: Furi.exam, level: L, blank: blank, style: s);
    Widget sheet(Widget w) => Panel(child: SizedBox(width: double.infinity, child: w));
    final List<Widget> xs;
    if (q['text'] != null) {
      xs = [
        sheet(Column(crossAxisAlignment: CrossAxisAlignment.start, children: [if ((q['title'] ?? '') != '') Padding(padding: const EdgeInsets.only(bottom: 8), child: exam(q['title'], jp(20))), exam(q['text'], jp(20, b: false, h: 1.5))])),
        q['k'] == 'cloze' ? AskTitle('Que mettre dans la case ${q['n']} ?') : exam(q['q'] ?? '', jp(21)),
      ];
    } else if (q['k'] == 'voc') {
      xs = [AskTitle(q['jp'] == true ? 'Comment se lit ce mot ?' : 'Que veut dire ce mot ?'), sheet(Text(q['q'], textAlign: TextAlign.center, style: jp(44)))];
    } else {
      final again = widget.review || !widget.played;
      xs = [
        AskTitle(_do[q['k']]!),
        if (q['au'] != null)
          Column(
            children: [
              Opacity(
                opacity: again && !_on ? 1 : .45,
                child: Tactile(
                  label: 'Lancer l’écoute',
                  onTap: again && !_on ? _hear : null,
                  color: context.pal.gold,
                  edge: const Color(0xFFD99B12),
                  width: 0,
                  radius: 40,
                  child: const SizedBox.square(dimension: 70, child: Icon(Icons.play_arrow_rounded, size: 38, color: night)),
                ),
              ),
              const SizedBox(height: 10),
              Text(
                _on
                    ? 'Écoute en cours'
                    : widget.review
                    ? 'Réécouter'
                    : widget.played
                    ? 'Écoute terminée'
                    : 'Une seule écoute, comme à l’examen',
                style: ui(17),
              ),
            ],
          )
        else if (q['p'] != null)
          sheet(
            Wrap(
              crossAxisAlignment: WrapCrossAlignment.end,
              spacing: 8,
              runSpacing: 8,
              children: [
                exam(q['p'][0], jp(21, b: false)),
                for (var j = 0; j < 4; j++)
                  Container(
                    width: 52,
                    height: 34,
                    alignment: Alignment.bottomCenter,
                    decoration: BoxDecoration(border: Border(bottom: BorderSide(color: context.pal.ink, width: 3))),
                    child: j == 2 ? Text('★', style: jp(20)) : null,
                  ),
                exam(q['p'][5], jp(21, b: false)),
              ],
            ),
          )
        else
          sheet(exam(q['q'] ?? q['j'] ?? '', jp(22, b: false), blank: q['j'] != null)),
      ];
    }
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: gaps(14, xs));
  }
}

Json score(Json v) {
  var ok = 0, n = 0;
  final by = <String, List<int>>{}, bad = <List<int>>[], sec = [for (final _ in v['sec']) [0, 0]];
  for (final (a, s) in (v['sec'] as List).indexed) {
    for (final (b, q) in (s['q'] as List).indexed) {
      final m = v['ans']['$a.$b'] as int?, good = m != null && q['o'][m] == q['a'] ? 1 : 0;
      n++;
      ok += good;
      sec[a][0] += good;
      sec[a][1]++;
      final y = by.putIfAbsent(q['k'], () => [0, 0]);
      y[0] += good;
      y[1]++;
      if (good == 0) bad.add([a, b]);
    }
  }
  final r = <String, dynamic>{'ok': ok, 'n': n, 'by': by, 'bad': bad};
  if (v['kind'] != 'full') return r;
  final lang = ((sec[0][0] + sec[1][0]) / (sec[0][1] + sec[1][1]) * 120).round(), lis = (sec[2][0] / sec[2][1] * 60).round(), need = _full[v['lv']]!.pass;
  return {...r, 'lang': lang, 'lis': lis, 'total': lang + lis, 'need': need, 'pass': lang + lis >= need && lang >= 38 && lis >= 19};
}

class _Result extends StatelessWidget {
  final Json x, r;
  const _Result(this.x, this.r);
  Widget _meter(BuildContext context, String name, int v, int max, int min) => Column(
    children: [
      Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [Text(name, style: ui(16)), Text('$v / $max', style: hd(17))]),
      const SizedBox(height: 4),
      LayoutBuilder(
        builder: (context, box) => Stack(
          clipBehavior: Clip.none,
          children: [
            Gauge(v / max, context.lineColor, height: 14),
            Positioned(left: box.maxWidth * min / max - 1.5, top: -3, child: Container(width: 3, height: 20, color: context.pal.ink)),
          ],
        ),
      ),
    ],
  );
  @override
  Widget build(BuildContext context) {
    final by = (r['by'] as Map).cast<String, List<int>>(), bad = r['bad'] as List<List<int>>;
    final weak = (by.entries.where((e) => e.value[0] / e.value[1] < .6).toList()..sort((a, b) => (a.value[0] / a.value[1]).compareTo(b.value[0] / b.value[1]))).take(3);
    return LineTint(
      x['lv'],
      child: Screen(
        children: [
          const Bar('Résultat'),
          Panel(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: gaps(12, [
                if (x['kind'] == 'full') Text(r['pass'] ? 'Reçu à cet examen blanc' : 'Pas encore reçu', textAlign: TextAlign.center, style: hd(22)),
                Text.rich(
                  TextSpan(style: ui(22), children: [TextSpan(text: '${r['total'] ?? r['ok']}', style: hd(56, x: true, h: 1)), TextSpan(text: ' / ${r['total'] == null ? r['n'] : 180}')]),
                  textAlign: TextAlign.center,
                ),
                if (x['kind'] == 'full') ...[
                  _meter(context, 'Langue et lecture', r['lang'], 120, 38),
                  _meter(context, 'Écoute', r['lis'], 60, 19),
                  Muted('Il faut ${r['need']} points au total, 38 en langue et 19 en écoute. Le vrai JLPT pondère les questions : prenez ce score comme une estimation.'),
                ],
              ]),
            ),
          ),
          const H2('Par type d’exercice'),
          Rows([
            for (final MapEntry(:key, :value) in by.entries)
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: gaps(6, [
                    Row(
                      children: [
                        Expanded(child: Text.rich(TextSpan(style: ui(17, b: true), children: [TextSpan(text: '${_type[key]!.$2}  '), TextSpan(text: _type[key]!.$1, style: jp(14, b: false, c: context.pal.muted))]))),
                        Text('${value[0]} / ${value[1]}', style: hd(16)),
                      ],
                    ),
                    Gauge(value[0] / value[1], context.lineColor),
                  ]),
                ),
              ),
          ]),
          if (weak.isNotEmpty) Text('À travailler en priorité : ${weak.map((e) => _type[e.key]!.$2.toLowerCase()).join(', ')}.', style: ui(17)),
          if (bad.isNotEmpty) ...[H2('${pl(bad.length, 'réponse')} à revoir'), for (final (i, [a, b]) in bad.indexed) i == 0 ? _Fix(x, a, b) : Close(_Fix(x, a, b), by: 10)],
          Cta('Retour à l’accueil', onTap: () => go('/')),
        ],
      ),
    );
  }
}

/// A wrong answer: the question again, its script, the right answer.
class _Fix extends StatefulWidget {
  final Json x;
  final int a, b;
  const _Fix(this.x, this.a, this.b);
  @override
  State<_Fix> createState() => _FixState();
}

class _FixState extends State<_Fix> with AutomaticKeepAliveClientMixin {
  bool _open = false;
  @override
  bool get wantKeepAlive => _open;
  @override
  Widget build(BuildContext context) {
    super.build(context);
    final p = context.pal, q = widget.x['sec'][widget.a]['q'][widget.b] as Json, m = widget.x['ans']['${widget.a}.${widget.b}'] as int?, d = q['d'] as List?;
    final n = q['n'] is String && q['n'] != '' ? q['n'] as String : null;
    final head = [q['q'], (q['j'] as String?)?.replaceAll('*', ''), (q['p'] as List?)?.join(' '), q['title'], n, (d?.isNotEmpty ?? false) ? d!.first[1] : null].whereType<String>().where((t) => t.isNotEmpty).firstOrNull ?? '';
    final lines = q['lines'] as List?, numbered = lines != null && q['k'] != 'task' && q['k'] != 'point';
    return Panel(
      padding: EdgeInsets.zero,
      clip: true,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Pressable(
            onTap: () => setState(() {
              _open = !_open;
              updateKeepAlive();
            }),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [Muted(_type[q['k']]!.$2, size: 15), Text(plain(head), maxLines: _open ? 4 : 1, overflow: TextOverflow.ellipsis, style: jp(17, b: false))],
                    ),
                  ),
                  Icon(_open ? Icons.expand_less_rounded : Icons.expand_more_rounded),
                ],
              ),
            ),
          ),
          if (_open)
            Padding(
              padding: const EdgeInsets.fromLTRB(14, 0, 14, 16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: gaps(12, [
                  Paper(q, _lv(widget.x), review: true),
                  if (d != null && d.isNotEmpty || n != null && q['au'] != null)
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: gaps(6, [
                        if (n != null) J(n, mode: Furi.all, style: jp(18, b: false)),
                        for (final l in d ?? const [])
                          Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(l[0] == 'M' ? 'Homme' : 'Femme', style: ui(15, b: true, c: p.muted)), J(l[1], mode: Furi.all, style: jp(18, b: false))]),
                      ]),
                    ),
                  for (final (j, o) in (lines ?? q['o'] as List).indexed)
                    () {
                      final good = (numbered ? '${j + 1}' : o) == q['a'];
                      return Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                        decoration: BoxDecoration(color: good ? p.goodbg : j == m ? p.badbg : p.soft, borderRadius: BorderRadius.circular(12)),
                        child: Row(
                          children: [
                            Text('${j + 1}', style: hd(16)),
                            const SizedBox(width: 12),
                            Expanded(child: q['k'] == 'voc' && q['jp'] != true ? Text(o, style: ui(17)) : J(o, mode: _bare(q) ? Furi.none : Furi.all, style: jp(18, b: false))),
                            if (good) Icon(Icons.check_rounded, color: p.good) else if (j == m) Icon(Icons.close_rounded, color: p.bad),
                          ],
                        ),
                      );
                    }(),
                  if (q['p'] != null) J((q['p'] as List).join(' '), mode: Furi.all, style: jp(19, b: false)),
                  Text(q['f'] ?? '', style: ui(17)),
                  if (q['why'] != null) Muted(q['why']),
                ]),
              ),
            ),
        ],
      ),
    );
  }
}
