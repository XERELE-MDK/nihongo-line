use nihongo_core::content::readings;
use nihongo_desktop::{deck, run::Run, voice::Voice};
use std::collections::HashSet;
use std::path::PathBuf;

fn public() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../public")
}
fn shown(g: &[deck::Group]) -> String {
    g.iter().flatten().map(|p| p.text.as_str()).collect()
}
fn cut(s: &str) -> Vec<String> {
    deck::phrases(s).iter().map(|g| shown(std::slice::from_ref(g))).collect()
}

#[test]
fn every_card_keeps_its_text_and_its_readings() {
    let core = std::fs::read(public().join("data/core.json")).unwrap();
    let raw: serde_json::Value = serde_json::from_slice(&core).unwrap();
    let themes = deck::themes(&core).unwrap();
    assert_eq!(themes.len(), 32);
    let mut keys = HashSet::new();
    for (t, r) in themes.iter().zip(raw["themes"].as_array().unwrap()) {
        assert_eq!(t.cards.len(), r["p"].as_array().unwrap().len());
        for (c, p) in t.cards.iter().zip(r["p"].as_array().unwrap()) {
            let j = p["j"].as_str().unwrap();
            assert!(keys.insert(c.key.clone()), "{} twice", c.key);
            assert_eq!(shown(&c.jp), c.plain.trim_end_matches('。'));
            let read: String = c.jp.iter().flatten().map(|p| if p.reading.is_empty() { p.text.as_str() } else { p.reading.as_str() }).collect();
            assert_eq!(read, readings(j).trim_end_matches('。'));
            assert!(!c.french.is_empty() && !c.romaji.is_empty() && !c.when.is_empty());
        }
    }
}
#[test]
fn lines_break_between_words_and_never_inside_a_reading() {
    assert_eq!(cut("本日[ほんじつ]はお時間[じかん]をいただき、ありがとうございました。"), ["本日は", "お時間をいただき、", "ありがとうございました。"]);
    assert_eq!(cut("三か月[さんかげつ]です"), ["三か月です"]);
    assert_eq!(cut("好[す]きです。付[つ]き合[あ]ってください。"), ["好きです。", "付き合ってください。"]);
    assert_eq!(cut("私[わたし]は学生[がくせい]です"), ["私は", "学生です"]);
    assert_eq!(deck::pieces("三か月[さんかげつ]です")[0].reading, "さんかげつ");
    let n = deck::words("上[あ]がる, « monter »");
    assert_eq!(n.len(), 4);
    assert_eq!((n[0][0].reading.as_str(), n[0][1].text.as_str(), n[0][2].japanese), ("あ", "がる", false));
}
#[test]
fn a_missed_card_comes_back_and_counts_once() {
    let mut r = Run::new(3);
    for known in [true, false, true, false, true] {
        r.grade(known);
    }
    assert_eq!((r.card(), r.missed()), (None, vec![1]));
    r.grade(true); // nothing left: no effect
    assert_eq!(r.position(), (5, 5));
}
#[test]
fn every_voice_can_be_read() {
    let v = Voice::silent(public().join("audio"));
    for c in deck::themes(&std::fs::read(public().join("data/core.json")).unwrap()).unwrap().iter().flat_map(|t| &t.cards) {
        let sound = v.open(&c.voice).unwrap_or_else(|e| panic!("{} : {e}", c.key));
        assert!(sound.take(20_000).any(|s| s.abs() > 0.02), "{} is silent", c.key);
    }
    assert!(v.open("absent").is_err());
}
