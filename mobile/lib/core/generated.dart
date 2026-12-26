// Written by tools/build_mobile_data.mjs from the sources of the web app. Do not edit.
// ignore_for_file: lines_longer_than_80_chars
import 'dart:ui';

/// Colours of a theme, by day or by night. The names are those of src/styles/index.css.
class Pal {
  final Color bg, surface, ink, muted, rule, edge, soft, cta, seal, ctae, ctat, good, goodbg, goode, bad, badbg, bade, sound, gold, goldbg, sky1, sky2, skyt, sun, fuji, hill1, hill2, tree, metal, car, win, cloud, glass, night, nighte;
  const Pal({required this.bg, required this.surface, required this.ink, required this.muted, required this.rule, required this.edge, required this.soft, required this.cta, required this.seal, required this.ctae, required this.ctat, required this.good, required this.goodbg, required this.goode, required this.bad, required this.badbg, required this.bade, required this.sound, required this.gold, required this.goldbg, required this.sky1, required this.sky2, required this.skyt, required this.sun, required this.fuji, required this.hill1, required this.hill2, required this.tree, required this.metal, required this.car, required this.win, required this.cloud, required this.glass, required this.night, required this.nighte});
}

const palettes = {
  'shu': (seal: '朱', name: 'Vermillon', day: Pal(bg: Color(0xfffff5e1), surface: Color(0xfffffefa), ink: Color(0xff33243a), muted: Color(0xff6f5f72), rule: Color(0xffe8d6b6), edge: Color(0xffdcc59b), soft: Color(0xfffbe9c8), cta: Color(0xffd63e26), seal: Color(0xffd63e26), ctae: Color(0xffa3270f), ctat: Color(0xffffffff), good: Color(0xff3f7a1f), goodbg: Color(0xffe6f3d2), goode: Color(0xffa9cb82), bad: Color(0xffb72a24), badbg: Color(0xffffe3db), bade: Color(0xffedb0a2), sound: Color(0xff2f5bb7), gold: Color(0xffffc845), goldbg: Color(0xfffff0c2), sky1: Color(0xff86cbeb), sky2: Color(0xffe6f5f3), skyt: Color(0xff24304f), sun: Color(0xffffdd6b), fuji: Color(0xff7c93c4), hill1: Color(0xff8dbb56), hill2: Color(0xffb4d37e), tree: Color(0xff4f8f45), metal: Color(0xff4b4a66), car: Color(0xfffffdf5), win: Color(0xff4c6a97), cloud: Color(0xffffffff), glass: Color(0xe8fffefa), night: Color(0xff33244f), nighte: Color(0xff1c1230)), night: Pal(bg: Color(0xff1b1b3a), surface: Color(0xff29294f), ink: Color(0xfffff3dc), muted: Color(0xffbdb6d6), rule: Color(0xff43427a), edge: Color(0xff12122b), soft: Color(0xff37376a), cta: Color(0xffe5523a), seal: Color(0xffe5523a), ctae: Color(0xff96291a), ctat: Color(0xffffffff), good: Color(0xffa6db78), goodbg: Color(0xff2b4633), goode: Color(0xff1b2e22), bad: Color(0xffffa799), badbg: Color(0xff562b3c), bade: Color(0xff371926), sound: Color(0xff8db4ff), gold: Color(0xffffc845), goldbg: Color(0xff4a3f45), sky1: Color(0xff14143a), sky2: Color(0xff5b3e78), skyt: Color(0xfffff3dc), sun: Color(0xfffff0bf), fuji: Color(0xff3a3a75), hill1: Color(0xff27395a), hill2: Color(0xff2f2f63), tree: Color(0xff22405a), metal: Color(0xff0f0f2a), car: Color(0xffe9e2f2), win: Color(0xffffd257), cloud: Color(0x666f5a97), glass: Color(0xe829294f), night: Color(0xff33244f), nighte: Color(0xff1c1230))),
  'sakura': (seal: '桜', name: 'Sakura', day: Pal(bg: Color(0xfffff0f3), surface: Color(0xfffffafb), ink: Color(0xff3d1f33), muted: Color(0xff7b5168), rule: Color(0xfff3cdd8), edge: Color(0xffe3aebf), soft: Color(0xfffde0e7), cta: Color(0xffc02e63), seal: Color(0xffc02e63), ctae: Color(0xff8c1c46), ctat: Color(0xffffffff), good: Color(0xff3f7a1f), goodbg: Color(0xffe6f3d2), goode: Color(0xffa9cb82), bad: Color(0xffb72a24), badbg: Color(0xffffe3db), bade: Color(0xffedb0a2), sound: Color(0xff2f5bb7), gold: Color(0xffffc845), goldbg: Color(0xfffdeccb), sky1: Color(0xfff3b3cb), sky2: Color(0xfffdeef1), skyt: Color(0xff4a1f3a), sun: Color(0xfffff1c4), fuji: Color(0xffa58ac0), hill1: Color(0xff9cc07a), hill2: Color(0xffc5d99a), tree: Color(0xffe58fb0), metal: Color(0xff4b4a66), car: Color(0xfffffdf5), win: Color(0xff4c6a97), cloud: Color(0xffffffff), glass: Color(0xe8fffafb), night: Color(0xff5a2346), nighte: Color(0xff3c1530)), night: Pal(bg: Color(0xff2a1628), surface: Color(0xff3d2239), ink: Color(0xffffeaf1), muted: Color(0xffd3b0c6), rule: Color(0xff603a58), edge: Color(0xff1b0c19), soft: Color(0xff4c2b46), cta: Color(0xffee6d98), seal: Color(0xff9a3560), ctae: Color(0xff9a3560), ctat: Color(0xff2a0e1c), good: Color(0xffa6db78), goodbg: Color(0xff2b4633), goode: Color(0xff1b2e22), bad: Color(0xffffa799), badbg: Color(0xff562b3c), bade: Color(0xff371926), sound: Color(0xff8db4ff), gold: Color(0xffffc845), goldbg: Color(0xff54403f), sky1: Color(0xff241030), sky2: Color(0xff8a4469), skyt: Color(0xffffeaf1), sun: Color(0xffffe6c9), fuji: Color(0xff4a2f5c), hill1: Color(0xff3a3355), hill2: Color(0xff4a3352), tree: Color(0xff8c4a72), metal: Color(0xff0f0f2a), car: Color(0xffe9e2f2), win: Color(0xffffd257), cloud: Color(0x666f5a97), glass: Color(0xe83d2239), night: Color(0xff6a2f58), nighte: Color(0xff1b0c19))),
  'matcha': (seal: '抹', name: 'Matcha', day: Pal(bg: Color(0xffeff3dd), surface: Color(0xfffcfdf4), ink: Color(0xff26331f), muted: Color(0xff57664a), rule: Color(0xffcfdab0), edge: Color(0xffb4c48c), soft: Color(0xffe0e8c4), cta: Color(0xff9c3434), seal: Color(0xff9c3434), ctae: Color(0xff6d2020), ctat: Color(0xffffffff), good: Color(0xff3f7a1f), goodbg: Color(0xffe6f3d2), goode: Color(0xffa9cb82), bad: Color(0xffb72a24), badbg: Color(0xffffe3db), bade: Color(0xffedb0a2), sound: Color(0xff2f5bb7), gold: Color(0xffffc845), goldbg: Color(0xfff7ecc0), sky1: Color(0xffb5d9bd), sky2: Color(0xffeef5dc), skyt: Color(0xff22351f), sun: Color(0xffffe08a), fuji: Color(0xff7fa08f), hill1: Color(0xff7fae4c), hill2: Color(0xffaecb74), tree: Color(0xff3f7a3a), metal: Color(0xff4b4a66), car: Color(0xfffffdf5), win: Color(0xff4c6a97), cloud: Color(0xffffffff), glass: Color(0xe8fcfdf4), night: Color(0xff2c4427), nighte: Color(0xff1a2c17)), night: Pal(bg: Color(0xff16241a), surface: Color(0xff223528), ink: Color(0xfff1f5de), muted: Color(0xffb4c6a8), rule: Color(0xff3b543d), edge: Color(0xff0c160f), soft: Color(0xff2b4231), cta: Color(0xffe08a7e), seal: Color(0xff8d463d), ctae: Color(0xff8d463d), ctat: Color(0xff2a0f0b), good: Color(0xffa6db78), goodbg: Color(0xff2b4633), goode: Color(0xff1b2e22), bad: Color(0xffffa799), badbg: Color(0xff562b3c), bade: Color(0xff371926), sound: Color(0xff8db4ff), gold: Color(0xffffc845), goldbg: Color(0xff4a4a2e), sky1: Color(0xff0f1f1a), sky2: Color(0xff2f5a48), skyt: Color(0xfff1f5de), sun: Color(0xfffff0bf), fuji: Color(0xff27473d), hill1: Color(0xff24452c), hill2: Color(0xff2d5236), tree: Color(0xff3a6b3c), metal: Color(0xff0f0f2a), car: Color(0xffe9e2f2), win: Color(0xffffd257), cloud: Color(0x666f5a97), glass: Color(0xe8223528), night: Color(0xff3a5a35), nighte: Color(0xff0c160f))),
  'ai': (seal: '藍', name: 'Indigo', day: Pal(bg: Color(0xffe9f0f7), surface: Color(0xfffbfdff), ink: Color(0xff16294a), muted: Color(0xff50617f), rule: Color(0xffc5d5e7), edge: Color(0xffa4bbd5), soft: Color(0xffd8e5f1), cta: Color(0xff22549c), seal: Color(0xff22549c), ctae: Color(0xff143566), ctat: Color(0xffffffff), good: Color(0xff3f7a1f), goodbg: Color(0xffe6f3d2), goode: Color(0xffa9cb82), bad: Color(0xffb72a24), badbg: Color(0xffffe3db), bade: Color(0xffedb0a2), sound: Color(0xff2f5bb7), gold: Color(0xffffc845), goldbg: Color(0xfffbeec6), sky1: Color(0xff5fa6d8), sky2: Color(0xffdcecf6), skyt: Color(0xff10254a), sun: Color(0xffffe08a), fuji: Color(0xff4d6fae), hill1: Color(0xff5f9fa3), hill2: Color(0xff9cc5c0), tree: Color(0xff2f7487), metal: Color(0xff4b4a66), car: Color(0xfffffdf5), win: Color(0xff4c6a97), cloud: Color(0xffffffff), glass: Color(0xe8fbfdff), night: Color(0xff1b3565), nighte: Color(0xff0f2145)), night: Pal(bg: Color(0xff0e1a33), surface: Color(0xff182a4d), ink: Color(0xffe8f1fd), muted: Color(0xffa5b9d8), rule: Color(0xff2b4474), edge: Color(0xff070e1e), soft: Color(0xff22396a), cta: Color(0xff7fb0f5), seal: Color(0xff3a62a0), ctae: Color(0xff3a62a0), ctat: Color(0xff0a1a36), good: Color(0xffa6db78), goodbg: Color(0xff2b4633), goode: Color(0xff1b2e22), bad: Color(0xffffa799), badbg: Color(0xff562b3c), bade: Color(0xff371926), sound: Color(0xff8db4ff), gold: Color(0xffffc845), goldbg: Color(0xff3d4148), sky1: Color(0xff081226), sky2: Color(0xff254a80), skyt: Color(0xffe8f1fd), sun: Color(0xfffff0bf), fuji: Color(0xff1d3866), hill1: Color(0xff16405a), hill2: Color(0xff1d4f66), tree: Color(0xff236078), metal: Color(0xff0f0f2a), car: Color(0xffe9e2f2), win: Color(0xffffd257), cloud: Color(0x666f5a97), glass: Color(0xe8182a4d), night: Color(0xff2c5290), nighte: Color(0xff070e1e))),
  'momiji': (seal: '葉', name: 'Érable', day: Pal(bg: Color(0xfffdf0dc), surface: Color(0xfffffbf4), ink: Color(0xff3e2115), muted: Color(0xff7a5641), rule: Color(0xffecd0a8), edge: Color(0xffd8b27c), soft: Color(0xfff9e0bd), cta: Color(0xffa8480f), seal: Color(0xffa8480f), ctae: Color(0xff742d05), ctat: Color(0xffffffff), good: Color(0xff3f7a1f), goodbg: Color(0xffe6f3d2), goode: Color(0xffa9cb82), bad: Color(0xffb72a24), badbg: Color(0xffffe3db), bade: Color(0xffedb0a2), sound: Color(0xff2f5bb7), gold: Color(0xffffc845), goldbg: Color(0xfffdeab0), sky1: Color(0xfff0b77a), sky2: Color(0xfffdeccd), skyt: Color(0xff47230f), sun: Color(0xffffd25e), fuji: Color(0xffa07a8c), hill1: Color(0xffc99a3c), hill2: Color(0xffe2bf63), tree: Color(0xffc8501e), metal: Color(0xff4b4a66), car: Color(0xfffffdf5), win: Color(0xff4c6a97), cloud: Color(0xffffffff), glass: Color(0xe8fffbf4), night: Color(0xff5e2a18), nighte: Color(0xff3c180c)), night: Pal(bg: Color(0xff24140f), surface: Color(0xff3a231a), ink: Color(0xffffeeda), muted: Color(0xffdabba2), rule: Color(0xff5c3b2b), edge: Color(0xff140a07), soft: Color(0xff4d3024), cta: Color(0xfff58e52), seal: Color(0xff994a1c), ctae: Color(0xff994a1c), ctat: Color(0xff2a0f04), good: Color(0xffa6db78), goodbg: Color(0xff2b4633), goode: Color(0xff1b2e22), bad: Color(0xffffa799), badbg: Color(0xff562b3c), bade: Color(0xff371926), sound: Color(0xff8db4ff), gold: Color(0xffffc845), goldbg: Color(0xff553f22), sky1: Color(0xff1d0f16), sky2: Color(0xff6e3324), skyt: Color(0xffffeeda), sun: Color(0xffffe0a0), fuji: Color(0xff4a2a35), hill1: Color(0xff4a3320), hill2: Color(0xff5e4026), tree: Color(0xff8f3d1c), metal: Color(0xff0f0f2a), car: Color(0xffe9e2f2), win: Color(0xffffd257), cloud: Color(0x666f5a97), glass: Color(0xe83a231a), night: Color(0xff7a3a22), nighte: Color(0xff140a07))),
  'fuji': (seal: '藤', name: 'Glycine', day: Pal(bg: Color(0xfff3effa), surface: Color(0xfffdfcff), ink: Color(0xff2c2148), muted: Color(0xff675a86), rule: Color(0xffd8cdea), edge: Color(0xffbcaddb), soft: Color(0xffe8e0f5), cta: Color(0xff6a3fb0), seal: Color(0xff6a3fb0), ctae: Color(0xff472680), ctat: Color(0xffffffff), good: Color(0xff3f7a1f), goodbg: Color(0xffe6f3d2), goode: Color(0xffa9cb82), bad: Color(0xffb72a24), badbg: Color(0xffffe3db), bade: Color(0xffedb0a2), sound: Color(0xff2f5bb7), gold: Color(0xffffc845), goldbg: Color(0xfffbeec6), sky1: Color(0xffa9a4e4), sky2: Color(0xffefe9fa), skyt: Color(0xff2a1d50), sun: Color(0xffffe79a), fuji: Color(0xff7a78bd), hill1: Color(0xff84b08a), hill2: Color(0xffb5d1a8), tree: Color(0xff9a78cc), metal: Color(0xff4b4a66), car: Color(0xfffffdf5), win: Color(0xff4c6a97), cloud: Color(0xffffffff), glass: Color(0xe8fdfcff), night: Color(0xff3e2b70), nighte: Color(0xff281a4d)), night: Pal(bg: Color(0xff1a1430), surface: Color(0xff2a2149), ink: Color(0xfff2ecff), muted: Color(0xffbfb2dd), rule: Color(0xff443769), edge: Color(0xff0e0a1d), soft: Color(0xff3a2f60), cta: Color(0xffb795f2), seal: Color(0xff65479f), ctae: Color(0xff65479f), ctat: Color(0xff1d1038), good: Color(0xffa6db78), goodbg: Color(0xff2b4633), goode: Color(0xff1b2e22), bad: Color(0xffffa799), badbg: Color(0xff562b3c), bade: Color(0xff371926), sound: Color(0xff8db4ff), gold: Color(0xffffc845), goldbg: Color(0xff473c46), sky1: Color(0xff130d2a), sky2: Color(0xff553d8c), skyt: Color(0xfff2ecff), sun: Color(0xfffff0bf), fuji: Color(0xff3a2f6d), hill1: Color(0xff2b3a5c), hill2: Color(0xff38406e), tree: Color(0xff65509a), metal: Color(0xff0f0f2a), car: Color(0xffe9e2f2), win: Color(0xffffd257), cloud: Color(0x666f5a97), glass: Color(0xe82a2149), night: Color(0xff50408c), nighte: Color(0xff0e0a1d))),
  'umi': (seal: '海', name: 'Lagon', day: Pal(bg: Color(0xffe6f5f1), surface: Color(0xfffafefc), ink: Color(0xff14373a), muted: Color(0xff4a686a), rule: Color(0xffbfe0d9), edge: Color(0xff9ccbc3), soft: Color(0xffd3ece6), cta: Color(0xff0c6a70), seal: Color(0xff0c6a70), ctae: Color(0xff06474b), ctat: Color(0xffffffff), good: Color(0xff3f7a1f), goodbg: Color(0xffe6f3d2), goode: Color(0xffa9cb82), bad: Color(0xffb72a24), badbg: Color(0xffffe3db), bade: Color(0xffedb0a2), sound: Color(0xff2f5bb7), gold: Color(0xffffc845), goldbg: Color(0xfffbeec6), sky1: Color(0xff7fd3d0), sky2: Color(0xffe3f6ef), skyt: Color(0xff0d3f44), sun: Color(0xffffe08a), fuji: Color(0xff6f97b5), hill1: Color(0xff7dbb8f), hill2: Color(0xffb4dcae), tree: Color(0xff2d8a78), metal: Color(0xff4b4a66), car: Color(0xfffffdf5), win: Color(0xff4c6a97), cloud: Color(0xffffffff), glass: Color(0xe8fafefc), night: Color(0xff14474c), nighte: Color(0xff0a2c30)), night: Pal(bg: Color(0xff0c2226), surface: Color(0xff15353a), ink: Color(0xffe6f8f4), muted: Color(0xffa4c8c6), rule: Color(0xff285057), edge: Color(0xff06151a), soft: Color(0xff1f464c), cta: Color(0xff6fd6cd), seal: Color(0xff2f7f7c), ctae: Color(0xff2f7f7c), ctat: Color(0xff06282a), good: Color(0xffa6db78), goodbg: Color(0xff2b4633), goode: Color(0xff1b2e22), bad: Color(0xffffa799), badbg: Color(0xff562b3c), bade: Color(0xff371926), sound: Color(0xff8db4ff), gold: Color(0xffffc845), goldbg: Color(0xff3d4a3a), sky1: Color(0xff081b22), sky2: Color(0xff1d5560), skyt: Color(0xffe6f8f4), sun: Color(0xfffff0bf), fuji: Color(0xff1b4452), hill1: Color(0xff174a48), hill2: Color(0xff205a54), tree: Color(0xff2a6e62), metal: Color(0xff0f0f2a), car: Color(0xffe9e2f2), win: Color(0xffffd257), cloud: Color(0x666f5a97), glass: Color(0xe815353a), night: Color(0xff1f5a5e), nighte: Color(0xff06151a))),
  'sumi': (seal: '墨', name: 'Encre', day: Pal(bg: Color(0xfff1efea), surface: Color(0xfffdfcfa), ink: Color(0xff1f1e1d), muted: Color(0xff605d58), rule: Color(0xffd6d2c9), edge: Color(0xffb9b4a8), soft: Color(0xffe4e0d8), cta: Color(0xff2f2d2b), seal: Color(0xff2f2d2b), ctae: Color(0xff0e0d0d), ctat: Color(0xffffffff), good: Color(0xff3f7a1f), goodbg: Color(0xffe6f3d2), goode: Color(0xffa9cb82), bad: Color(0xffb72a24), badbg: Color(0xffffe3db), bade: Color(0xffedb0a2), sound: Color(0xff2f5bb7), gold: Color(0xffffc845), goldbg: Color(0xffefe6c8), sky1: Color(0xffcfccc5), sky2: Color(0xfff2f0eb), skyt: Color(0xff1f1e1d), sun: Color(0xffe2574c), fuji: Color(0xff9a9791), hill1: Color(0xff8c8983), hill2: Color(0xffb6b3ac), tree: Color(0xff5d5a55), metal: Color(0xff4b4a66), car: Color(0xfffffdf5), win: Color(0xff4c6a97), cloud: Color(0xffffffff), glass: Color(0xe8fdfcfa), night: Color(0xff34322f), nighte: Color(0xff1a1918)), night: Pal(bg: Color(0xff181817), surface: Color(0xff262624), ink: Color(0xfff3f0e9), muted: Color(0xffb5b1a8), rule: Color(0xff41403c), edge: Color(0xff0b0b0b), soft: Color(0xff353431), cta: Color(0xffe9e4d8), seal: Color(0xff6b675f), ctae: Color(0xff98948a), ctat: Color(0xff1b1a18), good: Color(0xffa6db78), goodbg: Color(0xff2b4633), goode: Color(0xff1b2e22), bad: Color(0xffffa799), badbg: Color(0xff562b3c), bade: Color(0xff371926), sound: Color(0xff8db4ff), gold: Color(0xffffc845), goldbg: Color(0xff45412f), sky1: Color(0xff0f0f0f), sky2: Color(0xff3e3d3a), skyt: Color(0xfff3f0e9), sun: Color(0xffe2574c), fuji: Color(0xff34332f), hill1: Color(0xff2a2926), hill2: Color(0xff393834), tree: Color(0xff4b4944), metal: Color(0xff0f0f2a), car: Color(0xffe9e2f2), win: Color(0xffffd257), cloud: Color(0x666f5a97), glass: Color(0xe8262624), night: Color(0xff45433e), nighte: Color(0xff0b0b0b))),
};

