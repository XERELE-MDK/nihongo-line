use nihongo_core::{fsrs, kana, verbs, Engine};
use serde_json::{json, Value};
use std::path::PathBuf;

const DAY: i64 = 86_400_000;
fn root() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../..")
}
fn golden() -> Value {
    serde_json::from_slice(&std::fs::read(root().join("mobile/rust/tests/golden.json")).unwrap()).unwrap()
}
/// A device with its own empty folder.
struct Device(Engine, PathBuf);
impl Device {
    fn new(name: &str) -> Device {
        let dir = std::env::temp_dir().join(format!("nihongo-core-{}-{name}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        Device(Device::start(&dir), dir)
    }
    fn start(dir: &PathBuf) -> Engine {
        let mut e = Engine::default();
        for n in ["core", "kanji", "guide", "exams", "audio"] {
            e.file(n, std::fs::read(root().join(format!("public/data/{n}.json"))).unwrap());
        }
        e.call(&json!({"m": "open", "dir": dir})).unwrap();
        e
    }
    fn restart(&mut self) {
        self.0 = Device::start(&self.1);
    }
    fn call(&mut self, r: Value) -> Value {
        self.0.call(&r).unwrap()
    }
    fn review(&mut self, c: &str, g: i64, now: i64) -> Value {
        self.call(json!({"m": "log", "e": {"k": "r", "c": c, "g": g}, "now": now}))
    }
}
impl Drop for Device {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.1);
    }
}

