//! Lessons, words and kanji bundled with the app: series of cards, the next one to study, and the dictionary.
use serde_json::{json, Value};
use std::collections::{BTreeMap, HashMap, HashSet};

pub const LEVELS: [&str; 5] = ["N5", "N4", "N3", "N2", "N1"];
const DECK: usize = 12;
const RADICALS: usize = 120;

pub struct Word {
    pub jp: String,
    pub kana: String,
    pub ro: String,
    pub fr: String,
    pub l: i64,
    pub a: String,
    pub en: bool,
    pub extra: bool,
    pub key: String,
    /// Meanings one by one, to keep near-synonyms out of the wrong answers.
    pub senses: Vec<String>,
}
pub struct Kana {
    pub c: String,
    pub ro: String,
    pub x: Option<Value>,
}
pub struct Expr {
    pub key: String,
    pub jp: String,
    pub kana: String,
    pub ro: String,
    pub fr: String,
    pub l: i64,
    pub sit: String,
    pub theme: String,
}
pub struct Kanji {
    pub c: String,
    pub l: i64,
    pub fr: String,
    pub own: Vec<String>,
    pub w: Vec<usize>,
    pub strokes: usize,
}
pub struct Grammar {
    pub id: String,
    pub l: i64,
    pub x: String,
    /// Sentence, meaning, wrong answers.
    pub e: Vec<(String, String, Vec<String>)>,
}
pub struct Station {
    pub fr: String,
    pub jp: String,
    pub c: Vec<usize>,
    pub w: Vec<usize>,
    pub k: Vec<String>,
    pub g: Vec<String>,
}
pub struct Theme {
    pub id: String,
    pub l: i64,
    pub p: Vec<Expr>,
}
pub struct Radical {
    pub key: String,
    pub fr: String,
    pub json: Value,
}
#[derive(Default)]
pub struct Content {
    pub words: Vec<Word>,
    pub kana: Vec<Kana>,
    pub grammar: Vec<Grammar>,
    pub themes: Vec<Theme>,
    pub kanji: BTreeMap<String, Kanji>,
    pub lines: HashMap<String, Vec<Station>>,
    pub decks: Vec<Value>,
    pub radicals: Vec<Radical>,
    pub exams: Value,
    audio: HashSet<String>,
    word_index: Vec<(String, String)>,
    expr_index: Vec<(String, String)>,
}

fn is_kanji(c: char) -> bool {
    ('一'..='龯').contains(&c) || "々〆ヶ".contains(c)
}
/// Furigana notation without the furigana: 漢字[かんじ] gives 漢字.
pub fn plain(s: &str) -> String {
    let mut o = String::new();
    let mut inside = false;
    for c in s.replace("<u>", "").replace("</u>", "").chars() {
        match c {
            '[' => inside = true,
            ']' => inside = false,
            '*' => {}
            _ if !inside => o.push(c),
            _ => {}
        }
    }
    o
}
/// Furigana notation read aloud: 漢字[かんじ] gives かんじ.
pub fn readings(s: &str) -> String {
    let mut o: Vec<char> = vec![];
    let mut it = s.chars();
    while let Some(c) = it.next() {
        if c != '[' {
            o.push(c);
            continue;
        }
        let mut only_month = false;
        let mut n = 0;
        while let Some(&p) = o.last() {
            // 三か月[さんかげつ]: か belongs to the word when 月 carries the reading.
            if !(is_kanji(p) || (p == 'か' && only_month)) {
                break;
            }
            only_month = n == 0 && p == '月';
            n += 1;
            o.pop();
        }
        o.extend(it.by_ref().take_while(|&c| c != ']'));
    }
    o.into_iter().collect()
}

