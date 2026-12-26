import 'package:flutter/material.dart';

import '../core/content.dart';
import '../core/generated.dart';
import '../core/look.dart';
import '../core/native.dart';
import '../core/nav.dart';
import '../core/store.dart';
import '../ui/parts.dart';
import '../ui/scene.dart';
import '../ui/toast.dart';
import 'home.dart';
import 'search.dart';

String _ago(int t) {
  final m = ((DateTime.now().millisecondsSinceEpoch - t) / 6e4).round();
  return m < 1
      ? 'à l’instant'
      : m < 60
      ? 'il y a $m min'
      : m < 1440
      ? 'il y a ${(m / 60).round()} h'
      : 'le ${dayMonth(DateTime.fromMillisecondsSinceEpoch(t))}';
}

/// 5400 gives « 1 h 30 ».
String spell(int s) {
  final m = (s / 60).ceil();
  return m < 60 ? '$m min' : '${m ~/ 60} h${m % 60 == 0 ? '' : ' ${'${m % 60}'.padLeft(2, '0')}'}';
}

class Profile extends StatefulWidget {
  const Profile({super.key});
  @override
  State<Profile> createState() => _ProfileState();
}

class _ProfileState extends State<Profile> {
  bool _busy = false;
  Future<void> _sync() async {
    setState(() => _busy = true);
    try {
      await store.sync();
      toast('Progression synchronisée.');
    } on Refused catch (e) {
      toast(e.message);
    } catch (_) {
      toast('PC injoignable. Votre progression reste sur l’appareil et partira plus tard.');
    }
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _leave() async {
    try {
      await store.signOut();
    } catch (_) {
      toast('Rapprochez-vous du PC avant de changer de profil : une partie de la progression n’est pas envoyée.');
    }
  }

  Future<void> _date() async {
    final now = DateTime.now(), p = context.pal, dark = context.dark;
    final d = await showDatePicker(
      context: context,
      initialDate: switch (DateTime.tryParse(store.examDate)) {
        final d? when d.isAfter(now) => d,
        _ => now.add(const Duration(days: 90)),
      },
      firstDate: now,
      lastDate: DateTime(now.year + 5),
      helpText: 'Date de votre examen',
      cancelText: 'Annuler',
      confirmText: 'Choisir',
      builder: (context, child) => Theme(
        data: ThemeData(
          fontFamily: 'Nunito',
          brightness: dark ? Brightness.dark : Brightness.light,
          colorScheme: ColorScheme.fromSeed(seedColor: p.cta, brightness: dark ? Brightness.dark : Brightness.light, surface: p.surface, onSurface: p.ink, primary: p.cta, onPrimary: p.ctat),
        ),
        child: child!,
      ),
    );
    if (d != null) store.set({'examDate': d.toIso8601String().substring(0, 10)});
  }

  Widget _setting<T>(String label, String key, List<(T, String)> options, {bool fit = false}) =>
      _Labelled(label, Segments<T>(options, store.setting(key) is int && options.first.$1 is double ? (store.setting(key) as int).toDouble() as T : store.setting(key) as T, (v) => store.set({key: v}), fit: fit));

  @override
  Widget build(BuildContext context) {
    final p = context.pal, n = store.pending, exam = DateTime.tryParse(store.examDate);
    return Screen(
      children: [
        const Bar('Profil'),
        Panel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: gaps(
              14,
              store.token.isNotEmpty
                  ? [
                      Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(store.user, style: hd(24)),
                                Text(n > 0 ? '${pl(n, 'activité')} à envoyer au PC.' : store.lastSync > 0 ? 'Synchronisé ${_ago(store.lastSync)}.' : 'Jamais synchronisé.'),
                              ],
                            ),
                          ),
                          const Kippu(mood: Mood.happy, s: 76),
                        ],
                      ),
                      Two(Cta(_busy ? 'Envoi…' : 'Synchroniser', icon: Icons.sync_rounded, onTap: _busy ? null : _sync), Ghost('Changer de profil', onTap: _leave)),
                    ]
                  : [
                      Text(store.cutOff ? 'Reconnectez ce téléphone' : 'Relier ce téléphone', style: hd(24)),
                      Text(
                        store.cutOff
                            ? 'Le PC ne reconnaît plus cet appareil. Votre progression est toujours ici. Reconnectez-vous au profil ${store.user}, ou créez-le de nouveau s’il n’existe plus : elle sera renvoyée au PC.'
                            : 'Un profil garde la même progression sur le PC et sur vos téléphones. Sans profil, tout reste sur cet appareil.',
                      ),
                      Cta(store.cutOff ? 'Se reconnecter' : 'Relier à un profil', onTap: () => go('/connexion')),
                    ],
            ),
          ),
        ),
        const H2('Progression'),
        Tiles(
          cols: 2,
          children: [
            for (final (v, t) in [
              ('${store.streak}', store.streak > 1 ? 'jours d’affilée' : 'jour d’affilée'),
              ('${store.cards.length}', store.cards.length > 1 ? 'cartes apprises' : 'carte apprise'),
              ('${store.days}', store.days > 1 ? 'jours étudiés' : 'jour étudié'),
              (store.heard == 0 ? '0 min' : spell(store.heard), 'd’immersion'),
            ])
              Panel(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 10),
                child: Column(children: [Text(v, style: hd(30, x: true, h: 1.1)), Text(t, textAlign: TextAlign.center, style: ui(15, b: true, c: p.muted, h: 1.2))]),
              ),
          ],
        ),
        Column(
          children: gaps(8, [
            for (final l in lines)
              () {
                final L = D.lines[l]!, all = L.fold(0, (a, s) => a + s.parts.length), k = L.fold(0, (a, s) => a + s.parts.where((x) => partDone(s, x)).length);
                return Row(
                  children: [
                    SizedBox(width: 62, child: Align(alignment: Alignment.centerLeft, child: LineBadge(l, sm: true))),
                    Expanded(child: Gauge(k / all, lineColors[l]!, height: 12)),
                    SizedBox(width: 56, child: Text('${(k * 100 / all).round()} %', textAlign: TextAlign.right, style: ui(16, b: true))),
                  ],
                );
              }(),
          ]),
        ),
        const H2('Réglages'),
        Panel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: gaps(18, [
              _Labelled(
                'Date de votre examen',
                Row(
                  children: [
                    Expanded(child: Ghost(exam == null ? 'Choisir une date' : '${dayMonth(exam)} ${exam.year}', onTap: _date)),
                    if (exam != null) RoundButton(icon: Icons.close_rounded, label: 'Effacer la date', onTap: () => store.set({'examDate': ''})),
                  ],
                ),
              ),
              _setting('Furigana, la lecture au-dessus des kanji', 'furi', const [('all', 'Toujours'), ('smart', 'Selon le niveau'), ('tap', 'Au toucher'), ('none', 'Jamais')]),
              _setting('Romaji', 'romaji', const [(true, 'Afficher'), (false, 'Masquer')]),
              _setting('Cartes de révision', 'cards', const [('read', 'Lire'), ('mix', 'Mélange'), ('listen', 'Écouter')]),
              _setting('Exercices de lecture', 'typing', const [(true, 'Écrire en romaji'), (false, 'Choisir')]),
              _setting('Vitesse de la voix', 'rate', const [(.8, 'Lente'), (1.0, 'Normale'), (1.2, 'Rapide')]),
              _setting('Clair ou sombre', 'theme', const [('auto', 'Auto'), ('light', 'Clair'), ('dark', 'Sombre')]),
              _Labelled('Thème de couleur', Tiles(gap: 12, children: [for (final id in palettes.keys) _Palette(id)])),
            ]),
          ),
        ),
        const H2('Sur ce téléphone'),
        const Text('Leçons, examens, séances d’immersion et voix N5 à N3 sont dans l’application. Les mots N2 et N1 utilisent la voix japonaise d’Android.'),
        Ghost('Régler la voix d’Android', onTap: () => Native.openVoiceSettings().ignore()),
        const H2('Sources'),
        const Muted(
          'Dictionnaires JMdict et KANJIDIC2 (EDRDG, CC BY-SA 4.0), tracés KanjiVG (CC BY-SA 3.0), listes de mots open-anki-jlpt-decks (MIT), polices Nunito, Baloo 2 et Zen Kaku Gothic New (OFL). Le JLPT ne publie pas de liste officielle : les niveaux sont indicatifs.',
        ),
      ],
    );
  }
}

