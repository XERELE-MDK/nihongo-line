//! Joins the window to the engine: what is shown comes from here, what is answered goes to the journal.
use crate::deck::{self, Card, Group, Theme};
use crate::run::Run;
use crate::voice::Voice;
use crate::{App, Face, Missed, Skin, ThemeRow};
use nihongo_core::Engine;
use serde_json::{json, Value};
use slint::{Color, ComponentHandle, Model, ModelRc, SharedString, VecModel};
use std::cell::RefCell;
use std::collections::HashSet;
use std::path::Path;
use std::rc::Rc;

/// Each series has its own curtain colour, the same as on the phone.
const TINTS: [(u8, u8, u8); 5] = [(0xC2, 0x5A, 0), (0x4F, 0x7F, 0x22), (0xC0, 0x3A, 0x78), (0x35, 0x58, 0xA8), (0x84, 0x57, 0xB0)];

struct State {
    engine: Engine,
    themes: Vec<Theme>,
    voice: Voice,
    known: HashSet<String>,
    done: HashSet<String>,
    theme: usize,
    run: Run,
    rows: Rc<VecModel<ThemeRow>>,
}

/// Opens the engine on `data`, fills the window with the content of `public`, and answers its buttons.
pub fn start(ui: &App, voice: Voice, public: &Path, data: &Path) -> Result<(), String> {
    let mut engine = Engine::default();
    let mut themes = vec![];
    for n in ["core", "kanji", "guide", "exams", "audio"] {
        let file = public.join(format!("data/{n}.json"));
        let body = std::fs::read(&file).map_err(|e| format!("{} : {e}", file.display()))?;
        if n == "core" {
            themes = deck::themes(&body)?;
        }
        engine.file(n, body);
    }
    let r = engine.call(&json!({"m": "open", "dir": data}))?;
    let (settings, state) = (&r["settings"], &r["state"]);
    let keys = |v: &Value| v.as_array().into_iter().flatten().filter_map(Value::as_str).map(String::from).collect::<HashSet<_>>();
    ui.global::<Skin>().set_dark(settings["theme"] == "dark");
    ui.set_furigana(settings["furi"] != "none");
    ui.set_romaji(settings["romaji"].as_bool().unwrap_or(true));
    let done = keys(&state["done"]);
    let known: HashSet<String> = state["cards"].as_object().into_iter().flatten().map(|(k, _)| k.clone()).collect();
    let first = themes.iter().position(|t| !done.contains(&t.mark())).unwrap_or(0);
    let rows = Rc::new(VecModel::default());
    let s = Rc::new(RefCell::new(State { engine, themes, voice, known, done, theme: 0, run: Run::default(), rows: rows.clone() }));
    for i in 0..s.borrow().themes.len() {
        rows.push(s.borrow().row(i));
    }
    ui.set_themes(ModelRc::from(rows));
    ui.set_figures(figures(state));
    s.borrow_mut().begin(ui, first);

    // Every button goes through here.
    let on = |f: fn(&mut State, &App)| {
        let (s, ui) = (s.clone(), ui.as_weak());
        move || f(&mut s.borrow_mut(), &ui.unwrap())
    };
    ui.on_flipped(on(|s, ui| if ui.get_open() { s.speak(ui) } else { s.voice.stop() }));
    ui.on_speak(on(State::speak));
    ui.on_again(on(|s, ui| s.begin(ui, s.theme)));
    ui.on_next(on(|s, ui| {
        if let Some(i) = s.following() {
            s.begin(ui, i);
        }
    }));
    ui.on_settings_changed(on(|s, ui| {
        let p = json!({
            "furi": if ui.get_furigana() { "smart" } else { "none" }, "romaji": ui.get_romaji(),
            "theme": if ui.global::<Skin>().get_dark() { "dark" } else { "light" },
        });
        s.ask(ui, json!({"m": "set", "p": p}));
    }));
    let (st, w) = (s.clone(), ui.as_weak());
    ui.on_choose(move |i| st.borrow_mut().begin(&w.unwrap(), i as usize));
    let w = ui.as_weak();
    ui.on_graded(move |known| s.borrow_mut().grade(&w.unwrap(), known));
    Ok(())
}

