//! Romaji typed on an ordinary keyboard, turned into kana and compared leniently with a reading. Same results as src/lib/kana.ts.
use std::collections::HashMap;
use std::sync::OnceLock;

fn table() -> &'static HashMap<String, String> {
    static T: OnceLock<HashMap<String, String>> = OnceLock::new();
    T.get_or_init(|| {
        let mut t = HashMap::new();
        for (c, k) in [
            ("", "あいうえお"), ("k", "かきくけこ"), ("g", "がぎぐげご"), ("s", "さしすせそ"), ("z", "ざじずぜぞ"),
            ("t", "たちつてと"), ("d", "だぢづでど"), ("n", "なにぬねの"), ("h", "はひふへほ"), ("b", "ばびぶべぼ"),
            ("p", "ぱぴぷぺぽ"), ("m", "まみむめも"), ("y", "や　ゆ　よ"), ("r", "らりるれろ"), ("w", "わ　　　を"),
            ("x", "ぁぃぅぇぉ"),
        ] {
            for (v, k) in "aiueo".chars().zip(k.chars()) {
                if k != '　' {
                    t.insert(format!("{c}{v}"), k.to_string());
                }
            }
        }
        for (c, k) in [
            ("ky", 'き'), ("gy", 'ぎ'), ("sy", 'し'), ("sh", 'し'), ("zy", 'じ'), ("jy", 'じ'), ("j", 'じ'), ("ty", 'ち'),
            ("ch", 'ち'), ("cy", 'ち'), ("dy", 'ぢ'), ("ny", 'に'), ("hy", 'ひ'), ("by", 'び'), ("py", 'ぴ'), ("my", 'み'),
            ("ry", 'り'),
        ] {
            for (v, s) in [('a', 'ゃ'), ('u', 'ゅ'), ('o', 'ょ'), ('e', 'ぇ')] {
                t.insert(format!("{c}{v}"), format!("{k}{s}"));
            }
        }
        for (v, s) in [('a', 'ぁ'), ('i', 'ぃ'), ('e', 'ぇ'), ('o', 'ぉ')] {
            t.insert(format!("f{v}"), format!("ふ{s}"));
            t.insert(format!("v{v}"), format!("ゔ{s}"));
        }
        for (r, k) in [
            ("shi", "し"), ("ji", "じ"), ("chi", "ち"), ("tsu", "つ"), ("fu", "ふ"), ("vu", "ゔ"), ("wi", "うぃ"), ("we", "うぇ"),
            ("xtsu", "っ"), ("xtu", "っ"), ("ltsu", "っ"), ("ltu", "っ"), ("xya", "ゃ"), ("xyu", "ゅ"), ("xyo", "ょ"), ("-", "ー"),
        ] {
            t.insert(r.into(), k.into());
        }
        t
    })
}
/// Full-width letters, digits and signs as ordinary ones: what NFKC does to text typed on a Japanese keyboard.
fn narrow(c: char) -> char {
    match c {
        '\u{FF01}'..='\u{FF5E}' => char::from_u32(c as u32 - 0xFEE0).unwrap_or(c),
        '\u{3000}' => ' ',
        _ => c,
    }
}
fn spread(s: &str) -> String {
    let mut o = String::new();
    for c in s.chars().map(narrow).flat_map(char::to_lowercase) {
        match c {
            'ā' | 'â' => o.push_str("aa"),
            'ī' | 'î' => o.push_str("ii"),
            'ū' | 'û' => o.push_str("uu"),
            'ē' | 'ê' => o.push_str("ee"),
            'ō' | 'ô' => o.push_str("ou"),
            _ => o.push(c),
        }
    }
    o
}
fn vowel_or_y(c: char) -> bool {
    "aiueoy".contains(c)
}
/// Unfinished syllables stay in Latin letters. `ime`: "nn" always means ん, as on a Japanese keyboard.
pub fn to_kana(text: &str, ime: bool) -> String {
    let s: Vec<char> = spread(text).chars().map(|c| if "’‘`".contains(c) { '\'' } else { c }).collect();
    let (mut o, mut i) = (String::new(), 0);
    while i < s.len() {
        let (c, n) = (s[i], s.get(i + 1).copied());
        if c == 'n' {
            match n {
                Some('\'') => {
                    o.push('ん');
                    i += 2;
                    continue;
                }
                Some('n') => {
                    o.push('ん');
                    i += if ime || !s.get(i + 2).is_some_and(|&a| vowel_or_y(a)) { 2 } else { 1 };
                    continue;
                }
                Some(n) if !vowel_or_y(n) => {
                    o.push('ん');
                    i += 1;
                    continue;
                }
                _ => {}
            }
        } else if c.is_ascii_lowercase() && !"aiueo".contains(c) && (n == Some(c) || (c == 't' && n == Some('c'))) {
            o.push('っ');
            i += 1;
            continue;
        }
        let hit = (1..=4).rev().filter(|l| i + l <= s.len()).find_map(|l| {
            table().get(&s[i..i + l].iter().collect::<String>()).map(|k| (l, k))
        });
        if let Some((l, k)) = hit {
            o.push_str(k);
            i += l;
        } else {
            if !c.is_whitespace() && c != '\'' {
                o.push(c);
            }
            i += 1;
        }
    }
    o
}
fn vowel(c: char) -> Option<char> {
    [
        ('a', "あかがさざただなはばぱまやらわぁゃ"),
        ('i', "いきぎしじちぢにひびぴみりぃ"),
        ('u', "うくぐすずつづぬふぶぷむゆるぅゅゔ"),
        ('e', "えけげせぜてでねへべぺめれぇ"),
        ('o', "おこごそぞとどのほぼぽもよろをぉょ"),
    ]
    .iter()
    .find(|(_, k)| k.contains(c))
    .map(|(v, _)| *v)
}
/// Same sound, same spelling: katakana, ー, おお/おう, ぢ/づ and を are levelled.
pub fn canon(kana: &str) -> String {
    let mut o = String::new();
    for c in kana.chars().map(narrow) {
        let c = match c {
            'ァ'..='ヴ' => char::from_u32(c as u32 - 96).unwrap_or(c),
            _ => c,
        };
        if c.is_whitespace() || "〜~～・".contains(c) {
            continue;
        }
        let v = o.chars().last().and_then(vowel);
        match (c, v) {
            ('ー', Some(v)) => o.push(match v {
                'a' => 'あ',
                'i' => 'い',
                'e' => 'え',
                _ => 'う',
            }),
            ('お', Some('o')) => o.push('う'),
            ('ぢ', _) => o.push('じ'),
            ('づ', _) => o.push('ず'),
            ('を', _) => o.push('お'),
            _ => o.push(c),
        }
    }
    o
}
/// Reading of a finished answer: a last lone n is ん.
pub fn answer_kana(text: &str, ime: bool) -> String {
    let k = to_kana(text, ime);
    match k.strip_suffix('n') {
        Some(x) => format!("{x}ん"),
        None => k,
    }
}
fn letters(s: &str) -> String {
    spread(s).chars().filter(char::is_ascii_lowercase).collect()
}
pub fn same_reading(typed: &str, kana: &str, ro: &str) -> bool {
    if typed.trim().is_empty() {
        return false;
    }
    let want = canon(kana);
    canon(&answer_kana(typed, false)) == want
        || canon(&answer_kana(typed, true)) == want
        || (!ro.is_empty() && !letters(typed).is_empty() && letters(typed) == letters(ro))
}

