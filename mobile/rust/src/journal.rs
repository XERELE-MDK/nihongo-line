//! Append-only study journal and the settings, kept in the private folder of the app. Every state below is derived from the
//! journal, so two devices that studied offline never overwrite each other. Same rules as src/lib/store.ts.
use crate::fsrs::{day_of, is_due, next, Memory};
use serde_json::{json, Map, Value};
use std::collections::{BTreeMap, HashMap, HashSet};
use std::fs::{self, File, OpenOptions};
use std::io::Write;
use std::path::PathBuf;

const BATCH: usize = 1000;

#[derive(Default)]
pub struct Journal {
    dir: PathBuf,
    pub settings: Map<String, Value>,
    /// `u` marks a line not yet sent to the PC.
    events: Vec<Value>,
    ids: HashSet<String>,
    pub cards: HashMap<String, Memory>,
    pub done: HashSet<String>,
    pub exams: Vec<Value>,
    days: BTreeMap<i64, i64>,
    pub misses: Vec<(String, i64)>,
    pub favs: Vec<String>,
    /// Seconds spent in immersion sessions.
    heard: i64,
}
fn text<'a>(e: &'a Value, k: &str) -> &'a str {
    e[k].as_str().unwrap_or_default()
}
fn int(e: &Value, k: &str) -> i64 {
    e[k].as_i64().unwrap_or(0)
}
/// Days until the next review, reviews, lapses.
fn brief(m: &Memory) -> Value {
    json!([m.iv, m.n, m.lapses])
}
fn valid(e: &Value) -> bool {
    !text(e, "id").is_empty() && int(e, "t") > 0 && !text(e, "k").is_empty()
}
fn unsent(e: &Value) -> bool {
    int(e, "u") != 0
}
/// Written beside, then put in place: a phone that dies half-way keeps the former file.
fn replace(path: &PathBuf, body: &[u8]) -> Result<(), String> {
    let tmp = path.with_extension("tmp");
    let write = || -> std::io::Result<()> {
        let mut f = File::create(&tmp)?;
        f.write_all(body)?;
        f.sync_all()?;
        fs::rename(&tmp, path)
    };
    write().map_err(|e| format!("Enregistrement impossible : {e}"))
}

