//! The expression themes, read from the same file as the phone and the web page, and the text cut up for furigana.
use nihongo_core::content::plain;
use serde_json::Value;

/// A run of text in one script, with the reading to write above it when it has one.
#[derive(Clone, Debug, PartialEq)]
pub struct Piece {
    pub text: String,
    pub reading: String,
    pub japanese: bool,
}
/// Pieces that must stay on the same line.
pub type Group = Vec<Piece>;

#[derive(Clone, Debug)]
pub struct Card {
    pub key: String,
    pub jp: Vec<Group>,
    pub plain: String,
    pub romaji: String,
    pub french: String,
    /// F familiar, P polite, T very polite, N anywhere.
    pub politeness: String,
    pub when: Vec<Group>,
    pub note: Vec<Group>,
    pub reply: Option<(Vec<Group>, String)>,
    pub voice: String,
}
pub struct Theme {
    pub id: String,
    pub name: String,
    pub seal: String,
    pub level: i64,
    pub cards: Vec<Card>,
}
impl Theme {
    /// What the journal calls the first step of this series, « Lire ». The same as on the phone.
    pub fn mark(&self) -> String {
        format!("E-{}/1", self.id)
    }
}

fn kanji(c: char) -> bool {
    ('一'..='龯').contains(&c) || "々〆ヶ".contains(c)
}
fn japanese(c: char) -> bool {
    kanji(c) || ('\u{3000}'..='\u{30ff}').contains(&c) || ('\u{ff00}'..='\u{ffef}').contains(&c)
}

/// 食[た]べ物[もの] gives 食(た), べ, 物(もの).
pub fn pieces(s: &str) -> Vec<Piece> {
    let mut out: Vec<Piece> = vec![];
    let mut rest = s;
    while let Some(open) = rest.find('[') {
        let Some(len) = rest[open..].find(']') else { break };
        let before = &rest[..open];
        // The reading belongs to the kanji just before it. 三か月[さんかげつ] is one word too.
        let mut start = before.len();
        let mut month = false;
        for (i, c) in before.char_indices().rev() {
            if !(kanji(c) || (c == 'か' && month)) {
                break;
            }
            month = c == '月' && start == before.len();
            start = i;
        }
        runs(&before[..start], &mut out);
        out.push(Piece { text: before[start..].into(), reading: rest[open + 1..open + len].into(), japanese: true });
        rest = &rest[open + len + 1..];
    }
    runs(rest, &mut out);
    out
}
fn runs(s: &str, out: &mut Vec<Piece>) {
    let mut last = None;
    for c in s.chars() {
        let j = japanese(c);
        if last != Some(j) {
            out.push(Piece { text: String::new(), reading: String::new(), japanese: j });
            last = Some(j);
        }
        out.last_mut().expect("just pushed").text.push(c);
    }
}

/// Japanese has no spaces: a line may break after punctuation, or where a kana ending gives way to a new word.
pub fn phrases(s: &str) -> Vec<Group> {
    const END: &str = "、。！？!?」』）…";
    let hira = |c| ('ぁ'..='ん').contains(&c);
    let kata = |c| ('ァ'..='ー').contains(&c);
    let mut out: Vec<Group> = vec![];
    let (mut last, mut so_far) = (' ', String::new());
    // What was written since the last reading: one letter that is no particle is the middle of a word, as in 付き合う.
    let mut since = String::from("  ");
    for p in pieces(s) {
        // Kanji under one reading are never parted; anything else is looked at letter by letter.
        let bits: Vec<String> = if p.reading.is_empty() { p.text.chars().map(String::from).collect() } else { vec![p.text.clone()] };
        for (i, bit) in bits.into_iter().enumerate() {
            let c = bit.chars().next().unwrap_or(' ');
            let after_mark = END.contains(last) && !END.contains(c);
            let new_word = (hira(last) && (kanji(c) || kata(c) || "「『（".contains(c) || c.is_ascii_alphanumeric()))
                || (kata(last) && (kanji(c) || c == '「'));
            let inside = kanji(c) && since.chars().count() == 1 && !"はがをにでとのもへやか、。".contains(&since);
            let part = out.is_empty() || (!inside && (after_mark || new_word) && so_far != "お" && so_far != "ご");
            if p.reading.is_empty() { since.push_str(&bit) } else { since.clear() }
            if part {
                // お and ご belong to the word that follows. After a particle they can be nothing else: は|お時間, but りんご|を.
                let mut end = so_far.chars().rev();
                let polite = end.next().filter(|&c| new_word && (c == 'お' || c == 'ご') && end.next().is_some_and(|b| "はがをにでとのも、".contains(b)));
                if let (Some(h), Some(q)) = (polite, out.last_mut().and_then(|g| g.last_mut())) {
                    q.text.pop();
                    out.push(vec![Piece { text: h.into(), reading: String::new(), japanese: true }]);
                } else {
                    out.push(vec![]);
                }
                so_far.clear();
            }
            so_far.push_str(&bit);
            last = bit.chars().last().unwrap_or(' ');
            let group = out.last_mut().expect("just pushed");
            match group.last_mut() {
                Some(q) if i > 0 && !part => q.text.push_str(&bit),
                _ => group.push(Piece { text: bit, reading: p.reading.clone(), japanese: p.japanese }),
            }
        }
    }
    out
}
/// French with a few Japanese words in it: it breaks at the spaces.
pub fn words(s: &str) -> Vec<Group> {
    s.split_whitespace().map(pieces).collect()
}

/// The themes of core.json, in their own order.
pub fn themes(core: &[u8]) -> Result<Vec<Theme>, String> {
    let v: Value = serde_json::from_slice(core).map_err(|e| format!("Contenu illisible : {e}"))?;
    let text = |v: &Value| v.as_str().unwrap_or_default().to_string();
    let list = v["themes"].as_array().ok_or("Contenu illisible : aucun thème.")?;
    Ok(list
        .iter()
        .map(|t| Theme {
            id: text(&t["id"]),
            name: text(&t["fr"]),
            seal: text(&t["c"]),
            level: t["l"].as_i64().unwrap_or(5),
            cards: t["p"].as_array().map(Vec::as_slice).unwrap_or_default().iter().map(|p| {
                let j = text(&p["j"]);
                Card {
                    key: format!("e:{}", plain(&j)),
                    jp: phrases(j.trim_end_matches('。')),
                    plain: plain(&j),
                    romaji: text(&p["r"]),
                    french: text(&p["f"]),
                    politeness: text(&p["pol"]),
                    when: words(&text(&p["sit"])),
                    note: words(&text(&p["n"])),
                    reply: p["rep"].as_array().map(|r| (phrases(&text(&r[0])), text(&r[1]))),
                    voice: text(&p["a"]),
                }
            }).collect(),
        })
        .collect())
}
