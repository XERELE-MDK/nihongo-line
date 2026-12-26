/** Julien Fontanier's free course on YouTube, « Cours de japonais ! ». The app links to it and copies none of it.
 *  Each video is tied to a lesson only where his own exercise sheet or title covers the same point. */
export const CHANNEL = 'https://www.youtube.com/@coursdejaponais';
export interface Video {
  id: string;
  t: string;
  /** Length in seconds. */
  s: number;
  /** Grammar points, verb forms, verb topics or kana rules it goes with. */
  on: string[];
}
const v = (id: string, s: number, t: string, on = ''): Video => ({ id, t, s, on: on.split(' ').filter(Boolean) });
export const COURSE: { seal: string; t: string; x: string; v: Video[] }[] = [
  {
    seal: '仮',
    t: 'Bien lire les kana',
    x: 'Les accents, la pause, les voyelles longues.',
    v: [
      v('4Uy2BSAIkLA', 881, 'Bien tracer et apprendre les kana', 'alike'),
      v('LlyGGMlEydM', 1009, 'Les accents', 'voiles'),
      v('exRbnlQVdDE', 643, 'La pause', 'pause'),
      v('_PpOj8tHKkY', 809, 'Les allongements', 'allongements'),
      v('VjkPz2ZhB6I', 882, 'Les combinaisons', 'combines'),
      v('1vmzhmTobXc', 1133, 'Les nouvelles combinaisons katakana', 'combines'),
    ],
  },
  {
    seal: '文',
    t: 'La phrase et ses particules',
    x: 'Une particule par vidéo, dans l’ordre de son cours.',
    v: [
      v('WT9YjBUKHtg', 883, 'La grammaire japonaise'),
      v('7J6YxVRJcfA', 809, 'La formation d’une phrase'),
      v('LDevjw4zit0', 709, 'La particule の', 'g503'),
      v('PDBBKpGOUvQ', 720, 'La particule と', 'g512'),
      v('TZ2DVoRiQvo', 440, 'La particule や', 'g512'),
      v('z9dU8wwFEEs', 736, 'La particule は', 'g500'),
      v('3NR_SjnLwCY', 822, 'La particule に', 'g506 g518'),
      v('fSW3YJXm45Q', 697, 'La particule で', 'g519 g521'),
      v('qNL-xeBEKR8', 658, 'La particule へ', 'g522'),
      v('J2l6bz_wqkk', 749, 'La particule を', 'g510'),
      v('eDplMmonDO4', 724, 'Le complément de temps', 'g506'),
      v('5dBWzsla_t8', 478, 'Les particules から et まで', 'g508'),
      v('3wDRCK5c5_8', 1122, 'La particule が'),
      v('_YWoTxOusKw', 563, 'La particule も', 'g509'),
      v('RUHUl6d4Iko', 649, 'La particule より', 'g531'),
      v('WhM9TT9UUUo', 1571, 'Adverbes et particules adverbiales'),
      v('f3Ins4TQGjg', 1281, 'Les particules de fin de phrase', 'g540'),
      v('-llzMDW1S4g', 775, 'La tournure explicative のだ', 'g436'),
      v('O_trUX_Q_3Q', 962, 'Poser une question', 'g505'),
      v('-ML1OqJxCz8', 1364, 'Les démonstratifs こ, そ, あ, ど', 'g504'),
      v('qqTNLCU4Xxk', 1207, 'Les classificateurs numéraux', 'g535'),
      v('knPj8V4arvE', 1028, 'Les connecteurs logiques', 'g538 g400 g401'),
      v('4veZs0wfaJQ', 1818, 'Récapitulatif des particules'),
    ],
  },
  {
    seal: '人',
    t: 'Parler à quelqu’un',
    x: 'Pronoms, さん et ses voisins, politesse.',
    v: [
      v('6-M3diu6YY0', 1480, 'Les spécificités de la langue'),
      v('2oa3zrHyopo', 1920, 'Les pronoms personnels'),
      v('yBlk1HD6sjc', 1275, 'Pluriel et adjectifs possessifs'),
      v('xc4-31UMtNw', 1593, 'Les suffixes honorifiques'),
      v('KRfiLoANB4Q', 1047, 'Le préfixe de politesse お'),
      v('dom-QIbNmHc', 845, 'Bilan sur la grammaire'),
    ],
  },
  {
    seal: '動',
    t: 'Les verbes et leur conjugaison',
    x: 'Série en cours : d’autres vidéos sont annoncées.',
    v: [
      v('FexVr1T_oio', 425, 'Les principaux verbes'),
      v('eKhShWcCoRM', 905, 'La conjugaison japonaise'),
      v('5e6xcpY2-U8', 1476, 'Les trois groupes de verbes', 'groupes'),
      v('yhsDvEfKqoQ', 1083, 'La forme connective', 'nai'),
      v('PGDXY-25PzY', 1656, 'Le négatif des verbes', 'nai'),
      v('pNEIEE-x3TI', 1116, 'La forme nominalisée', 'masu'),
      v('UXmHtUPUN-o', 1305, 'Création de mots composés'),
      v('tthz5f1JccA', 1508, 'Combiner des verbes', 'g438'),
      v('s7iywm8_Je4', 1160, 'Le gérondif des verbes', 'g403'),
      v('7iZ7NzAITjA', 926, 'La forme suspensive', 'te ta'),
      v('B-_Qud-6q-E', 900, 'Le passé des verbes', 'ta nakatta'),
      v('HDN43JTpCHc', 1667, 'Utiliser la forme en て', 'te g523 g437'),
    ],
  },
];
/** His names for the bases of a verb, checked against his answer sheets, and what this app calls them. */
export const TERMS: [name: string, base: string, here: string][] = [
  ['Forme connective', '書[か]か', 'la base de ない : 書[か]かない'],
  ['Forme nominalisée', '書[か]き', 'la base de ます : 書[か]きます, 書[か]きながら'],
  ['Forme suspensive', '書[か]いて', 'la forme en て elle-même'],
];
export const videosOn = (x: string) => COURSE.flatMap((c) => c.v).filter((y) => y.on.includes(x));
export const watchUrl = (x: Video) => 'https://www.youtube.com/watch?v=' + x.id;