impl Journal {
    pub fn open(dir: &str) -> Result<Journal, String> {
        let dir = PathBuf::from(dir);
        fs::create_dir_all(&dir).map_err(|e| format!("Dossier inaccessible : {e}"))?;
        let mut j = Journal { dir, ..Default::default() };
        if let Ok(b) = fs::read(j.path("settings.json")) {
            j.settings = serde_json::from_slice(&b).unwrap_or_default();
        }
        // A line cut short by a crash is dropped, the others are kept. The last version of a line wins.
        let body = fs::read_to_string(j.path("journal.jsonl")).unwrap_or_default();
        let mut at: HashMap<String, usize> = HashMap::new();
        let mut torn = !body.is_empty() && !body.ends_with('\n');
        for line in body.lines() {
            match serde_json::from_str::<Value>(line) {
                Ok(e) if valid(&e) => {
                    if let Some(&i) = at.get(text(&e, "id")) {
                        j.events[i] = e;
                    } else {
                        at.insert(text(&e, "id").into(), j.events.len());
                        j.events.push(e);
                    }
                }
                _ => torn = true,
            }
        }
        j.ids = at.into_keys().collect();
        if torn {
            j.save()?;
        }
        j.rebuild();
        Ok(j)
    }
    fn path(&self, name: &str) -> PathBuf {
        self.dir.join(name)
    }
    fn save(&self) -> Result<(), String> {
        let body: String = self.events.iter().map(|e| e.to_string() + "\n").collect();
        replace(&self.path("journal.jsonl"), body.as_bytes())
    }
    pub fn set(&mut self, p: &Map<String, Value>) -> Result<(), String> {
        for (k, v) in p {
            self.settings.insert(k.clone(), v.clone());
        }
        replace(&self.path("settings.json"), Value::Object(self.settings.clone()).to_string().as_bytes())
    }
    pub fn setting(&self, k: &str) -> &str {
        self.settings.get(k).and_then(Value::as_str).unwrap_or_default()
    }
    fn number(&self, k: &str) -> i64 {
        self.settings.get(k).and_then(Value::as_i64).unwrap_or(0)
    }
    fn rebuild(&mut self) {
        self.cards.clear();
        self.done.clear();
        self.exams.clear();
        self.days.clear();
        self.misses.clear();
        self.favs.clear();
        self.heard = 0;
        let mut all = self.events.clone();
        all.sort_by(|a, b| int(a, "t").cmp(&int(b, "t")).then_with(|| text(a, "id").cmp(text(b, "id"))));
        for e in &all {
            self.apply(e);
        }
    }
    fn apply(&mut self, e: &Value) {
        let (c, g, t) = (text(e, "c").to_string(), int(e, "g"), int(e, "t"));
        match text(e, "k") {
            "f" => {
                self.favs.retain(|x| *x != c);
                if int(e, "on") != 0 {
                    self.favs.push(c);
                }
                return; // not study time
            }
            "s" => {
                self.done.insert(text(e, "s").into());
                if text(e, "s").starts_with("I-") {
                    self.heard += int(e, "n").clamp(0, 14400);
                }
            }
            "x" => self.exams.push(e.clone()),
            k @ ("r" | "p") => {
                if k == "r" {
                    let m = next(self.cards.get(&c), g, t);
                    self.cards.insert(c.clone(), m);
                }
                // A mistake leaves the list after a right answer in a practice session, or in a review on a later day.
                let at = self.misses.iter().position(|m| m.0 == c);
                if g == 1 {
                    match at {
                        Some(i) => self.misses[i].1 = t,
                        None => self.misses.push((c, t)),
                    }
                } else if g >= 3 {
                    if let Some(i) = at.filter(|&i| int(e, "p") != 0 || day_of(t) > day_of(self.misses[i].1)) {
                        self.misses.remove(i);
                    }
                }
            }
            _ => {}
        }
        *self.days.entry(day_of(t)).or_default() += 1;
    }
    /// Adds one line. Returns the new figures, with the only card, step or exam that changed.
    pub fn log(&mut self, entry: &Value, id: String, now: i64) -> Result<Value, String> {
        let mut e = entry.as_object().cloned().unwrap_or_default();
        e.insert("id".into(), json!(id));
        e.insert("t".into(), json!(now));
        e.insert("u".into(), json!(1));
        let e = Value::Object(e);
        let mut f = OpenOptions::new().create(true).append(true).open(self.path("journal.jsonl")).map_err(|e| format!("Enregistrement impossible : {e}"))?;
        f.write_all((e.to_string() + "\n").as_bytes()).and_then(|_| f.sync_data()).map_err(|e| format!("Enregistrement impossible : {e}"))?;
        self.ids.insert(id);
        self.apply(&e);
        let mut s = self.figures(now);
        let c = text(&e, "c");
        s["patch"] = json!({
            "card": self.cards.get(c).map(|m| json!([c, brief(m)])),
            "done": e["s"], "exam": if text(&e, "k") == "x" { e.clone() } else { Value::Null },
        });
        self.events.push(e);
        Ok(s)
    }
    /// Answer outside the schedule: it only moves the card when the card was due anyway.
    pub fn practise(&self, c: &str, ok: bool, now: i64) -> Value {
        let due = self.cards.get(c).is_some_and(|m| is_due(m, now));
        json!({"k": if due { "r" } else { "p" }, "c": c, "g": if ok { 3 } else { 1 }, "p": 1})
    }
    pub fn due(&self, now: i64) -> Vec<&str> {
        let mut d: Vec<_> = self.cards.iter().filter(|(_, m)| is_due(m, now)).collect();
        d.sort_by(|a, b| (a.1.t + a.1.iv * crate::fsrs::DAY).cmp(&(b.1.t + b.1.iv * crate::fsrs::DAY)).then(a.0.cmp(b.0)));
        d.into_iter().map(|(k, _)| k.as_str()).collect()
    }
    fn streak(&self, now: i64) -> i64 {
        let mut d = day_of(now);
        if !self.days.contains_key(&d) {
            d -= 1;
        }
        let mut n = 0;
        while self.days.contains_key(&d) {
            n += 1;
            d -= 1;
        }
        n
    }
    /// Cards due today, late ones included, then on each of the next six days.
    fn week(&self, now: i64) -> [usize; 7] {
        let today = day_of(now);
        let mut w = [0; 7];
        for d in self.cards.values().map(|m| (day_of(m.t) + m.iv - today).max(0)).filter(|&d| d < 7) {
            w[d as usize] += 1;
        }
        w
    }
    /// Days until the next review for each of the four answers.
    pub fn grades(&self, c: &str, now: i64) -> [i64; 4] {
        [1, 2, 3, 4].map(|g| next(self.cards.get(c), g, now).iv)
    }
    pub fn pending(&self) -> usize {
        self.events.iter().filter(|e| unsent(e)).count()
    }
    pub fn state(&self, now: i64) -> Value {
        let mut s = self.figures(now);
        s["cards"] = self.cards.iter().map(|(k, m)| (k.clone(), brief(m))).collect::<Map<_, _>>().into();
        s["done"] = json!(self.done);
        s["exams"] = json!(self.exams);
        s
    }
    fn figures(&self, now: i64) -> Value {
        json!({
            "favs": self.favs,
            "misses": self.misses.iter().map(|m| &m.0).collect::<Vec<_>>(),
            "due": self.due(now),
            "today": self.days.get(&day_of(now)).copied().unwrap_or(0),
            "total": self.days.values().sum::<i64>(),
            "days": self.days.len(),
            "streak": self.streak(now),
            "pending": self.pending(),
            "week": self.week(now),
            "heard": self.heard,
            "strong": self.cards.values().filter(|m| m.s >= 21.0).count(),
        })
    }

