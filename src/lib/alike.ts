import type { Script } from './series.ts';

/** The part of a sign to colour: stroke number, then where it starts and ends along the stroke. */
type Mark = [stroke: number, from?: number, to?: number];
export interface Alike {
  /** The one thing to look at. */
  tip: string;
  signs: [sign: string, marks: Mark[], why: string][];
}
/** Signs that readers mix up. The marks point at KanjiVG strokes and were set by looking at each drawing. */
export const ALIKE: Record<Script, Alike[]> = {
  hiragana: [
    {
      tip: 'Regardez comment finit le grand trait.',
      signs: [
        ['ね', [[1, 0.72, 1]], 'Il se noue en boucle, en bas à droite.'],
        ['れ', [[1, 0.72, 1]], 'Il repart vers l’extérieur, comme une vague.'],
        ['わ', [[1, 0.6, 1]], 'Il se referme en gros ventre, sans boucle.'],
      ],
    },
    {
      tip: 'Regardez la fin du trait, en bas à droite.',
      signs: [
        ['ぬ', [[1, 0.8, 1]], 'Une petite boucle, comme dans ね.'],
        ['め', [[1, 0.75, 1]], 'Pas de boucle : le trait s’arrête en courbe.'],
      ],
    },
    {
      tip: 'Regardez la fin du trait, en bas.',
      signs: [
        ['る', [[0, 0.76, 1]], 'Il s’enroule en petite boucle.'],
        ['ろ', [[0, 0.7, 1]], 'Il reste ouvert.'],
      ],
    },
    {
      tip: 'Comptez les barres à droite.',
      signs: [
        ['は', [[1]], 'Une seule barre. Le trait vertical la dépasse vers le haut.'],
        ['ほ', [[1], [2]], 'Deux barres. Le trait vertical part de celle du haut, sans dépasser.'],
      ],
    },
    {
      tip: 'Comptez les barres, puis regardez le côté du ventre.',
      signs: [
        ['さ', [[0]], 'Une barre. Le bas s’arrondit à gauche.'],
        ['き', [[0], [1]], 'Deux barres. Pour le reste, c’est さ.'],
        ['ち', [[1, 0.42, 1]], 'Une barre, et le ventre part à droite, comme un 5.'],
      ],
    },
    {
      tip: 'Cherchez le petit trait isolé.',
      signs: [
        ['あ', [[2]], 'La grande boucle est un trait à part, qui coupe la verticale.'],
        ['お', [[2]], 'Un petit trait flotte en haut à droite. La verticale et la boucle ne font qu’un.'],
      ],
    },
    {
      tip: 'Comparez la longueur des deux traits.',
      signs: [
        ['い', [[0]], 'Le trait de gauche est le plus long. Le signe est large.'],
        ['り', [[1]], 'Le trait de droite descend bien plus bas. Le signe est étroit.'],
      ],
    },
    {
      tip: 'Regardez la moitié gauche.',
      signs: [
        ['た', [[0], [1]], 'Une croix penchée, comme un t.'],
        ['に', [[0]], 'Un seul trait vertical, sans barre.'],
        ['こ', [], 'Rien à gauche : seulement les deux barres.'],
      ],
    },
    {
      tip: 'Regardez où se trouve la boucle.',
      signs: [
        ['ま', [[2, 0.62, 1]], 'La verticale finit par une boucle, en bas.'],
        ['も', [[0, 0.5, 1]], 'La verticale finit en hameçon, ouvert vers le haut.'],
      ],
    },
    {
      tip: 'Regardez ce qui suit le petit trait du haut.',
      signs: [
        ['う', [[1, 0, 0.45]], 'Le trait part tout de suite vers la droite, comme une oreille.'],
        ['ら', [[1, 0, 0.4]], 'Il descend d’abord tout droit, puis tourne, comme un 5.'],
      ],
    },
    {
      tip: 'Un seul trait : tout est dans son sens.',
      signs: [
        ['つ', [[0]], 'Une vague couchée, ouverte à gauche.'],
        ['し', [[0]], 'Un hameçon debout, ouvert en haut.'],
      ],
    },
    {
      tip: 'Un seul angle : regardez où il pointe.',
      signs: [
        ['く', [[0]], 'La pointe est à gauche, comme un bec ouvert.'],
        ['へ', [[0]], 'La pointe est en haut, comme un toit.'],
      ],
    },
  ],
  katakana: [
    {
      tip: 'Regardez comment les deux petits traits s’alignent.',
      signs: [
        ['シ', [[0], [1]], 'Empilés à gauche. Le grand trait part du bas et remonte.'],
        ['ツ', [[0], [1]], 'Côte à côte en haut. Le grand trait part du haut et descend.'],
      ],
    },
    {
      tip: 'Regardez le petit trait, puis d’où part le grand.',
      signs: [
        ['ン', [[0]], 'Petit trait presque couché. Le grand remonte depuis le bas.'],
        ['ソ', [[0]], 'Petit trait presque debout. Le grand descend depuis le haut.'],
        ['リ', [[0]], 'Deux traits bien droits, côte à côte.'],
      ],
    },
    {
      tip: 'Regardez la barre.',
      signs: [
        ['ク', [[1, 0, 0.35]], 'Le haut forme un angle, et l’intérieur reste vide.'],
        ['タ', [[2]], 'C’est un ク avec un petit trait à l’intérieur.'],
        ['ケ', [[1]], 'La barre dépasse à droite, et le pied part du milieu.'],
      ],
    },
    {
      tip: 'Regardez où passe le petit trait.',
      signs: [
        ['ス', [[1]], 'Il part du grand trait et s’en éloigne, comme une jambe.'],
        ['ヌ', [[1]], 'Il traverse le grand trait et forme une croix.'],
      ],
    },
    {
      tip: 'Regardez ce qu’il y a au-dessus et à gauche.',
      signs: [
        ['ウ', [[0], [1]], 'Un trait au sommet, un autre à gauche.'],
        ['ワ', [[0]], 'Le trait de gauche, mais rien au sommet.'],
        ['フ', [[0]], 'Un seul trait, rien d’autre.'],
      ],
    },
    {
      tip: 'Regardez le second trait.',
      signs: [
        ['ア', [[1]], 'Il est long et descend vers la gauche.'],
        ['マ', [[1]], 'Il est court et part vers la droite.'],
      ],
    },
    {
      tip: 'Regardez la barre du bas.',
      signs: [
        ['コ', [[1]], 'Elle s’arrête au coin : une boîte ouverte à gauche.'],
        ['ユ', [[1]], 'Elle dépasse des deux côtés, comme un quai.'],
      ],
    },
    {
      tip: 'Regardez d’où part le pied.',
      signs: [
        ['チ', [[2]], 'Du trait du haut : il traverse la grande barre.'],
        ['テ', [[2]], 'De sous la grande barre. Les deux barres restent libres.'],
      ],
    },
    {
      tip: 'Regardez si la croix est droite.',
      signs: [
        ['ナ', [[0]], 'La barre est à plat : une croix, avec un pied courbé.'],
        ['メ', [[1]], 'Tout est penché : c’est un X.'],
      ],
    },
    {
      tip: 'Comptez les traits de côté.',
      signs: [
        ['オ', [[2]], 'Un seul, à gauche.'],
        ['ホ', [[2], [3]], 'Deux, détachés de la croix.'],
      ],
    },
    {
      tip: 'Regardez le bas du trait vertical.',
      signs: [
        ['セ', [[1, 0.55, 1]], 'Il tourne à angle droit et file à droite.'],
        ['ヤ', [[1]], 'Il descend en biais, sans tourner.'],
      ],
    },
    {
      tip: 'Comptez les traits.',
      signs: [
        ['ル', [[0]], 'Deux traits : il a une jambe de plus à gauche.'],
        ['レ', [[0]], 'Un seul trait.'],
      ],
    },
    {
      tip: 'Regardez la barre du haut.',
      signs: [
        ['ラ', [[0]], 'Elle est courte et détachée du reste.'],
        ['ヲ', [[1]], 'La seconde barre touche le grand trait par l’intérieur.'],
      ],
    },
  ],
};
/** Katakana with a kanji for double. Context decides: katakana come in groups. */
export const DOUBLES: [kana: string, kanji: string, meaning: string][] = [
  ['ロ', '口', 'bouche'],
  ['カ', '力', 'force'],
  ['タ', '夕', 'soir'],
  ['ニ', '二', 'deux'],
  ['ハ', '八', 'huit'],
  ['エ', '工', 'travail'],
  ['ト', '卜', 'divination'],
];
