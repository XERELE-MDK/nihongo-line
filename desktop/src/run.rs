//! One pass over a series. The cards not known come back at the end, as on the phone.
use std::collections::HashMap;

#[derive(Default)]
pub struct Run {
    queue: Vec<usize>,
    at: usize,
    total: usize,
    first: HashMap<usize, bool>,
}
impl Run {
    pub fn new(total: usize) -> Run {
        Run { queue: (0..total).collect(), at: 0, total, first: HashMap::new() }
    }
    /// The card on top, or None once the series is over.
    pub fn card(&self) -> Option<usize> {
        self.queue.get(self.at).copied()
    }
    pub fn position(&self) -> (usize, usize) {
        ((self.at + 1).min(self.queue.len()), self.queue.len())
    }
    pub fn progress(&self) -> f32 {
        if self.queue.is_empty() { 0. } else { self.at as f32 / self.queue.len() as f32 }
    }
    pub fn grade(&mut self, known: bool) {
        let Some(c) = self.card() else { return };
        self.first.entry(c).or_insert(known);
        if !known {
            self.queue.push(c);
        }
        self.at += 1;
    }
    /// Cards missed the first time they came up, in the order of the series.
    pub fn missed(&self) -> Vec<usize> {
        (0..self.total).filter(|c| self.first.get(c) == Some(&false)).collect()
    }
}
