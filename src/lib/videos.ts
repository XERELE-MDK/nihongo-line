/** Julien Fontanier's free course on YouTube, « Cours de japonais ! ». The app links to it and copies none of it.
 *  Each video is tied to a lesson only where his own exercise sheet or title covers the same point. */
export const CHANNEL = 'https://www.youtube.com/@coursdejaponais';
export interface Video {
  id: string;
  t: string;
  /** Length in seconds. */
  s: number;
  /** Grammar points, verb forms, verb topics, kana rules or series of words it goes with. */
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
      v('qqTNLCU4Xxk', 1207, 'Les classificateurs numéraux', 'g535 compteurs'),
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
  {
    seal: '数',
    t: 'Compter, les dates et l’heure',
    x: 'Les nombres, puis le calendrier.',
    v: [
      v('-a8A0Bf3sxo', 737, 'Les nombres japonais', 'N5-2'),
      v('FZEA66Nj95c', 879, 'Compter jusqu’à 9 999', 'N5-2'),
      v('ZfMI1K0PBQ4', 1201, 'Compter de 10 000 à l’infini', 'N5-2'),
      v('UJ2w0ewAc9A', 419, 'Les nombres purement japonais', 'N5-3'),
      v('NhE45HUldnw', 643, 'Formes alternatives des nombres'),
      v('J8GyusqJ33s', 1099, 'Les unités de mesure', 'N5-36'),
      v('MGaLjOtZ24o', 435, 'Les repères temporels', 'N5-7'),
      v('tIUH1XqPR70', 710, 'Les jours de la semaine', 'N5-7'),
      v('405O5Y32cr0', 635, 'Le numéro des jours', 'N5-8'),
      v('jlpVohuPoeM', 432, 'Les mois de l’année', 'mois'),
      v('OIyXdutT4pg', 871, 'Écrire une date', 'mois N5-8'),
      v('eQ3EiIYqSvQ', 873, 'Lire l’heure', 'heure N5-9'),
    ],
  },
  {
    seal: '語',
    t: 'Le vocabulaire par thème',
    x: 'Une liste de mots par vidéo.',
    v: [
      v('KJak7DtVtwI', 586, 'Les membres de la famille', 'N5-4'),
      v('q7UwqP7Woeo', 1266, 'La famille d’autrui', 'N5-4 N4-1'),
      v('MvaEDg_Hwus', 548, 'Le nom des couleurs', 'N5-15'),
      v('uIV4ZXmMn_8', 361, 'Le corps humain', 'corps N5-29'),
      v('cEM7JyistYI', 483, 'Les vêtements du quotidien', 'N5-16 N4-18'),
      v('JJgiP1OdRH4', 510, 'Les pièces de la maison', 'N5-18 N4-17'),
      v('rSYYeS0xtx4', 403, 'Le matériel domestique', 'N5-19'),
      v('ApZRbILoczM', 700, 'Les appareils électroménagers', 'electro'),
      v('TAIFxpVwhIU', 415, 'Les produits d’hygiène', 'hygiene'),
      v('yLB9AzPSFiM', 516, 'Les aliments de base', 'N5-11 aliments'),
      v('bwJMQvUUq1E', 455, 'Les fruits du monde', 'fruits'),
      v('BPBniJfgPbg', 626, 'Les légumes du potager', 'legumes'),
      v('kvSUhd9sWKA', 484, 'Les animaux domestiques', 'N5-31 animaux'),
      v('OjCaMRDPESU', 527, 'Les animaux sauvages', 'animaux'),
      v('ladwZIoeYJg', 606, 'Les insectes et les reptiles', 'animaux'),
      v('ks82dzOcmb8', 386, 'Les repères spatiaux', 'N5-21'),
      v('hKKyDpSZ4HA', 431, 'Les bâtiments de la ville', 'N5-20 N4-11'),
      v('VHgR4HCpCLk', 461, 'Les moyens de transport', 'N5-22 N4-10'),
      v('l7T0cqOlcLk', 746, 'Le nom des pays', 'pays'),
      v('JZitBZluUJw', 512, 'La carte du Japon'),
      v('u2HeVB4JMko', 373, 'Les instruments de musique', 'N5-35'),
      v('pwZxyJ_j1O4', 618, 'Les Jeux olympiques', 'N4-19'),
      v('1xRwN6eYuAY', 601, 'Les vacances à la plage'),
      v('glpbqc4MAS4', 560, 'La Saint-Valentin'),
      v('gACmB1-rBa8', 646, 'Les monstres d’Halloween'),
      v('oNK2cgwD004', 814, 'Le réveillon de Noël'),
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
