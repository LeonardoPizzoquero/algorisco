//! Bends an outline as little as possible until it obeys a cut, sliding its points along the goal.

use crate::kind::{Link, Template};
use crate::outline::{Goal, crosses_itself, overlap};
use crate::point::{Point, ZERO, point};
use crate::search::turn_factor;

/// A step written as a free step: turned by `factor`, and mirrored first when `mirrored`.
#[derive(Clone, Copy)]
pub struct Tie {
    pub free: usize,
    pub factor: Point,
    pub mirrored: bool,
}

/// Groups of outlines that obey a cut, as a linear space over the free steps and the first points.
pub struct Space {
    ties: Vec<Tie>,
    /// Points on each outline. Its steps come one outline after the other.
    count: usize,
    free: usize,
    /// Cholesky factor of the normal equations, by rows.
    lower: Vec<f64>,
    /// How each number moves the gaps between the ends of the outlines, what removes the gaps, and
    /// the factor of their products.
    gaps: Vec<Vec<f64>>,
    spreads: Vec<Vec<f64>>,
    gram: Vec<f64>,
}

fn ties(cut: &Template, count: usize, mirror: Point) -> (Vec<Tie>, usize) {
    let alone = Tie { free: usize::MAX, factor: point(1.0, 0.0), mirrored: false };
    let mut ties = vec![alone; count];
    let mut free = 0;
    let mut tie = |a: usize, b: usize, factor: Point, mirrored: bool| {
        ties[a % count] = Tie { free, ..alone };
        ties[b % count] = Tie { free, factor: if a % count == b % count { alone.factor } else { factor }, mirrored };
        free += 1;
    };
    for &link in cut.kind.links {
        let back = |(at, long): (usize, usize), step: usize| at + long - 1 - step;
        match link {
            Link::Flip(a) => {
                let a = cut.edges[a];
                (0..a.1.div_ceil(2)).for_each(|i| tie(a.0 + i, back(a, i), alone.factor, false));
            }
            Link::Shift(a, b) => {
                let (a, b) = (cut.edges[a], cut.edges[b]);
                (0..a.1).for_each(|i| tie(a.0 + i, back(b, i), -alone.factor, false));
            }
            Link::Turn(a, b, degrees) => {
                let (a, b) = (cut.edges[a], cut.edges[b]);
                (0..a.1).for_each(|i| tie(a.0 + i, back(b, i), turn_factor(degrees), false));
            }
            Link::Glide(a, b, other) => {
                let (a, b) = (cut.edges[a], cut.edges[b]);
                let factor = if other { -mirror } else { mirror };
                (0..a.1).for_each(|i| tie(a.0 + i, b.0 + i, factor, true));
            }
        }
    }
    (ties, free)
}

/// The double angle of the mirror that suits these points best.
fn best_mirror(cut: &Template, points: &[Point]) -> Point {
    let count = points.len();
    let step = |i: usize| points[(i + 1) % count] - points[i % count];
    let mut sum = ZERO;
    for &link in cut.kind.links {
        if let Link::Glide(a, b, other) = link {
            let (a, b) = (cut.edges[a], cut.edges[b]);
            for i in 0..a.1 {
                let agree = step(a.0 + i) * step(b.0 + i);
                sum = if other { sum - agree } else { sum + agree };
            }
        }
    }
    sum.unit_or(point(1.0, 0.0))
}

/// Factors a symmetric matrix in place. A line that depends on the ones before it gets a zero.
fn cholesky(lower: &mut [f64], size: usize) {
    for a in 0..size {
        let whole = lower[a * size + a];
        for b in 0..=a {
            let (head, tail) = lower.split_at(a * size);
            let line = if a == b { &tail[..b] } else { &head[b * size..b * size + b] };
            let sum: f64 = tail[..b].iter().zip(line).map(|(p, q)| p * q).sum();
            let left = lower[a * size + b] - sum;
            lower[a * size + b] = if a == b {
                if left > 1e-9 * whole.max(1e-9) { left.sqrt() } else { 0.0 }
            } else if lower[b * size + b] > 0.0 {
                left / lower[b * size + b]
            } else {
                0.0
            };
        }
    }
}

/// Solves with a factor from [`cholesky`], leaving zero where the factor has a zero.
fn solve(lower: &[f64], mut right: Vec<f64>) -> Vec<f64> {
    let size = right.len();
    for a in 0..size {
        let line = &lower[a * size..a * size + a + 1];
        let sum: f64 = line[..a].iter().zip(&right).map(|(p, q)| p * q).sum();
        right[a] = if line[a] > 0.0 { (right[a] - sum) / line[a] } else { 0.0 };
    }
    for a in (0..size).rev() {
        let line = &lower[a * size..a * size + a + 1];
        right[a] = if line[a] > 0.0 { right[a] / line[a] } else { 0.0 };
        let value = right[a];
        right[..a].iter_mut().zip(line).for_each(|(p, q)| *p -= q * value);
    }
    right
}

fn dot(a: &[f64], b: &[f64]) -> f64 {
    a.iter().zip(b).map(|(p, q)| p * q).sum()
}