    // ---------- talking to the PC
    /// What to send. Null when this device has no profile.
    pub fn outgoing(&self) -> Value {
        if self.setting("token").is_empty() {
            return Value::Null;
        }
        let out: Vec<Value> = self.events.iter().filter(|e| unsent(e)).take(BATCH).map(|e| {
            let mut e = e.clone();
            e.as_object_mut().map(|o| o.remove("u"));
            e
        }).collect();
        json!({"token": self.setting("token"), "body": {"since": self.number("cursor"), "events": out}})
    }
    /// The next exchange sends the whole journal again. The PC ignores what it already has.
    pub fn resend(&mut self) -> Result<(), String> {
        for e in &mut self.events {
            e["u"] = json!(1);
        }
        self.save()
    }
    /// Takes the answer to `sent`. Returns whether another exchange is needed.
    pub fn incoming(&mut self, token: &str, sent: &[Value], r: &Value, now: i64) -> Result<bool, String> {
        if self.setting("token") != token {
            return Ok(false);
        }
        let epoch = int(r, "epoch");
        if epoch != self.number("epoch") {
            // The PC went back to a backup: it may lack what this device sent, and its numbering started again.
            self.resend()?;
            self.set(json!({"epoch": epoch, "cursor": 0}).as_object().expect("object"))?;
            return Ok(true);
        }
        let got: HashSet<&str> = sent.iter().map(|e| text(e, "id")).collect();
        for e in &mut self.events {
            if unsent(e) && got.contains(text(e, "id")) {
                e.as_object_mut().map(|o| o.remove("u"));
            }
        }
        let fresh = self.merge(r["events"].as_array().map(Vec::as_slice).unwrap_or_default());
        self.save()?; // the journal first: a cursor ahead of it would lose lines
        if fresh > 0 {
            self.rebuild();
        }
        self.set(json!({"cursor": r["cursor"], "lastSync": now}).as_object().expect("object"))?;
        Ok(r["more"].as_bool().unwrap_or(false) || sent.len() == BATCH)
    }
    fn merge(&mut self, list: &[Value]) -> usize {
        let mut n = 0;
        for e in list.iter().filter(|e| valid(e)) {
            if self.ids.insert(text(e, "id").into()) {
                self.events.push(e.clone());
                n += 1;
            }
        }
        n
    }
    /// Journal and settings of the former app, read once from its page storage.
    pub fn import(&mut self, events: &[Value], settings: &Map<String, Value>) -> Result<usize, String> {
        let n = self.merge(events);
        self.save()?;
        self.rebuild();
        let mut p = settings.clone();
        p.insert("imported".into(), json!(true));
        self.set(&p)?;
        Ok(n)
    }
    pub fn clear(&mut self) -> Result<(), String> {
        self.events.clear();
        self.ids.clear();
        self.save()?;
        self.rebuild();
        self.set(json!({"token": "", "user": "", "cursor": 0, "lastSync": 0}).as_object().expect("object"))
    }
}