impl State {
    /// Asks the engine. A refusal, such as a full disk, is told to the learner.
    fn ask(&mut self, ui: &App, r: Value) -> Option<Value> {
        self.engine.call(&r).map_err(|e| ui.set_notice(e.into())).ok()
    }
    fn row(&self, i: usize) -> ThemeRow {
        let t = &self.themes[i];
        ThemeRow {
            name: t.name.as_str().into(),
            seal: t.seal.as_str().into(),
            level: format!("N{}", t.level).into(),
            tint: tint(i),
            known: t.cards.iter().filter(|c| self.known.contains(&c.key)).count() as i32,
            total: t.cards.len() as i32,
            done: self.done.contains(&t.mark()),
        }
    }
    /// The next theme not done yet, after this one, then from the top.
    fn following(&self) -> Option<usize> {
        let n = self.themes.len();
        (1..n).map(|k| (self.theme + k) % n).find(|&i| !self.done.contains(&self.themes[i].mark()))
    }
    fn begin(&mut self, ui: &App, theme: usize) {
        self.theme = theme;
        self.run = Run::new(self.themes[theme].cards.len());
        ui.set_current(theme as i32);
        self.show(ui);
    }
    /// Puts the card on top of the pile on screen, face down, or the end of the series.
    fn show(&mut self, ui: &App) {
        self.voice.stop();
        ui.set_open(false);
        ui.set_progress(self.run.progress());
        let t = &self.themes[self.theme];
        let Some(i) = self.run.card() else {
            let missed = self.run.missed();
            let (all, bad) = (t.cards.len(), missed.len());
            ui.set_progress(1.);
            ui.set_count("".into());
            ui.set_score(format!("{} sur {all} du premier coup", all - bad).into());
            ui.set_praise(if bad == 0 { "Sans faute ! Ces expressions reviendront dans vos révisions." } else { "Voici celles à retravailler." }.into());
            ui.set_missed(ModelRc::new(VecModel::from_iter(missed.iter().map(|&i| Missed { japanese: t.cards[i].plain.as_str().into(), french: t.cards[i].french.as_str().into() }))));
            ui.set_next_name(self.following().map(|i| SharedString::from(format!("Suite : {}", self.themes[i].name))).unwrap_or_default());
            ui.set_finished(true);
            return;
        };
        let (at, of) = self.run.position();
        ui.set_count(format!("{at} / {of}").into());
        ui.set_face(face(t, &t.cards[i], tint(self.theme)));
        ui.set_card(ui.get_card() + 1);
        ui.set_finished(false);
    }
    fn speak(&mut self, ui: &App) {
        let Some(i) = self.run.card() else { return };
        let name = self.themes[self.theme].cards[i].voice.clone();
        if let Err(e) = self.voice.play(&name) {
            ui.set_notice(e.into());
        }
    }
    fn grade(&mut self, ui: &App, known: bool) {
        let Some(i) = self.run.card() else { return };
        let key = self.themes[self.theme].cards[i].key.clone();
        // A card already in the reviews keeps its own date unless it was due: the engine decides.
        let r = if self.known.contains(&key) {
            json!({"m": "practise", "c": key, "ok": known})
        } else {
            json!({"m": "log", "e": {"k": "r", "c": key, "g": if known { 3 } else { 1 }}})
        };
        // Not written: the same card stays, so that nothing is lost without a word.
        let Some(mut now) = self.ask(ui, r) else { return self.show(ui) };
        self.known.insert(key);
        self.run.grade(known);
        if self.run.card().is_none() {
            let mark = self.themes[self.theme].mark();
            if let Some(x) = self.ask(ui, json!({"m": "log", "e": {"k": "s", "s": mark}})) {
                self.done.insert(mark);
                now = x;
            }
        }
        self.rows.set_row_data(self.theme, self.row(self.theme));
        ui.set_figures(figures(&now));
        self.show(ui);
    }
}

fn tint(i: usize) -> Color {
    let (r, g, b) = TINTS[i % TINTS.len()];
    Color::from_rgb_u8(r, g, b)
}
fn figures(state: &Value) -> SharedString {
    let n = |k: &str| state[k].as_u64().unwrap_or(0);
    let days = n("streak");
    let actions = match n("today") {
        0 => "Rien d’étudié aujourd’hui".to_string(),
        1 => "1 action aujourd’hui".to_string(),
        x => format!("{x} actions aujourd’hui"),
    };
    if days > 1 { format!("{actions}, {days} jours de suite") } else { actions }.into()
}
fn groups(list: &[Group]) -> ModelRc<crate::Group> {
    ModelRc::new(VecModel::from_iter(list.iter().map(|g| crate::Group {
        pieces: ModelRc::new(VecModel::from_iter(g.iter().map(|p| crate::Piece {
            text: p.text.as_str().into(),
            reading: p.reading.as_str().into(),
            japanese: p.japanese,
        }))),
    })))
}
/// What the window shows of a card.
pub fn face(t: &Theme, c: &Card, tint: Color) -> Face {
    let read = |g: &[Group]| g.iter().flatten().any(|p| !p.reading.is_empty());
    let (reply, reply_french) = c.reply.as_ref().map_or((&[][..], ""), |(j, f)| (j.as_slice(), f.as_str()));
    let letters = c.plain.trim_end_matches('。').chars().count() as i32;
    Face {
        seal: t.seal.as_str().into(),
        theme: t.name.as_str().into(),
        tint,
        japanese: groups(&c.jp),
        plain: c.plain.as_str().into(),
        letters,
        romaji: c.romaji.as_str().into(),
        french: c.french.as_str().into(),
        politeness: c.politeness.as_str().into(),
        politeness_name: match c.politeness.as_str() { "F" => "Familier", "P" => "Poli", "T" => "Très poli", _ => "Partout" }.into(),
        when: groups(&c.when),
        when_readings: read(&c.when),
        note: groups(&c.note),
        note_readings: read(&c.note),
        reply: groups(reply),
        reply_french: reply_french.into(),
    }
}