#[test]
fn scheduler_matches_the_web_app() {
    for x in golden()["fsrs"].as_array().unwrap() {
        let mut c = None;
        for e in x["log"].as_array().unwrap() {
            c = Some(fsrs::next(c.as_ref(), e[0].as_i64().unwrap(), e[1].as_i64().unwrap()));
        }
        let (c, o) = (c.unwrap(), &x["out"]);
        assert!((c.s - o[0].as_f64().unwrap()).abs() < 1e-6 * c.s.max(1.0), "{x}");
        assert!((c.d - o[1].as_f64().unwrap()).abs() < 1e-9);
        assert_eq!(json!([c.iv, c.n, c.lapses]), json!([o[2], o[3], o[4]]));
        assert_eq!(json!(fsrs::is_due(&c, x["at"].as_i64().unwrap())), x["due"], "{x}");
    }
}
#[test]
fn readings_match_the_web_app() {
    let g = golden();
    for x in g["toKana"].as_array().unwrap() {
        assert_eq!(json!(kana::to_kana(x[0].as_str().unwrap(), x[1].as_bool().unwrap())), x[2], "{x}");
    }
    for x in g["words"].as_array().unwrap() {
        let (k, ro) = (x[0].as_str().unwrap(), x[1].as_str().unwrap());
        assert_eq!(json!([kana::canon(k), kana::to_romaji(k), kana::same_reading(ro, k, ro), kana::beats(k)]), json!([x[2], x[3], x[4], x[5]]), "{k}");
    }
    for x in g["same"].as_array().unwrap() {
        let s = |i: usize| x[i].as_str().unwrap();
        assert_eq!(json!(kana::same_reading(s(0), s(1), s(2))), x[3], "{x}");
    }
    for x in g["differs"].as_array().unwrap() {
        let (a, b) = kana::differs(x[0].as_str().unwrap(), x[1].as_str().unwrap());
        assert_eq!(json!([a, b]), x[2], "{x}");
    }
}
#[test]
fn conjugations_match_the_web_app() {
    let mut n = 0;
    for v in golden()["verbs"].as_array().unwrap() {
        for f in v[2].as_array().unwrap() {
            let got = verbs::conjugate(v[0].as_str().unwrap(), v[1].as_i64().unwrap(), f[0].as_str().unwrap()).unwrap();
            assert_eq!(json!([got.0, got.1]), json!([f[1], f[2]]), "{} {}", v[0], f[0]);
            n += 1;
        }
    }
    assert_eq!(n, 1200);
    assert_eq!(verbs::read("思[おも]", "う", "dic").1, "omou");
    assert_eq!(verbs::read("行[い]", "こう", "vol").1, "ikō");
}
#[test]
fn journal_survives_a_restart_and_a_torn_line() {
    let mut d = Device::new("torn");
    let t = 1_770_000_000_000;
    d.review("w:水|みず", 3, t);
    d.review("w:火|ひ", 1, t + 1000);
    d.call(json!({"m": "log", "e": {"k": "s", "s": "W-N5-1/1"}, "now": t + 2000}));
    d.call(json!({"m": "log", "e": {"k": "f", "c": "k:水", "on": 1}, "now": t + 3000}));
    let before = d.call(json!({"m": "state", "now": t + 5000}));
    let file = d.1.join("journal.jsonl");
    let mut body = std::fs::read(&file).unwrap();
    body.extend(b"{\"id\":\"cut");
    std::fs::write(&file, body).unwrap();
    d.restart();
    let after = d.call(json!({"m": "state", "now": t + 5000}));
    assert_eq!(before, after);
    assert_eq!(after["misses"], json!(["w:火|ひ"]));
    assert_eq!(after["favs"], json!(["k:水"]));
    assert_eq!((&after["today"], &after["pending"]), (&json!(3), &json!(4)));
    // Written after the repair, on a line of its own.
    d.review("w:木|き", 3, t + 6000);
    d.restart();
    assert_eq!(d.call(json!({"m": "state", "now": t}))["cards"].as_object().unwrap().len(), 3);
}
#[test]
fn a_card_answered_out_of_turn_keeps_its_schedule() {
    let mut d = Device::new("practice");
    let t = 1_770_000_000_000;
    d.review("w:水|みず", 3, t);
    let s = d.call(json!({"m": "practise", "c": "w:水|みず", "ok": true, "now": t + DAY}));
    assert_eq!(s["patch"]["card"], json!(["w:水|みず", [3, 1, 0]]));
    let s = d.call(json!({"m": "practise", "c": "w:水|みず", "ok": true, "now": t + 4 * DAY}));
    assert_eq!(s["patch"]["card"][1][1], json!(2));
    assert_eq!(s["streak"], json!(1));
}
/// The PC, reduced to what sync asks of it.
#[derive(Default)]
struct Pc(Vec<Value>, i64);
impl Pc {
    fn sync(&mut self, d: &mut Device) {
        for _ in 0..9 {
            let out = d.call(json!({"m": "outgoing"}));
            let sent = out["body"]["events"].as_array().unwrap().clone();
            assert!(sent.iter().all(|e| e.get("u").is_none()));
            for e in &sent {
                if !self.0.iter().any(|x| x["id"] == e["id"]) {
                    self.0.push(e.clone());
                }
            }
            let since = out["body"]["since"].as_u64().unwrap() as usize;
            let r = json!({"events": self.0.get(since..).unwrap_or_default(), "cursor": self.0.len().max(since), "more": false, "epoch": self.1});
            if d.call(json!({"m": "incoming", "token": out["token"], "sent": sent, "r": r})) == json!(false) {
                return;
            }
        }
        panic!("sync never ends");
    }
}
#[test]
fn two_offline_devices_and_a_restored_pc_converge() {
    let (mut a, mut b, mut pc) = (Device::new("a"), Device::new("b"), Pc::default());
    let t = 1_770_000_000_000;
    for d in [&mut a, &mut b] {
        d.call(json!({"m": "set", "p": {"token": "t", "user": "Test"}}));
    }
    a.review("w:水|みず", 3, t);
    b.review("w:水|みず", 1, t + 5000);
    b.review("w:火|ひ", 3, t + 6000);
    pc.sync(&mut a);
    pc.sync(&mut b);
    pc.sync(&mut a);
    let (now, old) = (json!({"m": "state", "now": t + 9000}), pc.0[..1].to_vec());
    assert_eq!(a.call(now.clone()), b.call(now.clone()));
    // The PC goes back to a copy made before most of it was studied.
    pc = Pc(old, 12);
    a.review("w:木|き", 3, t + 7000);
    pc.sync(&mut a);
    pc.sync(&mut b);
    pc.sync(&mut a);
    assert_eq!(pc.0.len(), 4);
    assert_eq!(a.call(now.clone()), b.call(now.clone()));
    b.restart();
    assert_eq!(a.call(now.clone()), b.call(now));
}
#[test]
fn an_answer_for_another_profile_is_ignored() {
    let mut d = Device::new("profile");
    d.call(json!({"m": "set", "p": {"token": "new"}}));
    let r = json!({"events": [{"id": "abcdefgh", "t": 1, "k": "r", "c": "x", "g": 3}], "cursor": 5, "epoch": 0});
    assert_eq!(d.call(json!({"m": "incoming", "token": "old", "sent": [], "r": r})), json!(false));
    assert_eq!(d.call(json!({"m": "state"}))["cards"], json!({}));
}
#[test]
fn progress_of_the_former_app_is_taken_over_once() {
    let mut d = Device::new("import");
    let ev = json!([{"id": "aaaaaaaaaaaa", "t": 1_770_000_000_000i64, "k": "r", "c": "e:ただいま。", "g": 3, "u": 1}, {"id": "bad"}]);
    let ask = json!({"m": "import", "events": ev, "settings": {"level": "N4", "user": "Test"}});
    assert_eq!(d.call(ask.clone()), json!(1));
    assert_eq!(d.call(ask), json!(0));
    d.restart();
    let s = d.call(json!({"m": "state"}));
    assert_eq!((&s["pending"], s["cards"].as_object().unwrap().len()), (&json!(1), 1));
}
#[test]
fn every_question_holds_its_answer_once() {
    let mut d = Device::new("quiz");
    let core: Value = serde_json::from_slice(&std::fs::read(root().join("public/data/core.json")).unwrap()).unwrap();
    let mut asked = 0;
    let mut check = |q: &Value| {
        if q["t"] != "q" && q.get("k").is_none() || q["m"] == "type" {
            return;
        }
        asked += 1;
        let o = q["o"].as_array().unwrap();
        assert_eq!(o.iter().filter(|x| **x == q["a"]).count(), 1, "{q}");
        assert!(o.len() >= 3, "{q}");
    };
    for typing in [true, false] {
        d.call(json!({"m": "set", "p": {"typing": typing}}));
        for (l, st) in core["lines"].as_object().unwrap() {
            for (i, s) in st.as_array().unwrap().iter().enumerate() {
                for (k, part) in [("c", "a"), ("w", "w"), ("k", "k"), ("g", "g")] {
                    if s[k].as_array().is_some_and(|a| !a.is_empty()) {
                        let plan = d.call(json!({"m": "plan", "id": format!("{l}-{}", i + 1), "part": part}));
                        assert!(!plan.as_array().unwrap().is_empty());
                        plan.as_array().unwrap().iter().for_each(&mut check);
                    }
                }
            }
        }
    }
    for lv in ["N5", "N4"] {
        for (k, n) in [("yomi", 7), ("kaki", 5), ("context", 6), ("synonym", 3), ("gram", 9), ("star", 4), ("cloze", 1), ("read-short", 2), ("read-mid", 1), ("read-info", 1), ("task", 4), ("point", 4), ("say", 5), ("quick", 6)] {
            let q = d.call(json!({"m": "exam", "lv": lv, "mix": [[k, n]]}));
            assert!(q.as_array().unwrap().len() >= n, "{lv} {k}");
            q.as_array().unwrap().iter().for_each(&mut check);
        }
    }
    for lv in ["N3", "N2", "N1"] {
        let q = d.call(json!({"m": "vocab", "lv": lv}));
        assert_eq!(q.as_array().unwrap().len(), 20);
        q.as_array().unwrap().iter().for_each(&mut check);
    }
    assert!(asked > 5000, "{asked}");
}
#[test]
fn search_and_next_series() {
    let mut d = Device::new("search");
    for (q, k, want) in [("merci", "exprs", "e:ありがとう。"), ("arigatou", "exprs", "e:ありがとう。"), ("駅", "exprs", "e:駅はどこですか。")] {
        let r = d.call(json!({"m": "search", "q": q}));
        assert!(r[k].as_array().unwrap().contains(&json!(want)), "{q}: {r}");
    }
    assert_eq!(d.call(json!({"m": "search", "q": "駅"}))["kanji"], json!(["駅"]));
    assert!(!d.call(json!({"m": "search", "q": "eki"}))["words"].as_array().unwrap().is_empty());
    assert_eq!(d.call(json!({"m": "next", "kind": "words", "of": "N5"})), json!({"id": "N5-1", "step": 1}));
    d.call(json!({"m": "log", "e": {"k": "s", "s": "W-N5-2/1"}}));
    assert_eq!(d.call(json!({"m": "next", "kind": "words", "of": "N5"})), json!({"id": "N5-2", "step": 2}));
    assert_eq!(d.call(json!({"m": "next", "kind": "radicals"})), json!({"id": "1", "step": 1}));
}
