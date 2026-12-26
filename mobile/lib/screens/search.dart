import 'package:flutter/material.dart';

import '../core/content.dart';
import '../core/engine.dart';
import '../core/look.dart';
import '../core/native.dart';
import '../core/nav.dart';
import '../core/store.dart';
import '../ui/drawing.dart';
import '../ui/faces.dart';
import '../ui/parts.dart';
import '../ui/scene.dart';
import '../ui/toast.dart';
import 'decks.dart';

/// A text field in the style of the app.
class Field extends StatelessWidget {
  final TextEditingController c;
  final String label, hint;
  final TextInputType? type;
  final bool secret, focus;
  final int? max;
  final TextInputAction action;
  final VoidCallback? onDone;
  final void Function(String)? onChanged;
  final Widget? end;
  final Iterable<String>? fill;
  const Field(this.c, {super.key, required this.label, this.hint = '', this.type, this.secret = false, this.focus = false, this.max, this.action = TextInputAction.next, this.onDone, this.onChanged, this.end, this.fill});
  @override
  Widget build(BuildContext context) {
    final p = context.pal;
    OutlineInputBorder line(Color c) => OutlineInputBorder(borderRadius: BorderRadius.circular(16), borderSide: BorderSide(color: c, width: 2));
    return Semantics(
      label: label,
      child: TextField(
        controller: c,
        keyboardType: type,
        obscureText: secret,
        autofocus: focus,
        maxLength: max,
        autocorrect: false,
        enableSuggestions: false,
        textInputAction: action,
        autofillHints: fill,
        onChanged: onChanged,
        onSubmitted: onDone == null ? null : (_) => onDone!(),
        cursorColor: p.cta,
        style: ui(19, c: p.ink, h: 1.3),
        decoration: InputDecoration(
          hintText: hint,
          hintStyle: ui(19, c: p.muted, h: 1.3),
          counterText: '',
          filled: true,
          fillColor: p.surface,
          suffixIcon: end,
          contentPadding: const EdgeInsets.symmetric(horizontal: 18, vertical: 15),
          enabledBorder: line(p.edge),
          focusedBorder: line(p.cta),
        ),
      ),
    );
  }
}

class Search extends StatefulWidget {
  const Search({super.key});
  @override
  State<Search> createState() => _SearchState();
}

class _SearchState extends State<Search> {
  static String _memo = '';
  final _c = TextEditingController(text: _memo);
  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final t = _memo.trim(), r = t.isEmpty ? null : Engine.call('search', {'q': t});
    final exprs = [for (final k in r?['exprs'] ?? const []) D.byKey[k] as Expr], words = [for (final i in r?['words'] ?? const []) D.words[i]], kanji = [for (final c in r?['kanji'] ?? const []) D.kanji[c]!];
    return Screen(
      tab: '/chercher',
      top: const Top('辞書', 'Chercher', sub: 'Le dictionnaire de poche'),
      children: [
        Field(
          _c,
          label: 'Chercher un mot',
          hint: 'merci, eki, えき ou 駅',
          action: TextInputAction.search,
          onChanged: (v) => setState(() => _memo = v),
          end: t.isEmpty
              ? const Icon(Icons.search_rounded)
              : RoundButton(
                  icon: Icons.close_rounded,
                  label: 'Effacer',
                  onTap: () => setState(() {
                    _c.clear();
                    _memo = '';
                  }),
                ),
        ),
        if (t.isEmpty)
          Bubble(text: '${D.themes.fold(0, (n, t) => n + t.p.length)} expressions, ${num3(D.words.length)} mots et ${num3(D.kanji.length)} kanji, du N5 au N1, disponibles hors ligne.'),
        if (kanji.isNotEmpty) KanjiTiles(kanji),
        if (t.isNotEmpty && exprs.isEmpty && words.isEmpty && kanji.isEmpty) Bubble(mood: Mood.sad, text: 'Rien pour « $t ». Essayez un mot plus court, ou sa lecture en romaji.'),
        if (exprs.isNotEmpty) ...[
          const H2('Expressions'),
          ...slices(exprs.take(5).map(ItemRow.expr)),
          if (words.isNotEmpty) const H2('Mots'),
        ],
        ...slices(words.take(60).map((w) => ItemRow.word(w, end: LineBadge(w.line, sm: true)))),
      ],
    );
  }
}

