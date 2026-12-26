//! Conjugation of the verbs of the app, furigana notation kept. Same results as src/lib/verbs.ts.
use crate::kana::to_romaji;

pub const FORMS: [&str; 20] = [
    "masu", "te", "nai", "ta", "masen", "mashita", "teiru", "tai", "masendeshita", "nakatta", "dic", "pot", "vol", "tara",
    "ba", "pass", "caus", "cpas", "imp", "proh",
];
struct Bases {
    /// Base of ます, of ない, and the て form.
    i: String,
    a: String,
    te: String,
    /// dic, pot, vol, ba, pass, caus, cpas, imp.
    rest: [String; 8],
}
fn bases(i: &str, a: &str, te: &str, rest: [&str; 8]) -> Bases {
    Bases { i: i.into(), a: a.into(), te: te.into(), rest: rest.map(String::from) }
}
fn godan(last: char, stem: &str) -> Option<Bases> {
    let row = match last {
        'う' => "わいうえお", 'く' => "かきくけこ", 'ぐ' => "がぎぐげご", 'す' => "さしすせそ", 'つ' => "たちつてと",
        'ぬ' => "なにぬねの", 'ぶ' => "ばびぶべぼ", 'む' => "まみむめも", 'る' => "らりるれろ",
        _ => return None,
    };
    let r: Vec<char> = row.chars().collect();
    let te = match last {
        _ if stem.ends_with("行[い]") => "って",
        'う' | 'つ' | 'る' => "って",
        'む' | 'ぶ' | 'ぬ' => "んで",
        'く' => "いて",
        'ぐ' => "いで",
        _ => "して",
    };
    let (a, i, u, e, o) = (r[0], r[1], r[2], r[3], r[4]);
    Some(Bases {
        i: i.into(),
        a: a.into(),
        te: te.into(),
        rest: [
            u.into(), format!("{e}る"), format!("{o}う"), format!("{e}ば"), format!("{a}れる"), format!("{a}せる"),
            format!("{a}{}", if last == 'す' { "せられる" } else { "される" }), e.into(),
        ],
    })
}
fn ta(te: &str) -> String {
    let voiced = te.ends_with('で');
    let mut s = te.to_string();
    s.pop();
    s.push(if voiced { 'だ' } else { 'た' });
    s
}
/// A form cut in two: what never changes, and what carries the conjugation.
pub fn conjugate(j: &str, g: i64, f: &str) -> Option<(String, String)> {
    let kuru = j == "来[く]る";
    let last = j.chars().last()?;
    let cut = |n: usize| j.chars().take(j.chars().count().saturating_sub(n)).collect::<String>();
    let stem = if kuru { String::new() } else { cut(if g == 0 { 2 } else { 1 }) };
    let b = if kuru {
        bases("来[き]", "来[こ]", "来[き]て", ["来[く]る", "来[こ]られる", "来[こ]よう", "来[く]れば", "来[こ]られる", "来[こ]させる", "来[こ]させられる", "来[こ]い"])
    } else if g == 0 {
        bases("し", "し", "して", ["する", "できる", "しよう", "すれば", "される", "させる", "させられる", "しろ"])
    } else if g == 1 {
        bases("", "", "て", ["る", "られる", "よう", "れば", "られる", "させる", "させられる", "ろ"])
    } else {
        godan(last, &stem)?
    };
    match (j, f) {
        ("ある", "nai") => return Some((String::new(), "ない".into())),
        ("ある", "nakatta") => return Some((String::new(), "なかった".into())),
        ("くれる", "imp") => return Some(("くれ".into(), String::new())),
        _ => {}
    }
    let end = match f {
        "masu" => b.i + "ます",
        "masen" => b.i + "ません",
        "mashita" => b.i + "ました",
        "masendeshita" => b.i + "ませんでした",
        "tai" => b.i + "たい",
        "nai" => b.a + "ない",
        "nakatta" => b.a + "なかった",
        "te" => b.te,
        "teiru" => b.te + "いる",
        "ta" => ta(&b.te),
        "tara" => ta(&b.te) + "ら",
        "proh" => b.rest[0].clone() + "な",
        _ => b.rest[["dic", "pot", "vol", "ba", "pass", "caus", "cpas", "imp"].iter().position(|x| *x == f)?].clone(),
    };
    Some((stem, end))
}
/// The reading of a form, in kana and in romaji.
pub fn read(stem: &str, end: &str, f: &str) -> (String, String) {
    let (s, e) = (crate::content::readings(stem), crate::content::readings(end));
    // A final う stays a sound of its own in the dictionary form: 思う is omou, but 行こう is ikō.
    let ro = if f == "dic" && e.ends_with('う') { to_romaji(&s) + "u" } else { to_romaji(&s) + &to_romaji(&e) };
    (s + &e, ro)
}