fn s(v: &Value) -> String {
    v.as_str().unwrap_or_default().to_string()
}
fn strs(v: &Value) -> Vec<String> {
    v.as_array().map(|a| a.iter().map(s).collect()).unwrap_or_default()
}
fn nums(v: &Value) -> Vec<usize> {
    v.as_array().map(|a| a.iter().filter_map(|x| x.as_u64().map(|n| n as usize)).collect()).unwrap_or_default()
}
fn list(v: &Value) -> &[Value] {
    v.as_array().map(Vec::as_slice).unwrap_or_default()
}
/// '0-2,7' as a list of stroke indexes.
pub fn strokes_of(s: &str) -> Vec<usize> {
    s.split(',')
        .filter(|x| !x.is_empty())
        .flat_map(|x| {
            let mut p = x.split('-').filter_map(|n| n.parse::<usize>().ok());
            let a = p.next().unwrap_or(0);
            a..=p.next().unwrap_or(a)
        })
        .collect()
}
/// Letters without accents, in lower case.
fn fold(s: &str) -> String {
    s.chars()
        .flat_map(char::to_lowercase)
        .flat_map(|c| {
            let r = match c {
                'à' | 'â' | 'ä' | 'á' | 'ā' => "a",
                'é' | 'è' | 'ê' | 'ë' | 'ē' => "e",
                'î' | 'ï' | 'í' | 'ī' => "i",
                'ô' | 'ö' | 'ó' | 'ō' => "o",
                'û' | 'ü' | 'ù' | 'ú' | 'ū' => "u",
                'ç' => "c",
                'ñ' => "n",
                _ => "",
            };
            if r.is_empty() { vec![c] } else { r.chars().collect::<Vec<_>>() }
        })
        .collect()
}
fn letters(s: &str) -> String {
    fold(s).chars().filter(char::is_ascii_alphanumeric).collect()
}
/// Words of a text between single spaces.
fn words(s: &str) -> String {
    let t: String = fold(s).chars().map(|c| if c.is_ascii_alphanumeric() { c } else { ' ' }).collect();
    t.split_whitespace().collect::<Vec<_>>().join(" ")
}
/// Long vowels are written many ways in romaji: ou, oo and ō all match.
fn short(s: &str) -> String {
    s.replace("ou", "o").replace("oo", "o").replace("uu", "u")
}
/// « (mon) épouse, femme » gives « épouse ».
pub fn first_meaning(fr: &str) -> String {
    let mut depth = 0;
    let t: String = fr
        .chars()
        .filter(|&c| {
            if c == '(' {
                depth += 1;
            }
            let keep = depth == 0;
            if c == ')' && depth > 0 {
                depth -= 1;
            }
            keep
        })
        .collect();
    t.split([',', ';']).next().unwrap_or_default().trim().to_string()
}