impl Space {
    pub fn new(ties: Vec<Tie>, count: usize, free: usize) -> Self {
        let outlines = ties.len() / count;
        // Numbers: x and y of each free step, then of the first point of each outline.
        let size = 2 * (free + outlines);
        let mut lower = vec![0.0; size * size];
        let mut gaps = vec![];
        for (outline, steps) in ties.chunks_exact(count).enumerate() {
            let first = 2 * (free + outline);
            let mut row = [vec![0.0; size], vec![0.0; size]];
            row[0][first] = 1.0;
            row[1][first + 1] = 1.0;
            for tie in steps {
                for line in &row {
                    for a in (0..size).filter(|&a| line[a] != 0.0) {
                        lower[a * size..=a * size + a].iter_mut().zip(line).for_each(|(p, q)| *p += line[a] * q);
                    }
                }
                let sign = if tie.mirrored { -1.0 } else { 1.0 };
                let (x, y) = (2 * tie.free, 2 * tie.free + 1);
                row[0][x] += tie.factor.x;
                row[0][y] -= tie.factor.y * sign;
                row[1][x] += tie.factor.y;
                row[1][y] += tie.factor.x * sign;
            }
            row[0][first] = 0.0;
            row[1][first + 1] = 0.0;
            gaps.extend(row);
        }
        cholesky(&mut lower, size);
        let spreads: Vec<Vec<f64>> = gaps.iter().map(|gap| solve(&lower, gap.clone())).collect();
        let mut gram: Vec<f64> = gaps.iter().flat_map(|gap| spreads.iter().map(|spread| dot(gap, spread))).collect();
        cholesky(&mut gram, gaps.len());
        Self { ties, count, free, lower, gaps, spreads, gram }
    }

    /// The closed outlines of this space nearest to `wanted`, one after the other.
    pub fn nearest(&self, wanted: &[Point]) -> Vec<Point> {
        let mut right = vec![0.0; 2 * (self.free + wanted.len() / self.count)];
        for (outline, points) in wanted.chunks_exact(self.count).enumerate() {
            // Later points hold all earlier steps, so the sums run from the end.
            let mut sum = ZERO;
            for (i, &point) in points.iter().enumerate().rev() {
                let tie = self.ties[outline * self.count + i];
                let pull = if tie.mirrored { tie.factor * sum.conj() } else { tie.factor.conj() * sum };
                right[2 * tie.free] += pull.x;
                right[2 * tie.free + 1] += pull.y;
                sum = sum + point;
            }
            right[2 * (self.free + outline)] = sum.x;
            right[2 * (self.free + outline) + 1] = sum.y;
        }
        let mut found = solve(&self.lower, right);
        let open = self.gaps.iter().map(|gap| dot(gap, &found)).collect();
        for (amount, spread) in solve(&self.gram, open).into_iter().zip(&self.spreads) {
            found.iter_mut().zip(spread).for_each(|(p, q)| *p -= amount * q);
        }
        let pair = |i: usize| point(found[2 * i], found[2 * i + 1]);
        let mut points = Vec::with_capacity(wanted.len());
        for (outline, steps) in self.ties.chunks_exact(self.count).enumerate() {
            let mut at = pair(self.free + outline);
            for tie in steps {
                points.push(at);
                let step = pair(tie.free);
                at = at + tie.factor * if tie.mirrored { step.conj() } else { step };
            }
        }
        points
    }
}

/// An outline that covers the plane, and how it does so.
#[derive(Clone, Debug)]
pub struct Tile {
    /// The outline, which covers the plane.
    pub outline: Vec<Point>,
    /// The number of the goal's point that each point of the outline stands for.
    pub places: Vec<usize>,
    /// Where its edges are.
    pub cut: Template,
    /// Double angle of the mirror, for kinds with mirrored edges.
    pub mirror: Point,
    /// Shared area over joint area with the goal, from 0 to 1.
    pub likeness: f64,
}

impl Tile {
    /// The points of the outline where two edges meet.
    pub fn corners(&self) -> Vec<usize> {
        self.cut.edges.iter().map(|&(at, _)| at % self.outline.len()).collect()
    }
}

/// Fits `cut` to the goal, starting from its points `start`. `None` when every try crosses itself.
pub fn fit(goal: &Goal, start: &[Point], cut: &Template, rounds: usize) -> Option<Tile> {
    let count = start.len();
    let mut wanted = start.to_vec();
    let mut mirror = best_mirror(cut, start);
    let space_with = |mirror| {
        let (ties, free) = ties(cut, count, mirror);
        Space::new(ties, count, free)
    };
    let mut space = space_with(mirror);
    let turns = cut.kind.links.iter().any(|link| matches!(link, Link::Glide(..)));
    let mut best: Option<Tile> = None;
    let mut places: Vec<usize> = (0..count).map(|i| goal.nearest(start[i], None)).collect();
    for round in 0..=rounds {
        let outline = space.nearest(&wanted);
        if (round % 3 == 0 || round == rounds) && !crosses_itself(&outline) {
            let likeness = overlap(goal, &outline);
            if best.as_ref().is_none_or(|tile| tile.likeness < likeness) {
                best =
                    Some(Tile { outline: outline.clone(), places: places.clone(), cut: cut.clone(), mirror, likeness });
            }
        }
        for i in 0..count {
            places[i] = goal.nearest(outline[i], Some(places[i]));
        }
        goal.relax(&mut places);
        for i in 0..count {
            wanted[i] = (wanted[i] + goal.points[places[i]]).scale(0.5);
        }
        if turns && round % 4 == 1 {
            mirror = best_mirror(cut, &wanted);
            space = space_with(mirror);
        }
    }
    best
}
