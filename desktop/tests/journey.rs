//! Goes through a series with the keyboard, in a window drawn in memory. SHOTS=folder keeps pictures of it.
use nihongo_desktop::{app, deck, voice::Voice, App, Skin};
use serde_json::Value;
use slint::platform::software_renderer::{MinimalSoftwareWindow, RepaintBufferType};
use slint::platform::{Key, Platform, WindowAdapter, WindowEvent};
use slint::{ComponentHandle, Model, PhysicalSize, PlatformError, Rgb8Pixel, SharedString};
use std::cell::Cell;
use std::path::{Path, PathBuf};
use std::rc::Rc;
use std::time::Duration;

const SIZE: (u32, u32) = (1120, 780);

struct Desk {
    window: Rc<MinimalSoftwareWindow>,
    clock: Rc<Cell<Duration>>,
}
impl Platform for Desk {
    fn create_window_adapter(&self) -> Result<Rc<dyn WindowAdapter>, PlatformError> {
        Ok(self.window.clone())
    }
    fn duration_since_start(&self) -> Duration {
        self.clock.get()
    }
}
struct Hand {
    window: Rc<MinimalSoftwareWindow>,
    clock: Rc<Cell<Duration>>,
    data: PathBuf,
}
impl Hand {
    fn wait(&self, ms: u64) {
        for _ in 0..ms / 10 {
            self.clock.set(self.clock.get() + Duration::from_millis(10));
            slint::platform::update_timers_and_animations();
        }
    }
    fn key(&self, k: impl Into<SharedString>) {
        let text = k.into();
        self.window.window().dispatch_event(WindowEvent::KeyPressed { text: text.clone() });
        self.window.window().dispatch_event(WindowEvent::KeyReleased { text });
    }
    fn answer(&self, known: bool) {
        self.key(" ");
        self.wait(400);
        self.key(if known { Key::RightArrow } else { Key::LeftArrow });
        self.wait(400);
    }
    fn journal(&self) -> Vec<Value> {
        let s = std::fs::read_to_string(self.data.join("journal.jsonl")).unwrap_or_default();
        s.lines().map(|l| serde_json::from_str(l).unwrap()).collect()
    }
    fn shot(&self, name: &str) {
        let Some(dir) = std::env::var_os("SHOTS") else { return };
        self.wait(400);
        let PhysicalSize { width, height, .. } = self.window.size();
        let mut px = vec![Rgb8Pixel::default(); (width * height) as usize];
        self.window.request_redraw();
        self.window.draw_if_needed(|r| {
            r.render(&mut px, width as usize);
        });
        let mut out = format!("P6 {width} {height} 255\n").into_bytes();
        out.extend(px.iter().flat_map(|p| [p.r, p.g, p.b]));
        std::fs::write(Path::new(&dir).join(format!("{name}.ppm")), out).unwrap();
    }
}

