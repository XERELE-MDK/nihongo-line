// Writes mobile/lib/core/generated.dart: the colour themes, look-alike kana and video list of the web app, so that
// both apps share one source. Usage: node tools/build_mobile_data.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { ALIKE, DOUBLES } from '../src/lib/alike.ts';
import { CHANNEL, COURSE, TERMS } from '../src/lib/videos.ts';

// The same cascade as in the browser: base, base at night, then the theme by day and by night.
const css = readFileSync('src/styles/index.css', 'utf8') + readFileSync('src/styles/palettes.css', 'utf8');
const tokens = (selector) => {
  const at = css.indexOf(selector + ' {');
  if (at < 0) throw new Error('Theme not found: ' + selector);
  const body = css.slice(css.indexOf('{', at) + 1, css.indexOf('}', at));
  return Object.fromEntries([...body.matchAll(/--([\w]+):\s*(#[0-9a-fA-F]{3,8});/g)].map(([, k, v]) => [k, v]));
};
const day = tokens("[data-palette='shu']"),
  night = tokens("[data-theme='dark']");
const color = (hex) => {
  let h = hex.slice(1);
  if (h.length < 5) h = [...h].map((c) => c + c).join('');
  return `Color(0x${(h.slice(6) || 'ff') + h.slice(0, 6)})`;
};
const names = Object.keys(day).filter((k) => k !== 'c');
const pal = (t) => `Pal(${names.map((k) => `${k}: ${color(t[k])}`).join(', ')})`;
const palettes = [...readFileSync('src/lib/theme.ts', 'utf8').matchAll(/\['(\w+)', '(.)', '(.+?)'\]/g)].map(
  ([, id, seal, name]) => {
    const own = id === 'shu' ? {} : tokens(`[data-palette='${id}'][data-palette]`),
      dark = id === 'shu' ? {} : tokens(`[data-palette='${id}'][data-theme='dark']`);
    return `  '${id}': (seal: '${seal}', name: '${name}', day: ${pal({ ...day, ...own })}, night: ${pal({ ...day, ...night, ...own, ...dark })}),`;
  },
);
const str = (s) => `'${s.replace(/[\\'$]/g, (c) => '\\' + c)}'`;
const marks = (ms) => `[${ms.map(([i, a = 0, b = 1]) => `(${i}, ${a}, ${b})`).join(', ')}]`;
const alike = Object.entries(ALIKE).map(
  ([script, groups]) =>
    `  '${script}': [\n${groups
      .map((g) => `    (tip: ${str(g.tip)}, signs: [${g.signs.map(([c, m, why]) => `(${str(c)}, ${marks(m)}, ${str(why)})`).join(', ')}]),`)
      .join('\n')}\n  ],`,
);
const course = COURSE.map(
  (c) =>
    `  (seal: ${str(c.seal)}, t: ${str(c.t)}, x: ${str(c.x)}, v: [\n${c.v
      .map((v) => `    Video(${str(v.id)}, ${str(v.t)}, ${v.s}, [${v.on.map(str).join(', ')}]),`)
      .join('\n')}\n  ]),`,
);
const triples = (list) => list.map((x) => `  (${x.map(str).join(', ')}),`).join('\n');
writeFileSync(
  'mobile/lib/core/generated.dart',
  `// Written by tools/build_mobile_data.mjs from the sources of the web app. Do not edit.
// ignore_for_file: lines_longer_than_80_chars
import 'dart:ui';

/// Colours of a theme, by day or by night. The names are those of src/styles/index.css.
class Pal {
  final Color ${names.join(', ')};
  const Pal({${names.map((k) => 'required this.' + k).join(', ')}});
}

const palettes = {
${palettes.join('\n')}
};

/// Kana that readers mix up: stroke number, then where the telling part starts and ends along it.
const alike = <String, List<({String tip, List<(String, List<(int, double, double)>, String)> signs})>>{
${alike.join('\n')}
};
const doubles = [
${triples(DOUBLES)}
];

/// Julien Fontanier's course on YouTube. The app links to it and copies none of it.
class Video {
  final String id, t;
  final int s;
  final List<String> on;
  const Video(this.id, this.t, this.s, this.on);
}

const channel = ${str(CHANNEL)};
const course = [
${course.join('\n')}
];
const terms = [
${triples(TERMS)}
];
`,
);
