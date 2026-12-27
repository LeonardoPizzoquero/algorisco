//! The nine general ways in which copies of one tile cover the plane (Heesch and Kienzle).
//!
//! The outline is cut into edges, and links say how two edges, or an edge and itself, must match.
//! Every other way of tiling with equal surroundings is one of these with an edge of length zero.

/// How edges of the outline match each other. Numbers are positions in [`Kind::slots`].
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Link {
    /// The second edge is the first one moved.
    Shift(usize, usize),
    /// The edge is its own half turn.
    Flip(usize),
    /// The second edge is the first one turned around their shared corner, by these degrees.
    Turn(usize, usize, f64),
    /// The second edge is the first one mirrored and moved. `true`: across the other axis.
    Glide(usize, usize, bool),
}

/// A way of cutting an outline into edges that match.
#[derive(Debug)]
pub struct Kind {
    /// The usual name: T translation, C turn, G glide reflection.
    pub name: &'static str,
    /// The length that each edge takes: edges with the same number are equally long.
    pub slots: &'static [usize],
    /// How the edges match.
    pub links: &'static [Link],
}

use Link::{Flip, Glide, Shift, Turn};

/// All nine of them.
pub static KINDS: [Kind; 9] = [
    Kind { name: "TTTTTT", slots: &[0, 1, 2, 0, 1, 2], links: &[Shift(0, 3), Shift(1, 4), Shift(2, 5)] },
    Kind {
        name: "TG1G1TG2G2",
        slots: &[0, 1, 1, 0, 2, 2],
        links: &[Shift(0, 3), Glide(1, 2, false), Glide(4, 5, false)],
    },
    Kind {
        name: "TG1G2TG2G1",
        slots: &[0, 1, 2, 0, 2, 1],
        links: &[Shift(0, 3), Glide(1, 5, false), Glide(2, 4, false)],
    },
    Kind { name: "TCCTCC", slots: &[0, 1, 2, 0, 3, 4], links: &[Shift(0, 3), Flip(1), Flip(2), Flip(4), Flip(5)] },
    Kind { name: "TCCTGG", slots: &[0, 1, 2, 0, 3, 3], links: &[Shift(0, 3), Flip(1), Flip(2), Glide(4, 5, false)] },
    Kind {
        name: "CG1CG2G1G2",
        slots: &[0, 1, 2, 3, 1, 3],
        links: &[Flip(0), Flip(2), Glide(1, 4, false), Glide(3, 5, true)],
    },
    Kind {
        name: "C3C3C3C3C3C3",
        slots: &[0, 0, 1, 1, 2, 2],
        links: &[Turn(0, 1, 120.0), Turn(2, 3, 120.0), Turn(4, 5, 120.0)],
    },
    Kind { name: "CC4C4C4C4", slots: &[0, 1, 1, 2, 2], links: &[Flip(0), Turn(1, 2, 90.0), Turn(3, 4, 90.0)] },
    Kind { name: "CC3C3C6C6", slots: &[0, 1, 1, 2, 2], links: &[Flip(0), Turn(1, 2, 120.0), Turn(3, 4, 60.0)] },
];

/// Where the edges of one kind start on an outline, and how long they are.
#[derive(Clone, Debug)]
pub struct Template {
    /// Which edges there are and how they match.
    pub kind: &'static Kind,
    /// First step and number of steps of each edge. Steps wrap around the outline.
    pub edges: Vec<(usize, usize)>,
}

impl Template {
    /// The cut that starts at step `start`, with a length for each slot of the kind.
    pub fn new(kind: &'static Kind, start: usize, lengths: &[usize]) -> Self {
        let mut at = start;
        let edges = kind
            .slots
            .iter()
            .map(|&slot| {
                let edge = (at, lengths[slot]);
                at += lengths[slot];
                edge
            })
            .collect();
        Self { kind, edges }
    }

    /// The cuts one small move away: the whole cut turned, or steps handed from one edge to another.
    pub fn near(&self, count: usize) -> Vec<Self> {
        let start = self.edges[0].0;
        let slots = self.kind.slots.iter().max().map_or(0, |&last| last + 1);
        let mut lengths = vec![0; slots];
        let mut times = vec![0_usize; slots];
        for (&slot, &(_, long)) in self.kind.slots.iter().zip(&self.edges) {
            lengths[slot] = long;
            times[slot] += 1;
        }
        let mut near: Vec<Self> = [1, 2, count - 1, count - 2]
            .iter()
            .map(|by| Self::new(self.kind, (start + by) % count, &lengths))
            .collect();
        for from in 0..slots {
            for to in 0..slots {
                let unit: usize = if times[from] == times[to] { 1 } else { times[from].max(times[to]) };
                let (lost, won) = (unit.div_ceil(times[from]), unit.div_ceil(times[to]));
                if from == to || lengths[from] < lost {
                    continue;
                }
                let mut moved = lengths.clone();
                moved[from] -= lost;
                moved[to] += won;
                // The cut keeps its place on the outline when edges before it grow or shrink.
                near.extend([0, 1, count - 1].map(|by| Self::new(self.kind, (start + by) % count, &moved)));
            }
        }
        near
    }

    /// The same edges on an outline with `by` times as many points.
    pub fn finer(&self, by: usize) -> Self {
        Self { kind: self.kind, edges: self.edges.iter().map(|&(at, long)| (at * by, long * by)).collect() }
    }
}