fn latin() -> &'static HashMap<String, String> {
    static L: OnceLock<HashMap<String, String>> = OnceLock::new();
    L.get_or_init(|| {
        let mut l: HashMap<String, String> = HashMap::new();
        for (ro, k) in table() {
            let odd = ["si", "ti", "tu", "hu", "zi", "di", "du", "sy", "ty", "cy", "zy", "jy", "dy"];
            if !ro.starts_with('x') && !ro.starts_with('l') && !odd.iter().any(|x| ro.starts_with(x)) {
                l.insert(k.clone(), ro.clone());
            }
        }
        for (k, ro) in [("ん", "n"), ("を", "o"), ("づ", "zu"), ("ぢ", "ji")] {
            l.insert(k.into(), ro.into());
        }
        l
    })
}
/// Hiragana as romaji, long vowels with a macron: いこう gives ikō.
pub fn to_romaji(kana: &str) -> String {
    let k: Vec<char> = kana.chars().collect();
    let at = |i: usize, n: usize| (i + n <= k.len()).then(|| k[i..i + n].iter().collect::<String>()).and_then(|s| latin().get(&s));
    let (mut o, mut i) = (String::new(), 0);
    while i < k.len() {
        if k[i] == 'っ' {
            if let Some(n) = at(i + 1, 2).or_else(|| at(i + 1, 1)) {
                o.push(if n.starts_with("ch") { 't' } else { n.chars().next().unwrap_or(' ') });
            }
        } else if let Some(r) = at(i, 2) {
            o.push_str(r);
            i += 1;
        } else if let Some(r) = at(i, 1) {
            o.push_str(r);
        } else {
            o.push(k[i]);
        }
        i += 1;
    }
    // One pass from the left: jo + o + u is jōu, not joō.
    let (r, mut out, mut i) = (o.as_bytes(), String::new(), 0);
    while i < o.len() {
        let pair = r.get(i..i + 2).unwrap_or_default();
        let c = o[i..].chars().next().unwrap_or(' ');
        match pair {
            b"ou" | b"oo" => out.push('ō'),
            b"uu" => out.push('ū'),
            _ => out.push(c),
        }
        i += if matches!(pair, b"ou" | b"oo" | b"uu") { 2 } else { c.len_utf8() };
    }
    out
}
/// A word cut into beats: a small ゃ joins the sign before it; っ, ん and ー each last one.
pub fn beats(kana: &str) -> Vec<String> {
    let mut o: Vec<String> = vec![];
    for c in kana.chars() {
        match o.last_mut() {
            Some(b) if "ゃゅょぁぃぅぇぉャュョァィゥェォ".contains(c) && b.chars().count() == 1 => b.push(c),
            _ => o.push(c.to_string()),
        }
    }
    o
}
/// The beats of two close words that tell them apart, once their common start and end are set aside.
pub fn differs(a: &str, b: &str) -> (Vec<usize>, Vec<usize>) {
    let (x, y) = (beats(a), beats(b));
    let m = x.len().min(y.len());
    let i = (0..m).take_while(|&i| x[i] == y[i]).count();
    let j = (0..m - i).take_while(|&j| x[x.len() - 1 - j] == y[y.len() - 1 - j]).count();
    ((i..x.len() - j).collect(), (i..y.len() - j).collect())
}
