//! FSRS-5 scheduler with its published default weights, day granularity. Same results as src/lib/fsrs.ts.

const W: [f64; 19] = [
    0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605,
    2.2698, 0.2315, 2.9898, 0.51655, 0.6621,
];
const FACTOR: f64 = 19.0 / 81.0;
pub const DAY: i64 = 86_400_000;
const MAX: f64 = 365.0 * 3.0;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Memory {
    pub s: f64,
    pub d: f64,
    pub t: i64,
    pub iv: i64,
    pub n: i64,
    pub lapses: i64,
}

#[repr(C)]
struct Tm {
    sec: i32,
    min: i32,
    hour: i32,
    mday: i32,
    mon: i32,
    year: i32,
    wday: i32,
    yday: i32,
    isdst: i32,
    gmtoff: std::ffi::c_long,
    zone: *const std::ffi::c_char,
}
extern "C" {
    fn localtime_r(t: *const std::ffi::c_long, out: *mut Tm) -> *mut Tm;
}
/// Seconds between local time and UTC at that moment, daylight saving included.
fn offset(t: i64) -> i64 {
    let secs = t.div_euclid(1000) as std::ffi::c_long;
    // SAFETY: Tm has the layout of struct tm in glibc and bionic, and both pointers are valid for the call.
    unsafe {
        let mut tm = std::mem::zeroed::<Tm>();
        if localtime_r(&secs, &mut tm).is_null() {
            0
        } else {
            tm.gmtoff as i64
        }
    }
}
/// Study days begin at 4 am local time, so a late session still counts for the evening.
pub fn day_of(t: i64) -> i64 {
    let t = t - 4 * 3_600_000;
    (t + offset(t) * 1000).div_euclid(DAY)
}

fn d0(g: i64) -> f64 {
    (W[4] - (W[5] * (g - 1) as f64).exp() + 1.0).clamp(1.0, 10.0)
}
pub fn recall(c: &Memory, now: i64) -> f64 {
    (1.0 + (FACTOR * (day_of(now) - day_of(c.t)).max(0) as f64) / c.s).powf(-0.5)
}

/// g: 1 again, 2 hard, 3 good, 4 easy.
pub fn next(c: Option<&Memory>, g: i64, t: i64) -> Memory {
    let g = g.clamp(1, 4);
    let (s, d) = match c {
        None => (W[g as usize - 1], d0(g)),
        Some(c) => {
            let r = recall(c, t);
            let d = (W[7] * d0(4) + (1.0 - W[7]) * (c.d - (W[6] * (g - 3) as f64 * (10.0 - c.d)) / 9.0)).clamp(1.0, 10.0);
            let s = if day_of(t) == day_of(c.t) {
                c.s * (W[17] * ((g - 3) as f64 + W[18])).exp()
            } else if g == 1 {
                c.s.min(W[11] * c.d.powf(-W[12]) * ((c.s + 1.0).powf(W[13]) - 1.0) * (W[14] * (1.0 - r)).exp())
            } else {
                c.s * (1.0
                    + W[8].exp()
                        * (11.0 - c.d)
                        * c.s.powf(-W[9])
                        * ((W[10] * (1.0 - r)).exp() - 1.0)
                        * if g == 2 { W[15] } else { 1.0 }
                        * if g == 4 { W[16] } else { 1.0 })
            };
            (s, d)
        }
    };
    let s = s.clamp(0.01, 36500.0);
    Memory {
        s,
        d,
        t,
        iv: if g == 1 { 0 } else { s.round().clamp(1.0, MAX) as i64 },
        n: c.map_or(0, |c| c.n) + 1,
        lapses: c.map_or(0, |c| c.lapses + (g == 1) as i64),
    }
}
pub fn is_due(c: &Memory, now: i64) -> bool {
    if c.iv == 0 {
        now - c.t > 600_000 || day_of(now) > day_of(c.t)
    } else {
        day_of(now) >= day_of(c.t) + c.iv
    }
}
