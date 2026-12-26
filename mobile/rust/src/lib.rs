//! Engine of the mobile app. Flutter draws the screens; everything that decides, counts or remembers is here.
//! The app sends one JSON request at a time and gets a JSON answer: {"ok": …} or {"err": "message in French"}.
pub mod content;
pub mod fsrs;
pub mod journal;
pub mod kana;
pub mod quiz;
pub mod verbs;

use content::Content;
use journal::Journal;
use quiz::{Quiz, Rng};
use serde_json::{json, Value};
use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};

pub struct Engine {
    files: HashMap<String, Vec<u8>>,
    content: Content,
    journal: Journal,
    rng: Rng,
    /// Moment of the request, in milliseconds. The tests choose it.
    now: Option<i64>,
}
impl Default for Engine {
    fn default() -> Self {
        Engine { files: HashMap::new(), content: Content::default(), journal: Journal::default(), rng: Rng::new(seed()), now: None }
    }
}
fn clock() -> i64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis() as i64)
}
/// The standard library seeds its hash maps from the system's random source: that is all a journal identifier needs.
fn seed() -> u64 {
    use std::hash::{BuildHasher, Hasher};
    std::collections::hash_map::RandomState::new().build_hasher().finish()
}
fn uid() -> String {
    format!("{:016x}{:08x}", seed(), seed() as u32)
}

impl Engine {
    pub fn file(&mut self, name: &str, body: Vec<u8>) {
        self.files.insert(name.into(), body);
    }
    pub fn call(&mut self, r: &Value) -> Result<Value, String> {
        let s = |k: &str| r[k].as_str().unwrap_or_default();
        let now = self.now.or(r["now"].as_i64()).unwrap_or_else(clock);
        let line = |id: &str| -> Option<(String, usize)> {
            let (l, n) = id.split_once('-')?;
            Some((l.to_string(), n.parse::<usize>().ok()?.checked_sub(1)?))
        };
        Ok(match s("m") {
            "open" => {
                self.content = Content::load(&self.files)?;
                self.files = HashMap::new();
                self.journal = Journal::open(s("dir"))?;
                json!({"catalog": self.content.catalog(), "settings": self.journal.settings, "state": self.journal.state(now)})
            }
            "settings" => json!(self.journal.settings),
            "state" => self.journal.state(now),
            "set" => {
                self.journal.set(r["p"].as_object().ok_or("p")?)?;
                Value::Null
            }
            "log" => self.journal.log(&r["e"], uid(), now)?,
            "practise" => {
                let e = self.journal.practise(s("c"), r["ok"].as_bool().unwrap_or(false), now);
                self.journal.log(&e, uid(), now)?
            }
            "grades" => json!(self.journal.grades(s("c"), now)),
            "import" => json!(self.journal.import(r["events"].as_array().ok_or("events")?, r["settings"].as_object().ok_or("settings")?)?),
            "outgoing" => self.journal.outgoing(),
            "incoming" => json!(self.journal.incoming(s("token"), r["sent"].as_array().ok_or("sent")?, &r["r"], now)?),
            "resend" => {
                self.journal.resend()?;
                Value::Null
            }
            "clear" => {
                self.journal.clear()?;
                Value::Null
            }
            "next" => self.content.next(s("kind"), s("of"), self.journal.setting("level"), &self.journal.done),
            "wordWith" => self.content.word_with(s("c")),
            "wordFor" => json!(self.content.word_for(s("c"))),
            "search" => self.content.search(s("q")),
            "plan" => {
                let (l, i) = line(s("id")).ok_or("station")?;
                let typing = self.typing();
                let st = self.content.line(&l).get(i).ok_or("station")?;
                json!(Quiz { c: &self.content, rng: &mut self.rng, typing }.plan(st, s("part")))
            }
            "ask" => {
                let typing = self.typing();
                let mut q = Quiz { c: &self.content, rng: &mut self.rng, typing };
                let keys = r["keys"].as_array().ok_or("keys")?;
                json!(keys.iter().enumerate().filter_map(|(n, k)| q.any(k.as_str()?, n)).collect::<Vec<_>>())
            }
            "exam" => {
                let mut q = Quiz { c: &self.content, rng: &mut self.rng, typing: false };
                let mix = r["mix"].as_array().ok_or("mix")?;
                let mut out = vec![];
                for x in mix {
                    out.extend(q.questions(s("lv"), x[0].as_str().unwrap_or_default(), x[1].as_u64().unwrap_or(0) as usize));
                }
                json!(out)
            }
            "vocab" => json!(Quiz { c: &self.content, rng: &mut self.rng, typing: false }.vocab(s("lv"), 20)),
            "kana" => json!(kana::to_kana(s("t"), false)),
            "answer" => json!(kana::answer_kana(s("t"), false)),
            "same" => json!(kana::same_reading(s("t"), s("kana"), s("ro"))),
            "romaji" => json!(kana::to_romaji(s("t"))),
            "beats" => {
                let (a, b) = kana::differs(s("a"), s("b"));
                json!([kana::beats(s("a")), kana::beats(s("b")), a, b])
            }
            "verb" => json!(verbs::FORMS.iter().filter_map(|f| {
                let (stem, end) = verbs::conjugate(s("j"), r["g"].as_i64()?, f)?;
                let (kana, ro) = verbs::read(&stem, &end, f);
                Some(json!({"id": f, "stem": stem, "end": end, "kana": kana, "ro": ro}))
            }).collect::<Vec<_>>()),
            m => return Err(format!("Demande inconnue : {m}")),
        })
    }
    fn typing(&self) -> bool {
        self.journal.settings.get("typing").and_then(Value::as_bool).unwrap_or(true)
    }
    pub fn at(mut self, now: i64) -> Self {
        self.now = Some(now);
        self
    }
}