impl Content {
    pub fn load(files: &HashMap<String, Vec<u8>>) -> Result<Content, String> {
        let get = |n: &str| -> Result<Value, String> {
            let b = files.get(n).ok_or(format!("Contenu introuvable : {n}"))?;
            serde_json::from_slice(b).map_err(|e| format!("Contenu illisible : {n} ({e})"))
        };
        let (core, kanji, guide) = (get("core")?, get("kanji")?, get("guide")?);
        let mut c = Content { exams: get("exams")?, audio: strs(&get("audio")?).into_iter().collect(), ..Default::default() };
        for w in list(&core["words"]) {
            let (jp, kana) = (s(&w[1]), s(&w[2]));
            // Words whose spelling was put right: their cards keep the name they were studied under.
            let key = match (jp.as_str(), kana.as_str()) {
                ("下がる", "さがる") => "下る|さがる".to_string(),
                ("落ちる", "おちる") => "落る|おちる".to_string(),
                ("固い", "かたい") => "堅|かたい".to_string(),
                _ => format!("{jp}|{kana}"),
            };
            c.words.push(Word {
                ro: s(&w[3]), fr: s(&w[4]), l: w[5].as_i64().unwrap_or(0), a: s(&w[6]),
                en: w[7].as_i64().unwrap_or(0) != 0, extra: w[8].as_i64().unwrap_or(0) != 0,
                key: format!("w:{key}"), jp, kana, senses: senses(w[4].as_str().unwrap_or_default()),
            });
        }
        for k in list(&core["kana"]) {
            c.kana.push(Kana { c: s(&k[0]), ro: s(&k[1]), x: k.get(4).filter(|x| x.is_array()).cloned() });
        }
        for g in list(&core["grammar"]) {
            c.grammar.push(Grammar {
                id: s(&g["id"]), l: g["l"].as_i64().unwrap_or(0), x: s(&g["x"]),
                e: list(&g["e"]).iter().map(|e| (s(&e["j"]), s(&e["f"]), strs(&e["d"]))).collect(),
            });
        }
        for t in list(&core["themes"]) {
            let l = t["l"].as_i64().unwrap_or(0);
            let p = list(&t["p"]).iter().map(|p| {
                let j = s(&p["j"]);
                Expr {
                    key: format!("e:{}", plain(&j)), jp: plain(&j), kana: readings(&j), ro: s(&p["r"]), fr: s(&p["f"]), l,
                    sit: s(&p["sit"]), theme: s(&t["fr"]),
                }
            });
            c.themes.push(Theme { id: s(&t["id"]), l, p: p.collect() });
        }
        for (k, st) in core["lines"].as_object().ok_or("lines")? {
            c.lines.insert(k.clone(), list(st).iter().map(|x| Station {
                fr: s(&x["fr"]), jp: s(&x["jp"]),
                c: nums(&x["c"]), w: nums(&x["w"]), k: strs(&x["k"]), g: strs(&x["g"]),
            }).collect());
        }
        for (k, v) in kanji.as_object().ok_or("kanji")? {
            let own = strs(&v["on"]).into_iter().chain(strs(&v["kun"]))
                .map(|r| r.replace('-', "").split('.').next().unwrap_or_default().to_string()).collect();
            c.kanji.insert(k.clone(), Kanji {
                c: k.clone(), l: v["l"].as_i64().unwrap_or(0), fr: meaning(&s(&v["fr"])), own,
                w: nums(&v["w"]), strokes: list(&v["s"]).len(),
            });
        }
        c.decks = list(&core["decks"]).to_vec();
        c.radicals = radicals(&c, &guide);
        c.word_index = c.words.iter().map(|w| (letters(&w.ro), format!(" {} ", words(&w.fr)))).collect();
        c.expr_index = c.exprs().map(|x| (short(&letters(&x.ro)), format!(" {}", words(&plain(&format!("{} {} {}", x.fr, x.sit, x.theme)))))).collect();
        Ok(c)
    }
    pub fn exprs(&self) -> impl Iterator<Item = &Expr> {
        self.themes.iter().flat_map(|t| t.p.iter())
    }
    pub fn line(&self, l: &str) -> &[Station] {
        self.lines.get(l).map(Vec::as_slice).unwrap_or_default()
    }
    pub fn has_audio(&self, a: &str) -> bool {
        self.audio.contains(a)
    }
    /// Series of words of a level: the stations of its line, then the themes beyond the JLPT lists.
    pub fn word_decks(&self, l: &str) -> Vec<Value> {
        let themed = l == "N5" || l == "N4";
        let mut from = 1;
        let mut out = vec![];
        for (i, st) in self.line(l).iter().enumerate().filter(|(_, st)| !st.w.is_empty()) {
            let fr = if themed { st.fr.clone() } else { format!("Mots {} à {}", from, from + st.w.len() - 1) };
            from += st.w.len();
            let seal = st.jp.chars().find(|c| self.kanji.contains_key(&c.to_string())).or(st.jp.chars().next());
            out.push(json!({"id": format!("{l}-{}", i + 1), "fr": fr, "jp": st.jp, "c": seal.map(String::from), "w": st.w}));
        }
        for d in self.decks.iter().filter(|d| format!("N{}", d["l"]) == l) {
            out.push(json!({"id": d["id"], "fr": d["fr"], "jp": d["jp"], "c": d["c"], "w": d["w"], "extra": true}));
        }
        out
    }
    /// A dozen kanji at a time, in the order of the stations.
    pub fn kanji_decks(&self, l: &str) -> Vec<Vec<&str>> {
        let all: Vec<&str> = self.line(l).iter().flat_map(|s| s.k.iter().map(String::as_str)).collect();
        all.chunks(DECK).map(<[&str]>::to_vec).collect()
    }
    /// Everything the screens list, computed once.
    pub fn catalog(&self) -> Value {
        let per = |f: &dyn Fn(&str) -> Value| LEVELS.iter().map(|l| (l.to_string(), f(l))).collect::<serde_json::Map<_, _>>();
        json!({
            "words": per(&|l| json!(self.word_decks(l))),
            "kanji": per(&|l| json!(self.kanji_decks(l))),
            "radicals": self.radicals.iter().map(|r| &r.json).collect::<Vec<_>>(),
            "kanjiFr": self.kanji.iter().map(|(c, k)| (c.clone(), json!(k.fr))).collect::<serde_json::Map<_, _>>(),
        })
    }
    /// The next series of a kind and its first step still to do: one already begun first.
    pub fn next(&self, kind: &str, of: &str, level: &str, done: &HashSet<String>) -> Value {
        let steps = |k: &str| (1..=3).filter(|n| done.contains(&format!("{k}/{n}"))).count();
        let ids: Vec<(String, String)> = match kind {
            "expr" => {
                let lv = level.chars().nth(1).and_then(|c| c.to_digit(10)).unwrap_or(5) as i64;
                let rank = |t: &Theme| (if t.l <= lv { 0 } else { 10 }) + (5 - t.l);
                let mut ts: Vec<&Theme> = self.themes.iter().collect();
                ts.sort_by_key(|t| (steps(&format!("E-{}", t.id)) == 0, rank(t)));
                ts.iter().map(|t| (t.id.clone(), format!("E-{}", t.id))).collect()
            }
            "kanji" => (1..=self.kanji_decks(of).len()).map(|n| (format!("{of}-{n}"), format!("C-{of}-{n}"))).collect(),
            "words" => self.word_decks(of).iter().map(|d| (s(&d["id"]), format!("W-{}", s(&d["id"])))).collect(),
            "radicals" => (1..=self.radicals.len().div_ceil(DECK)).map(|n| (n.to_string(), format!("R-{n}"))).collect(),
            "kana" => self.line("K").iter().enumerate().filter(|(_, d)| (d.jp == "カタカナ") == (of == "katakana"))
                .map(|(i, _)| (format!("K-{}", i + 1), format!("A-K-{}", i + 1))).collect(),
            _ => vec![],
        };
        let left: Vec<_> = ids.iter().filter(|(_, k)| steps(k) < 3).collect();
        let begun = left.iter().find(|(_, k)| kind != "radicals" && steps(k) > 0);
        match begun.or(left.first()) {
            Some((id, k)) => json!({"id": id, "step": (1..=3).find(|n| !done.contains(&format!("{k}/{n}")))}),
            None => Value::Null,
        }
    }
    /// The easiest word written with this kana, where it keeps its own sound: word, romaji, meaning, voice.
    pub fn word_with(&self, c: &str) -> Value {
        if let Some(x) = self.kana.iter().find(|k| k.c == c).and_then(|k| k.x.clone()) {
            return x;
        }
        let small = "ゃゅょぁぃぅぇぉャュョァィゥェォ";
        self.words
            .iter()
            .filter(|w| {
                !w.en && self.has_audio(&w.a)
                    && w.kana.find(c).is_some_and(|at| !w.kana[at + c.len()..].chars().next().is_some_and(|n| small.contains(n)))
            })
            .min_by_key(|w| (-w.l, w.kana.chars().count()))
            .map_or(Value::Null, |w| json!([w.kana, w.ro, first_meaning(&w.fr), w.a]))
    }
    /// The word a kanji is read in: a recorded one first, then one where the kanji keeps a reading of its own.
    pub fn word_for(&self, c: &str) -> Option<usize> {
        let k = self.kanji.get(c)?;
        let score = |i: usize| {
            let w = &self.words[i];
            self.has_audio(&w.a) as i32 * 2 + k.own.iter().any(|r| w.kana.contains(r.as_str())) as i32
        };
        k.w.iter().copied().reduce(|a, b| if score(a) >= score(b) { a } else { b })
    }
    pub fn search(&self, q: &str) -> Value {
        let t = q.trim();
        if t.chars().any(|c| ('぀'..='ヿ').contains(&c) || ('一'..='龯').contains(&c)) {
            let mut ws: Vec<usize> = (0..self.words.len()).filter(|&i| self.words[i].jp.contains(t) || self.words[i].kana.contains(t)).collect();
            ws.sort_by_key(|&i| self.words[i].jp.chars().count());
            ws.truncate(60);
            let mut seen = HashSet::new();
            let ks: Vec<String> = t.chars().filter(|c| seen.insert(*c)).map(String::from).filter(|c| self.kanji.contains_key(c)).collect();
            let xs: Vec<&str> = self.exprs().filter(|x| x.jp.contains(t) || x.kana.contains(t)).take(5).map(|x| x.key.as_str()).collect();
            return json!({"exprs": xs, "words": ws, "kanji": ks});
        }
        let f = words(t);
        let r = short(&f.replace(' ', ""));
        if f.is_empty() {
            return json!({"exprs": [], "words": [], "kanji": []});
        }
        let mut xs: Vec<(u8, &str)> = vec![];
        if f.chars().count() > 1 {
            for (x, (ro, fr)) in self.exprs().zip(&self.expr_index) {
                let m = fold(&x.fr);
                let n = if ro.starts_with(&r) || m.starts_with(&f) { 0 }
                    else if m.contains(&f) || (f.len() > 3 && letters(&x.fr).contains(&letters(&f))) { 1 }
                    else if fr.contains(&format!(" {f}")) { 2 }
                    else if r.len() > 3 && ro.contains(&r) { 3 }
                    else { 9 };
                if n < 9 {
                    xs.push((n, &x.key));
                }
            }
            xs.sort_by_key(|x| x.0);
        }
        let mut ws: Vec<(u8, i64, usize)> = vec![];
        for (i, (ro, fr)) in self.word_index.iter().enumerate() {
            let n = if *ro == r || *ro == f { 0 }
                else if fr.starts_with(&format!(" {f} ")) { 1 }
                else if fr.contains(&format!(" {f} ")) { 2 }
                else if ro.starts_with(&r) { 3 }
                else if fr.contains(&format!(" {f}")) { 4 }
                else { 9 };
            if n < 9 {
                ws.push((n, -self.words[i].l, i));
            }
        }
        ws.sort();
        json!({
            "exprs": xs.iter().take(5).map(|x| x.1).collect::<Vec<_>>(),
            "words": ws.iter().take(60).map(|x| x.2).collect::<Vec<_>>(),
            "kanji": [],
        })
    }
}
fn senses(fr: &str) -> Vec<String> {
    let mut depth = false;
    let t: String = fr.chars().filter(|&c| {
        if c == '(' { depth = true; }
        let keep = !depth;
        if c == ')' { depth = false; }
        keep
    }).collect();
    t.split([',', ';']).map(|s| s.trim().to_string()).collect()
}
/// KANJIDIC lists radical numbers among the meanings: « deux, radical deux (no. 2) ».
fn meaning(fr: &str) -> String {
    let odd = |m: &str| {
        let m = m.to_lowercase();
        m.contains("radical") && m.ends_with(')') && m.rfind("(no").is_some_and(|i| m[i + 3..m.len() - 1].trim_start_matches('.').trim().chars().all(|c| c.is_ascii_digit()))
    };
    let kept: Vec<&str> = fr.split(", ").filter(|m| !odd(m)).collect();
    if kept.is_empty() { fr.to_string() } else { kept.join(", ") }
}
/// The shapes most kanji share, in decks of twelve. Rarer ones are easier learnt with their own kanji.
fn radicals(c: &Content, guide: &Value) -> Vec<Radical> {
    let mut by: Vec<((i64, String), Vec<&Kanji>)> = vec![];
    let mut at: HashMap<(i64, String), usize> = HashMap::new();
    for k in LEVELS.iter().flat_map(|l| c.line(l)).flat_map(|s| s.k.iter()).filter_map(|k| c.kanji.get(k)) {
        let g = &guide["kanji"][&k.c];
        let id = (g[0].as_i64().unwrap_or(0), s(&g[1]));
        if id.1.is_empty() {
            continue;
        }
        let i = *at.entry(id.clone()).or_insert_with(|| {
            by.push((id, vec![]));
            by.len() - 1
        });
        by[i].1.push(k);
    }
    by.sort_by(|a, b| b.1.len().cmp(&a.1.len()).then(a.0 .0.cmp(&b.0 .0)));
    by.truncate(RADICALS);
    let strokes = |k: &Kanji| strokes_of(guide["kanji"][&k.c][2].as_str().unwrap_or_default());
    by.iter()
        .enumerate()
        .filter_map(|(i, ((n, shape), ks))| {
            let r = list(&guide["rad"]).iter().find(|r| r["n"].as_i64() == Some(*n))?;
            let own = list(&r["s"]).iter().find(|x| x[0].as_str() == Some(shape))?;
            // Drawn from the kanji made of the radical alone when there is one: 口 is small and low in 右.
            let from = ks.iter().find(|k| strokes(k).len() == k.strokes).unwrap_or(&ks[0]);
            let key = format!("r:{n}:{shape}");
            Some(Radical {
                json: json!({
                    "key": key, "n": n, "c": shape, "fr": r["fr"], "name": own[1], "a": own[2], "l": ks[0].l, "from": from.c,
                    "s": strokes(from), "ks": ks.iter().map(|k| &k.c).collect::<Vec<_>>(), "deck": i / DECK + 1,
                }),
                fr: s(&r["fr"]),
                key,
            })
        })
        .collect()
}