#[test]
fn a_whole_series_from_the_first_card_to_the_next_start() {
    let window = MinimalSoftwareWindow::new(RepaintBufferType::NewBuffer);
    let clock = Rc::new(Cell::new(Duration::ZERO));
    slint::platform::set_platform(Box::new(Desk { window: window.clone(), clock: clock.clone() })).unwrap();
    let data = std::env::temp_dir().join(format!("nihongo-desktop-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&data);
    let public = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../public");
    let h = Hand { window, clock, data };
    let open = || {
        let ui = App::new().unwrap();
        app::start(&ui, Voice::silent(public.join("audio")), &public, &h.data).unwrap();
        ui.show().unwrap();
        h.window.set_size(PhysicalSize::new(SIZE.0, SIZE.1));
        h.window.window().dispatch_event(WindowEvent::WindowActiveChanged(true));
        h.wait(400);
        ui
    };
    let ui = open();

    // The first card, face down. It cannot be answered before it is turned.
    assert_eq!((ui.get_face().plain.as_str(), ui.get_count().as_str()), ("ようこそ。", "1 / 15"));
    h.shot("1-front");
    h.key(Key::RightArrow);
    h.wait(400);
    assert_eq!((ui.get_count().as_str(), h.journal().len()), ("1 / 15", 0));

    // Turned, then known. A second press while the card leaves counts for nothing.
    h.key(" ");
    assert!(ui.get_open());
    h.shot("2-back");
    h.key(Key::RightArrow);
    h.key(Key::RightArrow);
    h.wait(400);
    let j = h.journal();
    assert_eq!(j.len(), 1);
    assert_eq!((j[0]["k"].as_str(), j[0]["c"].as_str(), j[0]["g"].as_i64()), (Some("r"), Some("e:ようこそ。"), Some(3)));
    assert_eq!((ui.get_open(), ui.get_count().as_str()), (false, "2 / 15"));
    assert_eq!(ui.get_themes().row_data(0).unwrap().known, 1);

    // The second one is missed: it comes back after the fifteenth, then the series is over.
    h.answer(false);
    assert_eq!(ui.get_count(), "3 / 16");
    h.key(" ");
    h.shot("3-back-with-reply");
    h.key(Key::RightArrow);
    h.wait(400);
    for _ in 0..12 {
        h.answer(true);
    }
    assert_eq!((ui.get_face().plain.as_str(), ui.get_count().as_str()), ("いらっしゃいませ。", "16 / 16"));
    h.answer(true);
    assert!(ui.get_finished());
    assert_eq!((ui.get_score().as_str(), ui.get_missed().row_count()), ("14 sur 15 du premier coup", 1));
    assert_eq!(ui.get_next_name(), "Suite : Se présenter");
    h.shot("4-end");
    let j = h.journal();
    assert_eq!(j.len(), 17); // sixteen answers, then the end of the step
    assert_eq!(j[16]["s"], "E-bienvenue/1");
    assert_eq!(j[15]["k"], "p"); // a second try within ten minutes is practice: it does not move the date

    // The settings and the progress are found again at the next start, on the next theme.
    h.key("f");
    ui.invoke_choose(27);
    ui.global::<Skin>().set_dark(true);
    ui.invoke_settings_changed();
    h.shot("5-night");
    h.key(" ");
    h.shot("6-night-back");
    assert_eq!(h.journal().len(), 17);
    ui.hide().unwrap();
    drop(ui);
    let ui = open();
    assert!(ui.global::<Skin>().get_dark() && !ui.get_furigana() && ui.get_romaji());
    assert_eq!((ui.get_current(), ui.get_face().theme.as_str()), (1, "Se présenter"));
    let first = ui.get_themes().row_data(0).unwrap();
    assert_eq!((first.known, first.done), (15, true));
    assert_eq!(ui.get_notice(), "");

    // The longest cards, in the smallest window. To be looked at.
    if std::env::var_os("SHOTS").is_some() {
        let themes = deck::themes(&std::fs::read(public.join("data/core.json")).unwrap()).unwrap();
        let mut cards: Vec<_> = themes.iter().flat_map(|t| t.cards.iter().map(move |c| (t, c))).collect();
        cards.sort_by_key(|(_, c)| std::cmp::Reverse(c.plain.chars().count() + c.note.iter().flatten().map(|p| p.text.len()).sum::<usize>() / 4));
        ui.global::<Skin>().set_dark(false);
        ui.set_furigana(true);
        for (i, (t, c)) in cards.iter().take(3).enumerate() {
            let (w, height) = [(950, 1050), (950, 520), (450, 430)][i];
            h.window.set_size(PhysicalSize::new(w, height));
            ui.set_face(app::face(t, c, slint::Color::from_rgb_u8(0x35, 0x58, 0xA8)));
            for open in [false, true] {
                ui.set_open(open);
                h.shot(&format!("7-long-{i}-{open}"));
            }
        }
    }
    std::fs::remove_dir_all(&h.data).unwrap();
}