/// Kana that readers mix up: stroke number, then where the telling part starts and ends along it.
const alike = <String, List<({String tip, List<(String, List<(int, double, double)>, String)> signs})>>{
  'hiragana': [
    (tip: 'Regardez comment finit le grand trait.', signs: [('ね', [(1, 0.72, 1)], 'Il se noue en boucle, en bas à droite.'), ('れ', [(1, 0.72, 1)], 'Il repart vers l’extérieur, comme une vague.'), ('わ', [(1, 0.6, 1)], 'Il se referme en gros ventre, sans boucle.')]),
    (tip: 'Regardez la fin du trait, en bas à droite.', signs: [('ぬ', [(1, 0.8, 1)], 'Une petite boucle, comme dans ね.'), ('め', [(1, 0.75, 1)], 'Pas de boucle : le trait s’arrête en courbe.')]),
    (tip: 'Regardez la fin du trait, en bas.', signs: [('る', [(0, 0.76, 1)], 'Il s’enroule en petite boucle.'), ('ろ', [(0, 0.7, 1)], 'Il reste ouvert.')]),
    (tip: 'Comptez les barres à droite.', signs: [('は', [(1, 0, 1)], 'Une seule barre. Le trait vertical la dépasse vers le haut.'), ('ほ', [(1, 0, 1), (2, 0, 1)], 'Deux barres. Le trait vertical part de celle du haut, sans dépasser.')]),
    (tip: 'Comptez les barres, puis regardez le côté du ventre.', signs: [('さ', [(0, 0, 1)], 'Une barre. Le bas s’arrondit à gauche.'), ('き', [(0, 0, 1), (1, 0, 1)], 'Deux barres. Pour le reste, c’est さ.'), ('ち', [(1, 0.42, 1)], 'Une barre, et le ventre part à droite, comme un 5.')]),
    (tip: 'Cherchez le petit trait isolé.', signs: [('あ', [(2, 0, 1)], 'La grande boucle est un trait à part, qui coupe la verticale.'), ('お', [(2, 0, 1)], 'Un petit trait flotte en haut à droite. La verticale et la boucle ne font qu’un.')]),
    (tip: 'Comparez la longueur des deux traits.', signs: [('い', [(0, 0, 1)], 'Le trait de gauche est le plus long. Le signe est large.'), ('り', [(1, 0, 1)], 'Le trait de droite descend bien plus bas. Le signe est étroit.')]),
    (tip: 'Regardez la moitié gauche.', signs: [('た', [(0, 0, 1), (1, 0, 1)], 'Une croix penchée, comme un t.'), ('に', [(0, 0, 1)], 'Un seul trait vertical, sans barre.'), ('こ', [], 'Rien à gauche : seulement les deux barres.')]),
    (tip: 'Regardez où se trouve la boucle.', signs: [('ま', [(2, 0.62, 1)], 'La verticale finit par une boucle, en bas.'), ('も', [(0, 0.5, 1)], 'La verticale finit en hameçon, ouvert vers le haut.')]),
    (tip: 'Regardez ce qui suit le petit trait du haut.', signs: [('う', [(1, 0, 0.45)], 'Le trait part tout de suite vers la droite, comme une oreille.'), ('ら', [(1, 0, 0.4)], 'Il descend d’abord tout droit, puis tourne, comme un 5.')]),
    (tip: 'Un seul trait : tout est dans son sens.', signs: [('つ', [(0, 0, 1)], 'Une vague couchée, ouverte à gauche.'), ('し', [(0, 0, 1)], 'Un hameçon debout, ouvert en haut.')]),
    (tip: 'Un seul angle : regardez où il pointe.', signs: [('く', [(0, 0, 1)], 'La pointe est à gauche, comme un bec ouvert.'), ('へ', [(0, 0, 1)], 'La pointe est en haut, comme un toit.')]),
  ],
  'katakana': [
    (tip: 'Regardez comment les deux petits traits s’alignent.', signs: [('シ', [(0, 0, 1), (1, 0, 1)], 'Empilés à gauche. Le grand trait part du bas et remonte.'), ('ツ', [(0, 0, 1), (1, 0, 1)], 'Côte à côte en haut. Le grand trait part du haut et descend.')]),
    (tip: 'Regardez le petit trait, puis d’où part le grand.', signs: [('ン', [(0, 0, 1)], 'Petit trait presque couché. Le grand remonte depuis le bas.'), ('ソ', [(0, 0, 1)], 'Petit trait presque debout. Le grand descend depuis le haut.'), ('リ', [(0, 0, 1)], 'Deux traits bien droits, côte à côte.')]),
    (tip: 'Regardez la barre.', signs: [('ク', [(1, 0, 0.35)], 'Le haut forme un angle, et l’intérieur reste vide.'), ('タ', [(2, 0, 1)], 'C’est un ク avec un petit trait à l’intérieur.'), ('ケ', [(1, 0, 1)], 'La barre dépasse à droite, et le pied part du milieu.')]),
    (tip: 'Regardez où passe le petit trait.', signs: [('ス', [(1, 0, 1)], 'Il part du grand trait et s’en éloigne, comme une jambe.'), ('ヌ', [(1, 0, 1)], 'Il traverse le grand trait et forme une croix.')]),
    (tip: 'Regardez ce qu’il y a au-dessus et à gauche.', signs: [('ウ', [(0, 0, 1), (1, 0, 1)], 'Un trait au sommet, un autre à gauche.'), ('ワ', [(0, 0, 1)], 'Le trait de gauche, mais rien au sommet.'), ('フ', [(0, 0, 1)], 'Un seul trait, rien d’autre.')]),
    (tip: 'Regardez le second trait.', signs: [('ア', [(1, 0, 1)], 'Il est long et descend vers la gauche.'), ('マ', [(1, 0, 1)], 'Il est court et part vers la droite.')]),
    (tip: 'Regardez la barre du bas.', signs: [('コ', [(1, 0, 1)], 'Elle s’arrête au coin : une boîte ouverte à gauche.'), ('ユ', [(1, 0, 1)], 'Elle dépasse des deux côtés, comme un quai.')]),
    (tip: 'Regardez d’où part le pied.', signs: [('チ', [(2, 0, 1)], 'Du trait du haut : il traverse la grande barre.'), ('テ', [(2, 0, 1)], 'De sous la grande barre. Les deux barres restent libres.')]),
    (tip: 'Regardez si la croix est droite.', signs: [('ナ', [(0, 0, 1)], 'La barre est à plat : une croix, avec un pied courbé.'), ('メ', [(1, 0, 1)], 'Tout est penché : c’est un X.')]),
    (tip: 'Comptez les traits de côté.', signs: [('オ', [(2, 0, 1)], 'Un seul, à gauche.'), ('ホ', [(2, 0, 1), (3, 0, 1)], 'Deux, détachés de la croix.')]),
    (tip: 'Regardez le bas du trait vertical.', signs: [('セ', [(1, 0.55, 1)], 'Il tourne à angle droit et file à droite.'), ('ヤ', [(1, 0, 1)], 'Il descend en biais, sans tourner.')]),
    (tip: 'Comptez les traits.', signs: [('ル', [(0, 0, 1)], 'Deux traits : il a une jambe de plus à gauche.'), ('レ', [(0, 0, 1)], 'Un seul trait.')]),
    (tip: 'Regardez la barre du haut.', signs: [('ラ', [(0, 0, 1)], 'Elle est courte et détachée du reste.'), ('ヲ', [(1, 0, 1)], 'La seconde barre touche le grand trait par l’intérieur.')]),
  ],
};
const doubles = [
  ('ロ', '口', 'bouche'),
  ('カ', '力', 'force'),
  ('タ', '夕', 'soir'),
  ('ニ', '二', 'deux'),
  ('ハ', '八', 'huit'),
  ('エ', '工', 'travail'),
  ('ト', '卜', 'divination'),
];