// ---------- door to Dart
static ENGINE: Mutex<Option<Engine>> = Mutex::new(None);

fn with<T>(f: impl FnOnce(&mut Engine) -> T) -> T {
    // A panic leaves the journal on disk as it was, so the engine stays usable.
    let mut e = ENGINE.lock().unwrap_or_else(|p| p.into_inner());
    f(e.get_or_insert_with(Engine::default))
}
unsafe fn bytes<'a>(p: *const u8, n: usize) -> &'a [u8] {
    if p.is_null() { &[] } else { std::slice::from_raw_parts(p, n) }
}
/// Hands over one content file, before "open".
/// # Safety
/// Both pointers must be readable for the given lengths.
#[no_mangle]
pub unsafe extern "C" fn nl_file(name: *const u8, name_len: usize, body: *const u8, len: usize) {
    let (name, body) = (String::from_utf8_lossy(bytes(name, name_len)).into_owned(), bytes(body, len).to_vec());
    with(|e| e.file(&name, body));
}
/// Answers one request. The answer must be given back to `nl_free`.
/// # Safety
/// `req` must be readable for `len` bytes and `out_len` writable.
#[no_mangle]
pub unsafe extern "C" fn nl_call(req: *const u8, len: usize, out_len: *mut usize) -> *mut u8 {
    let body = bytes(req, len);
    let answer = std::panic::catch_unwind(|| {
        let r: Value = serde_json::from_slice(body).map_err(|e| e.to_string())?;
        with(|e| e.call(&r))
    })
    .unwrap_or_else(|_| Err("Erreur interne du moteur.".into()));
    let text = match answer {
        Ok(v) => json!({"ok": v}),
        Err(e) => json!({"err": e}),
    };
    let b = text.to_string().into_bytes().into_boxed_slice();
    *out_len = b.len();
    Box::into_raw(b) as *mut u8
}
/// # Safety
/// `p` and `len` must come from one `nl_call`, once.
#[no_mangle]
pub unsafe extern "C" fn nl_free(p: *mut u8, len: usize) {
    if !p.is_null() {
        drop(Box::from_raw(std::ptr::slice_from_raw_parts_mut(p, len)));
    }
}
