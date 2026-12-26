//! Lessons, practice sessions and mock exams: which questions to ask, and the wrong answers beside the right one.
use crate::content::{Content, Expr, Grammar, Kanji, Radical, Station, Word};
use serde_json::{json, Value};
use std::collections::BTreeSet;

/// xorshift64*, enough to shuffle cards.
pub struct Rng(u64);
impl Rng {
    pub fn new(seed: u64) -> Rng {
        Rng(seed ^ 0x9E37_79B9_7F4A_7C15 | 1)
    }
    pub fn next(&mut self) -> u64 {
        self.0 ^= self.0 >> 12;
        self.0 ^= self.0 << 25;
        self.0 ^= self.0 >> 27;
        self.0.wrapping_mul(0x2545_F491_4F6C_DD1D)
    }
    fn below(&mut self, n: usize) -> usize {
        ((self.next() >> 33) % n.max(1) as u64) as usize
    }
    pub fn shuffle<T>(&mut self, a: &mut [T]) {
        for i in (1..a.len()).rev() {
            let j = self.below(i + 1);
            a.swap(i, j);
        }
    }
    fn sample<T>(&mut self, mut a: Vec<T>, n: usize) -> Vec<T> {
        self.shuffle(&mut a);
        a.truncate(n);
        a
    }
}
pub struct Quiz<'a> {
    pub c: &'a Content,
    pub rng: &'a mut Rng,
    /// Readings are typed rather than chosen.
    pub typing: bool,
}
/// The marked part of an example: 本*を*読む gives を.
fn gap(j: &str) -> String {
    j.split('*').nth(1).unwrap_or_default().to_string()
}
impl Quiz<'_> {
    fn ask(&mut self, key: &str, m: &str, a: String, wrong: Vec<String>) -> Value {
        let mut o = wrong;
        o.insert(0, a.clone());
        self.rng.shuffle(&mut o);
        json!({"t": "q", "key": key, "m": m, "a": a, "o": o})
    }
    /// Wrong answers from the same level, never a near-synonym of the right one.
    fn others(&mut self, w: &Word, f: fn(&Word) -> &String) -> Vec<String> {
        let pool: Vec<&Word> = self.c.words.iter()
            .filter(|x| x.l == w.l && x.key != w.key && f(x) != f(w) && !x.en && !x.senses.iter().any(|s| w.senses.contains(s)))
            .collect();
        let mut out: Vec<String> = vec![];
        for x in self.rng.sample(pool, 60) {
            if out.len() < 3 && !out.contains(f(x)) {
                out.push(f(x).clone());
            }
        }
        out
    }
    fn word(&mut self, w: &Word, m: &str) -> Value {
        if m == "read" && self.typing {
            return json!({"t": "q", "key": w.key, "m": "type"});
        }
        let f: fn(&Word) -> &String = if m == "read" { |x| &x.kana } else { |x| &x.fr };
        let wrong = self.others(w, f);
        self.ask(&w.key, m, f(w).clone(), wrong)
    }
    fn modes(w: &Word) -> &'static [&'static str] {
        if w.jp != w.kana { &["fr", "listen", "read"] } else { &["fr", "listen"] }
    }
    fn kana(&mut self, i: usize, hear: bool) -> Value {
        let c = self.c;
        let k = &c.kana[i];
        let kata = |s: &str| s.chars().next().is_some_and(|c| c >= '゠');
        let pool: Vec<_> = c.kana.iter().filter(|x| x.ro != k.ro && x.c.chars().count() == k.c.chars().count() && kata(&x.c) == kata(&k.c)).collect();
        let wrong = self.rng.sample(pool, 3).iter().map(|x| if hear { x.c.clone() } else { x.ro.clone() }).collect();
        self.ask(&format!("a:{}", k.c), if hear { "hear" } else { "kana" }, if hear { k.c.clone() } else { k.ro.clone() }, wrong)
    }
    fn distinct(&mut self, all: BTreeSet<&str>) -> Vec<String> {
        self.rng.sample(all.into_iter().collect(), 3).into_iter().map(String::from).collect()
    }
    fn kanji(&mut self, k: &Kanji) -> Value {
        let pool = self.c.kanji.values().filter(|x| x.l == k.l && x.fr != k.fr).map(|x| x.fr.as_str()).collect();
        let wrong = self.distinct(pool);
        self.ask(&format!("k:{}", k.c), "kfr", k.fr.clone(), wrong)
    }
    fn radical(&mut self, r: &Radical) -> Value {
        let mine: Vec<&str> = r.fr.split(", ").collect();
        let pool = self.c.radicals.iter().map(|x| x.fr.as_str()).filter(|f| !f.split(", ").any(|s| mine.contains(&s))).collect();
        let wrong = self.distinct(pool);
        self.ask(&r.key, "rfr", r.fr.clone(), wrong)
    }
    fn grammar(&mut self, g: &Grammar, e: usize) -> Value {
        let (j, _, d) = &g.e[e];
        let mut q = self.ask(&format!("g:{}", g.id), "cloze", gap(j), d.clone());
        q["e"] = json!(e);
        q
    }
    /// An expression is asked by meaning, against others of its own level.
    fn expr(&mut self, x: &Expr, n: usize) -> Value {
        let pool = self.c.themes.iter().filter(|t| t.l == x.l).flat_map(|t| t.p.iter()).map(|p| p.fr.as_str()).filter(|f| *f != x.fr).collect();
        let wrong = self.distinct(pool);
        self.ask(&x.key, if n % 2 == 1 { "listen" } else { "fr" }, x.fr.clone(), wrong)
    }
    /// One question about any studied item; `n` varies the form.
    pub fn any(&mut self, key: &str, n: usize) -> Option<Value> {
        let c = self.c;
        Some(match key.split_at_checked(2)? {
            ("e:", _) => self.expr(c.exprs().find(|x| x.key == key)?, n),
            ("a:", k) => self.kana(c.kana.iter().position(|x| x.c == k)?, n % 2 == 1),
            ("k:", k) => self.kanji(c.kanji.get(k)?),
            ("r:", _) => self.radical(c.radicals.iter().find(|x| x.key == key)?),
            ("g:", k) => {
                let g = c.grammar.iter().find(|g| g.id == k)?;
                let e = self.rng.below(g.e.len());
                self.grammar(g, e)
            }
            ("w:", _) => {
                let w = c.words.iter().find(|w| w.key == key)?;
                let m = Self::modes(w);
                self.word(w, m[m.len() - 1 - n % m.len()])
            }
            _ => return None,
        })
    }
    /// Turns a part of a station into an ordered list of steps: discover a few, then practise them.
    pub fn plan(&mut self, st: &Station, part: &str) -> Vec<Value> {
        let c = self.c;
        let mut out = vec![];
        match part {
            "w" => {
                for (n, g) in st.w.chunks(5).enumerate() {
                    out.extend(g.iter().map(|&i| json!({"t": "word", "key": c.words[i].key})));
                    let mut q: Vec<Value> = g.iter().enumerate().map(|(j, &i)| {
                        let m = Self::modes(&c.words[i]);
                        self.word(&c.words[i], m[(n * 5 + j) % m.len()])
                    }).collect();
                    self.rng.shuffle(&mut q);
                    out.extend(q);
                }
            }
            "a" => {
                for g in st.c.chunks(5) {
                    out.extend(g.iter().map(|&i| json!({"t": "kana", "key": format!("a:{}", c.kana[i].c)})));
                    let order = self.rng.sample(g.to_vec(), 5);
                    out.extend(order.iter().enumerate().map(|(j, &i)| self.kana(i, j % 2 == 0)));
                }
            }
            "k" => {
                for k in &st.k {
                    out.push(json!({"t": "kanji", "key": format!("k:{k}")}));
                    out.push(json!({"t": "trace", "key": format!("k:{k}")}));
                }
                let ks = self.rng.sample(st.k.clone(), st.k.len());
                out.extend(ks.iter().filter_map(|k| c.kanji.get(k)).map(|k| self.kanji(k)));
            }
            "g" => {
                if let Some(g) = st.g.first().and_then(|id| c.grammar.iter().find(|g| g.id == *id)) {
                    out.push(json!({"t": "grammar", "key": format!("g:{}", g.id)}));
                    out.extend((0..g.e.len()).map(|e| self.grammar(g, e)));
                }
            }
            _ => {}
        }
        out
    }

    // ---------- mock exams
    fn fix(&mut self, mut q: Value, o: Vec<String>) -> Value {
        q["a"] = json!(o[0]);
        let mut o = o;
        self.rng.shuffle(&mut o);
        q["o"] = json!(o);
        q
    }
    pub fn questions(&mut self, lv: &str, kind: &str, n: usize) -> Vec<Value> {
        let c = self.c;
        let strs = |v: &Value| v.as_array().map(|a| a.iter().filter_map(|x| x.as_str().map(String::from)).collect::<Vec<_>>()).unwrap_or_default();
        if kind == "gram" {
            let pool: Vec<&Grammar> = c.grammar.iter().filter(|g| format!("N{}", g.l) == lv).collect();
            return self.rng.sample(pool, n).into_iter().map(|g| {
                let (j, f, d) = &g.e[self.rng.below(g.e.len())];
                let mut o = vec![gap(j)];
                o.extend(d.clone());
                self.fix(json!({"k": "gram", "j": j, "f": f, "why": g.x}), o)
            }).collect();
        }
        let bank: Vec<&Value> = c.exams[lv][kind].as_array().map(|a| a.iter().collect()).unwrap_or_default();
        let picked = self.rng.sample(bank, n);
        let mut out = vec![];
        for q in picked {
            match kind {
                "star" => {
                    let p = strs(&q["p"]);
                    let mut o = p[1..5].to_vec();
                    self.rng.shuffle(&mut o);
                    out.push(json!({"k": "star", "p": p, "f": q["f"], "o": o, "a": p[3]}));
                }
                "task" | "point" | "say" | "quick" => {
                    let plain = kind == "say" || kind == "quick";
                    let i = q["c"].as_u64().unwrap_or(0) as usize;
                    out.push(json!({
                        "k": kind, "au": q["a"], "n": q["n"], "d": q["d"], "f": q["f"], "lines": q["o"],
                        "o": if plain { json!(["1", "2", "3"]) } else { q["o"].clone() },
                        "a": if plain { json!((i + 1).to_string()) } else { q["o"][i].clone() },
                    }));
                }
                _ if kind == "cloze" || kind.starts_with("read") => {
                    for (i, x) in q["q"].as_array().into_iter().flatten().enumerate() {
                        let k = if kind == "cloze" { "cloze" } else { "read" };
                        out.push(self.fix(json!({"k": k, "text": q["j"], "title": q["t"], "tf": q["f"], "q": x["q"], "n": i + 1, "f": x["f"]}), strs(&x["o"])));
                    }
                }
                _ => out.push(self.fix(json!({"k": kind, "q": q["q"], "f": q["f"], "x": q["x"]}), strs(&q["o"]))),
            }
        }
        out
    }
    /// N3 to N1 have vocabulary only, so their test is built from the word list.
    pub fn vocab(&mut self, lv: &str, n: usize) -> Vec<Value> {
        let c = self.c;
        let pool: Vec<&Word> = c.words.iter().filter(|w| format!("N{}", w.l) == lv && !w.en && !w.extra).collect();
        let pick = self.rng.sample(pool.iter().copied().filter(|w| w.jp != w.kana).collect(), n);
        pick.into_iter().enumerate().map(|(i, w)| {
            let reading = i % 2 == 1;
            let f: fn(&Word) -> &String = if reading { |x| &x.kana } else { |x| &x.fr };
            let len = |x: &Word| f(x).chars().count() as i64;
            let mut near = self.rng.sample(pool.clone(), 200);
            near.retain(|x| f(x) != f(w));
            near.sort_by_key(|x| (len(x) - len(w)).abs());
            let mut o = vec![f(w).clone()];
            for x in near {
                if o.len() < 4 && !o.contains(f(x)) {
                    o.push(f(x).clone());
                }
            }
            self.fix(json!({"k": "voc", "q": w.jp, "jp": reading, "f": format!("{} : {}", w.kana, w.fr)}), o)
        }).collect()
    }
}