class _Labelled extends StatelessWidget {
  final String label;
  final Widget child;
  const _Labelled(this.label, this.child);
  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [Text(label, style: ui(17, b: true)), const SizedBox(height: 6), child]);
}

class _Palette extends StatelessWidget {
  final String id;
  const _Palette(this.id);
  @override
  Widget build(BuildContext context) {
    final x = palettes[id]!, p = context.dark ? x.night : x.day, on = store.palette == id;
    return Tactile(
      label: 'Thème ${x.name}',
      selected: on,
      onTap: () => store.set({'palette': id}),
      color: p.bg,
      border: on ? p.cta : p.rule,
      edge: p.edge,
      width: 3,
      radius: 18,
      clip: true,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Swatch(p),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 8),
              child: Row(
                children: [
                  Container(
                    width: 32,
                    height: 32,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(color: p.cta, borderRadius: BorderRadius.circular(9)),
                    child: on ? Icon(Icons.check_rounded, size: 20, color: p.ctat) : Text(x.seal, style: jp(18, c: p.ctat, h: 1)),
                  ),
                  const SizedBox(width: 8),
                  Expanded(child: Text(x.name, style: ui(16, b: true, c: p.ink, h: 1.15))),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class SignIn extends StatefulWidget {
  const SignIn({super.key});
  @override
  State<SignIn> createState() => _SignInState();
}

class _SignInState extends State<SignIn> {
  String _mode = store.cutOff ? 'login' : 'register', _err = '', _busy = '';
  bool _found = store.server.isNotEmpty;
  final _srv = TextEditingController(text: store.server), _name = TextEditingController(text: store.user), _pin = TextEditingController();
  @override
  void initState() {
    super.initState();
    if (store.server.isEmpty) _search();
  }

  @override
  void dispose() {
    for (final c in [_srv, _name, _pin]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _search() async {
    setState(() {
      _busy = 'find';
      _err = '';
    });
    String? u;
    try {
      u = await Native.discover();
    } catch (_) {
      // No network at all: same advice as when the PC does not answer.
    }
    if (!mounted) return;
    setState(() {
      _busy = '';
      if (u == null) {
        _err = 'PC introuvable. Vérifiez que le serveur est lancé et que le téléphone est sur le même Wi-Fi, ou saisissez l’adresse affichée sur le PC.';
      } else {
        _srv.text = u;
        _found = true;
      }
    });
  }

  Future<void> _submit() async {
    var u = _srv.text.trim().replaceFirst(RegExp(r'/+$'), '');
    final name = _name.text.trim(), pin = _pin.text;
    final wrong = u.isEmpty
        ? 'Indiquez l’adresse du PC.'
        : name.length < 2
        ? 'Le nom doit avoir au moins 2 caractères.'
        : !RegExp(r'^\d{4,8}$').hasMatch(pin)
        ? 'Le code doit avoir 4 à 8 chiffres.'
        : '';
    if (wrong.isNotEmpty) return setState(() => _err = wrong);
    if (!RegExp(r'^https?://').hasMatch(u)) u = 'http://$u';
    if (!RegExp(r':\d+$').hasMatch(u)) u = '$u:5858';
    FocusScope.of(context).unfocus();
    setState(() {
      _busy = 'go';
      _err = '';
    });
    try {
      await store.signIn(_mode, name, pin, u);
      toast('Téléphone relié.');
      final first = !store.welcomed;
      store.set({'welcomed': true});
      if (mounted) first ? go('/') : back();
      return;
    } on Refused catch (e) {
      _err = e.message;
    } on Unreachable catch (e) {
      _err = '$e';
    } catch (_) {
      _err = 'Cette adresse ne mène pas au PC. Vérifiez-la, ou cherchez le PC sur le réseau.';
    }
    if (mounted) setState(() => _busy = '');
  }

  @override
  Widget build(BuildContext context) => Screen(
    children: [
      const Bar('Relier à un profil'),
      Segments(const [('register', 'Nouveau profil'), ('login', 'J’ai déjà un profil')], _mode, (v) => setState(() => _mode = v)),
      _Labelled('Adresse du PC', Field(_srv, label: 'Adresse du PC', hint: '192.168.1.20:5858', type: TextInputType.url)),
      Ghost(_busy == 'find' ? 'Recherche du PC…' : _found && _srv.text.isNotEmpty ? 'PC trouvé. Chercher à nouveau' : 'Chercher le PC sur le réseau', onTap: _busy.isEmpty ? _search : null),
      _Labelled('Nom', Field(_name, label: 'Nom', max: 24, fill: const [AutofillHints.username])),
      _Labelled('Code (4 à 8 chiffres)', Field(_pin, label: 'Code, 4 à 8 chiffres', type: TextInputType.number, secret: true, max: 8, action: TextInputAction.done, onDone: _busy.isEmpty ? _submit : null)),
      if (_err.isNotEmpty) Semantics(liveRegion: true, child: Text(_err, style: ui(17, b: true, c: context.pal.bad))),
      Cta(_busy == 'go' ? 'Connexion…' : _mode == 'login' ? 'Se connecter' : 'Créer le profil', onTap: _busy.isEmpty ? _submit : null),
    ],
  );
}
