//! Gives colours to the copies of a tile so that no two neighbours look the same.

use crate::plane::{Move, spread};
use crate::point::{Point, ZERO, point};

/// Repeats of the pattern tried on each side before the colours repeat, and the most colours.
const WIDEST: i64 = 3;
const MOST_COLOURS: usize = 6;

struct Lattice {
    a: Point,
    b: Point,
    /// One copy for each way the tile can be turned or mirrored.
    kinds: Vec<Move>,
}

impl Lattice {
    /// The two shortest shifts of the pattern in different directions.
    fn new(copies: &[Move]) -> Option<Self> {
        let mut shifts: Vec<Point> = copies
            .iter()
            .filter(|m| !m.mirrored && (m.turn - point(1.0, 0.0)).power() < 1e-6)
            .map(|m| m.shift)
            .collect();
        shifts.sort_by(|p, q| p.power().total_cmp(&q.power()));
        let a = *shifts.iter().find(|s| s.power() > 1e-6)?;
        let b = *shifts.iter().find(|s| a.cross(**s).abs() > 1e-3 * a.power())?;
        let mut kinds: Vec<Move> = vec![];
        for copy in copies {
            if !kinds.iter().any(|kind| kind.faces_like(*copy)) {
                kinds.push(*copy);
            }
        }
        Some(Self { a, b, kinds })
    }

    /// Which way the copy faces, and its place in the pattern, which repeats after `wide` steps.
    fn place(&self, copy: Move, wide: i64) -> Option<usize> {
        let kind = self.kinds.iter().position(|kind| kind.faces_like(copy))?;
        let gap = copy.shift - self.kinds[kind].shift;
        let whole = self.a.cross(self.b);
        let (i, j) = (gap.cross(self.b) / whole, self.a.cross(gap) / whole);
        let cell = (i.round() as i64).rem_euclid(wide) * wide + (j.round() as i64).rem_euclid(wide);
        Some(kind * (wide * wide) as usize + cell as usize)
    }
}

/// A colour for each copy, counted from zero. `steps` are the moves to the neighbours of a tile.
pub fn colours(steps: &[Move], copies: &[Move]) -> Vec<usize> {
    let size = steps.iter().map(|step| step.apply(ZERO).length()).fold(0.0, f64::max);
    let around = spread(steps, ZERO, 4.0 * size + 1e-9);
    let Some(lattice) = Lattice::new(&around) else {
        return vec![0; copies.len()];
    };
    for many in 2..=MOST_COLOURS {
        for wide in 1..=WIDEST {
            if let Some(found) = try_colours(&lattice, steps, wide, many) {
                return copies.iter().map(|&copy| lattice.place(copy, wide).map_or(0, |place| found[place])).collect();
            }
        }
    }
    vec![0; copies.len()]
}

fn try_colours(lattice: &Lattice, steps: &[Move], wide: i64, many: usize) -> Option<Vec<usize>> {
    let places = lattice.kinds.len() * (wide * wide) as usize;
    let mut touching = vec![vec![]; places];
    for &kind in &lattice.kinds {
        for i in 0..wide {
            for j in 0..wide {
                let shift = kind.shift + lattice.a.scale(i as f64) + lattice.b.scale(j as f64);
                let copy = Move { shift, ..kind };
                let here = lattice.place(copy, wide)?;
                for &step in steps {
                    let there = lattice.place(copy.after(step), wide)?;
                    if there == here {
                        return None;
                    }
                    touching[here].push(there);
                }
            }
        }
    }
    let mut found = vec![usize::MAX; places];
    let mut tries = 20_000;
    paint(0, &touching, many, &mut found, &mut tries).then_some(found)
}

fn paint(place: usize, touching: &[Vec<usize>], many: usize, found: &mut [usize], tries: &mut usize) -> bool {
    if place == found.len() {
        return true;
    }
    if *tries == 0 {
        return false;
    }
    *tries -= 1;
    let used = found[..place].iter().max().map_or(0, |&most| most + 1);
    // A colour not used yet is as good as any other, so only the first of them is tried. Starting
    // from a different one each time spreads the colours evenly.
    for turn in 0..many.min(used + 1) {
        let colour = (place + turn) % many.min(used + 1);
        if touching[place].iter().all(|&other| found[other] != colour) {
            found[place] = colour;
            if paint(place + 1, touching, many, found, tries) {
                return true;
            }
            found[place] = usize::MAX;
        }
    }
    false
}