/// Julien Fontanier's course on YouTube. The app links to it and copies none of it.
class Video {
  final String id, t;
  final int s;
  final List<String> on;
  const Video(this.id, this.t, this.s, this.on);
}

const channel = 'https://www.youtube.com/@coursdejaponais';
const course = [
  (seal: '仮', t: 'Bien lire les kana', x: 'Les accents, la pause, les voyelles longues.', v: [
    Video('4Uy2BSAIkLA', 'Bien tracer et apprendre les kana', 881, ['alike']),
    Video('LlyGGMlEydM', 'Les accents', 1009, ['voiles']),
    Video('exRbnlQVdDE', 'La pause', 643, ['pause']),
    Video('_PpOj8tHKkY', 'Les allongements', 809, ['allongements']),
    Video('VjkPz2ZhB6I', 'Les combinaisons', 882, ['combines']),
    Video('1vmzhmTobXc', 'Les nouvelles combinaisons katakana', 1133, ['combines']),
  ]),
  (seal: '文', t: 'La phrase et ses particules', x: 'Une particule par vidéo, dans l’ordre de son cours.', v: [
    Video('WT9YjBUKHtg', 'La grammaire japonaise', 883, []),
    Video('7J6YxVRJcfA', 'La formation d’une phrase', 809, []),
    Video('LDevjw4zit0', 'La particule の', 709, ['g503']),
    Video('PDBBKpGOUvQ', 'La particule と', 720, ['g512']),
    Video('TZ2DVoRiQvo', 'La particule や', 440, ['g512']),
    Video('z9dU8wwFEEs', 'La particule は', 736, ['g500']),
    Video('3NR_SjnLwCY', 'La particule に', 822, ['g506', 'g518']),
    Video('fSW3YJXm45Q', 'La particule で', 697, ['g519', 'g521']),
    Video('qNL-xeBEKR8', 'La particule へ', 658, ['g522']),
    Video('J2l6bz_wqkk', 'La particule を', 749, ['g510']),
    Video('eDplMmonDO4', 'Le complément de temps', 724, ['g506']),
    Video('5dBWzsla_t8', 'Les particules から et まで', 478, ['g508']),
    Video('3wDRCK5c5_8', 'La particule が', 1122, []),
    Video('_YWoTxOusKw', 'La particule も', 563, ['g509']),
    Video('RUHUl6d4Iko', 'La particule より', 649, ['g531']),
    Video('WhM9TT9UUUo', 'Adverbes et particules adverbiales', 1571, []),
    Video('f3Ins4TQGjg', 'Les particules de fin de phrase', 1281, ['g540']),
    Video('-llzMDW1S4g', 'La tournure explicative のだ', 775, ['g436']),
    Video('O_trUX_Q_3Q', 'Poser une question', 962, ['g505']),
    Video('-ML1OqJxCz8', 'Les démonstratifs こ, そ, あ, ど', 1364, ['g504']),
    Video('qqTNLCU4Xxk', 'Les classificateurs numéraux', 1207, ['g535', 'compteurs']),
    Video('knPj8V4arvE', 'Les connecteurs logiques', 1028, ['g538', 'g400', 'g401']),
    Video('4veZs0wfaJQ', 'Récapitulatif des particules', 1818, []),
  ]),
  (seal: '人', t: 'Parler à quelqu’un', x: 'Pronoms, さん et ses voisins, politesse.', v: [
    Video('6-M3diu6YY0', 'Les spécificités de la langue', 1480, []),
    Video('2oa3zrHyopo', 'Les pronoms personnels', 1920, []),
    Video('yBlk1HD6sjc', 'Pluriel et adjectifs possessifs', 1275, []),
    Video('xc4-31UMtNw', 'Les suffixes honorifiques', 1593, []),
    Video('KRfiLoANB4Q', 'Le préfixe de politesse お', 1047, []),
    Video('dom-QIbNmHc', 'Bilan sur la grammaire', 845, []),
  ]),
  (seal: '動', t: 'Les verbes et leur conjugaison', x: 'Série en cours : d’autres vidéos sont annoncées.', v: [
    Video('FexVr1T_oio', 'Les principaux verbes', 425, []),
    Video('eKhShWcCoRM', 'La conjugaison japonaise', 905, []),
    Video('5e6xcpY2-U8', 'Les trois groupes de verbes', 1476, ['groupes']),
    Video('yhsDvEfKqoQ', 'La forme connective', 1083, ['nai']),
    Video('PGDXY-25PzY', 'Le négatif des verbes', 1656, ['nai']),
    Video('pNEIEE-x3TI', 'La forme nominalisée', 1116, ['masu']),
    Video('UXmHtUPUN-o', 'Création de mots composés', 1305, []),
    Video('tthz5f1JccA', 'Combiner des verbes', 1508, ['g438']),
    Video('s7iywm8_Je4', 'Le gérondif des verbes', 1160, ['g403']),
    Video('7iZ7NzAITjA', 'La forme suspensive', 926, ['te', 'ta']),
    Video('B-_Qud-6q-E', 'Le passé des verbes', 900, ['ta', 'nakatta']),
    Video('HDN43JTpCHc', 'Utiliser la forme en て', 1667, ['te', 'g523', 'g437']),
  ]),
  (seal: '数', t: 'Compter, les dates et l’heure', x: 'Les nombres, puis le calendrier.', v: [
    Video('-a8A0Bf3sxo', 'Les nombres japonais', 737, ['N5-2']),
    Video('FZEA66Nj95c', 'Compter jusqu’à 9 999', 879, ['N5-2']),
    Video('ZfMI1K0PBQ4', 'Compter de 10 000 à l’infini', 1201, ['N5-2']),
    Video('UJ2w0ewAc9A', 'Les nombres purement japonais', 419, ['N5-3']),
    Video('NhE45HUldnw', 'Formes alternatives des nombres', 643, []),
    Video('J8GyusqJ33s', 'Les unités de mesure', 1099, ['N5-36']),
    Video('MGaLjOtZ24o', 'Les repères temporels', 435, ['N5-7']),
    Video('tIUH1XqPR70', 'Les jours de la semaine', 710, ['N5-7']),
    Video('405O5Y32cr0', 'Le numéro des jours', 635, ['N5-8']),
    Video('jlpVohuPoeM', 'Les mois de l’année', 432, ['mois']),
    Video('OIyXdutT4pg', 'Écrire une date', 871, ['mois', 'N5-8']),
    Video('eQ3EiIYqSvQ', 'Lire l’heure', 873, ['heure', 'N5-9']),
  ]),
  (seal: '語', t: 'Le vocabulaire par thème', x: 'Une liste de mots par vidéo.', v: [
    Video('KJak7DtVtwI', 'Les membres de la famille', 586, ['N5-4']),
    Video('q7UwqP7Woeo', 'La famille d’autrui', 1266, ['N5-4', 'N4-1']),
    Video('MvaEDg_Hwus', 'Le nom des couleurs', 548, ['N5-15']),
    Video('uIV4ZXmMn_8', 'Le corps humain', 361, ['corps', 'N5-29']),
    Video('cEM7JyistYI', 'Les vêtements du quotidien', 483, ['N5-16', 'N4-18']),
    Video('JJgiP1OdRH4', 'Les pièces de la maison', 510, ['N5-18', 'N4-17']),
    Video('rSYYeS0xtx4', 'Le matériel domestique', 403, ['N5-19']),
    Video('ApZRbILoczM', 'Les appareils électroménagers', 700, ['electro']),
    Video('TAIFxpVwhIU', 'Les produits d’hygiène', 415, ['hygiene']),
    Video('yLB9AzPSFiM', 'Les aliments de base', 516, ['N5-11', 'aliments']),
    Video('bwJMQvUUq1E', 'Les fruits du monde', 455, ['fruits']),
    Video('BPBniJfgPbg', 'Les légumes du potager', 626, ['legumes']),
    Video('kvSUhd9sWKA', 'Les animaux domestiques', 484, ['N5-31', 'animaux']),
    Video('OjCaMRDPESU', 'Les animaux sauvages', 527, ['animaux']),
    Video('ladwZIoeYJg', 'Les insectes et les reptiles', 606, ['animaux']),
    Video('ks82dzOcmb8', 'Les repères spatiaux', 386, ['N5-21']),
    Video('hKKyDpSZ4HA', 'Les bâtiments de la ville', 431, ['N5-20', 'N4-11']),
    Video('VHgR4HCpCLk', 'Les moyens de transport', 461, ['N5-22', 'N4-10']),
    Video('l7T0cqOlcLk', 'Le nom des pays', 746, ['pays']),
    Video('JZitBZluUJw', 'La carte du Japon', 512, []),
    Video('u2HeVB4JMko', 'Les instruments de musique', 373, ['N5-35']),
    Video('pwZxyJ_j1O4', 'Les Jeux olympiques', 618, ['N4-19']),
    Video('1xRwN6eYuAY', 'Les vacances à la plage', 601, []),
    Video('glpbqc4MAS4', 'La Saint-Valentin', 560, []),
    Video('gACmB1-rBa8', 'Les monstres d’Halloween', 646, []),
    Video('oNK2cgwD004', 'Le réveillon de Noël', 814, []),
  ]),
];
const terms = [
  ('Forme connective', '書[か]か', 'la base de ない : 書[か]かない'),
  ('Forme nominalisée', '書[か]き', 'la base de ます : 書[か]きます, 書[か]きながら'),
  ('Forme suspensive', '書[か]いて', 'la forme en て elle-même'),
];