class _Add extends StatelessWidget {
  final String k;
  const _Add(this.k);
  @override
  Widget build(BuildContext context) {
    final c = store.cards[k];
    return c != null
        ? Muted('Dans vos révisions, prochain passage : ${c[0] > 0 ? 'intervalle de ${interval(c[0])}' : 'aujourd’hui'}.', align: TextAlign.center)
        : Cta(
            'Ajouter à mes révisions',
            onTap: () {
              store.review(k, 3);
              toast('Ajouté à vos révisions.');
            },
          );
  }
}

/// The word on its nameboard, with its voices.
class WordBoard extends StatelessWidget {
  final Word w;
  const WordBoard(this.w, {super.key});
  @override
  Widget build(BuildContext context) => Board(w.line, w.jp, kana: w.jp == w.kana ? null : w.kana, ro: store.romaji ? w.ro : null, fr: w.fr, children: [Voices(w.a, w.kana)]);
}

const english = Muted('Traduction anglaise : ce mot manque au dictionnaire français.', align: TextAlign.center);

class WordPage extends StatefulWidget {
  final int id;
  const WordPage(this.id, {super.key});
  @override
  State<WordPage> createState() => _WordPageState();
}

class _WordPageState extends State<WordPage> {
  late final Word? w = widget.id < D.words.length ? D.words[widget.id] : null;
  @override
  void initState() {
    super.initState();
    if (w != null) Voice.play(w!.a, w!.kana);
  }

  @override
  void dispose() {
    Voice.stop();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final w = this.w;
    if (w == null) return const Search();
    final ks = {...w.jp.split('')}.where(D.kanji.containsKey).map((c) => D.kanji[c]!);
    return LineTint(
      w.line,
      child: Screen(
        children: [
          Bar(w.fr.split(RegExp('[,;]')).first, children: [LineBadge(w.line), Fav(w.key)]),
          WordBoard(w),
          if (w.en) english,
          if (w.ex != null) Panel(padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12), child: WordExample(w)),
          _Add(w.key),
          if (D.verb(w.jp) != null) Ghost('Voir sa conjugaison', onTap: () => go('/verbe/${w.jp}')),
          if (ks.isNotEmpty) ...[const H2('Ses kanji'), KanjiTiles(ks)],
        ],
      ),
    );
  }
}

/// Everything about a kanji: strokes, readings, parts, words.
class KanjiSheet extends StatelessWidget {
  final Kanji k;
  const KanjiSheet(this.k, {super.key});
  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: gaps(16, [
      Text.rich(TextSpan(style: hd(24), children: [TextSpan(text: '${k.c}  ', style: jp(26)), TextSpan(text: k.fr)])),
      Strokes(k.s),
      Readings(k, long: true),
      Anatomy(k),
      if (k.w.isNotEmpty) Rows([for (final i in k.w.take(5)) ItemRow.word(D.words[i])]),
    ]),
  );
}

class KanjiPage extends StatefulWidget {
  final String c;
  const KanjiPage(this.c, {super.key});
  @override
  State<KanjiPage> createState() => _KanjiPageState();
}

class _KanjiPageState extends State<KanjiPage> {
  bool _trace = false;
  @override
  Widget build(BuildContext context) {
    final k = D.kanji[widget.c];
    if (k == null) return const Search();
    return LineTint(
      k.line,
      child: Screen(
        children: [
          Bar('Kanji', children: [LineBadge(k.line), Fav(k.key)]),
          if (_trace) ...[AskTitle('Tracez ${k.c}'), Strokes(k.s, trace: true)] else KanjiSheet(k),
          Ghost(_trace ? 'Voir la fiche' : 'M’exercer à le tracer', onTap: () => setState(() => _trace = !_trace)),
          _Add(k.key),
        ],
      ),
    );
  }
}
