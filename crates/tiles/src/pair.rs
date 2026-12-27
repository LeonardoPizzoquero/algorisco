//! Two different shapes that cover the plane together, each one surrounded by the other.
//!
//! Both outlines are cut into four edges, and every edge of one is an edge of the other walked
//! backwards. The second shape may be turned, resized and mirrored to fit better.

use crate::fit::{Space, Tie};
use crate::outline::{Goal, crosses_itself, even, overlap};
use crate::plane::{Move, STAY};
use crate::point::{Point, ZERO, point};

/// How the copies lie: only moved, or also with half turns at the corners.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Weave {
    /// All copies of a shape face the same way.
    Straight,
    /// Neighbours of the second and fourth edge are turned by half a turn.
    Turned,
}

impl Weave {
    /// The edges of the first shape in the order the second one meets them, and whether that
    /// neighbour is turned.
    fn order(self) -> [(usize, bool); 4] {
        match self {
            Self::Straight => [(2, false), (3, false), (0, false), (1, false)],
            Self::Turned => [(0, false), (3, true), (2, false), (1, true)],
        }
    }
}

/// Where both outlines are cut. Lengths follow the first shape, `start` and `other` are first steps.
#[derive(Clone, Copy, Debug)]
pub struct PairCut {
    /// How the copies lie.
    pub weave: Weave,
    /// First step of the first edge on the first shape.
    pub start: usize,
    /// Steps of each edge.
    pub lengths: [usize; 4],
    /// First step on the second shape.
    pub other: usize,
}

impl PairCut {
    fn edge(&self, i: usize) -> (usize, usize) {
        (self.start + self.lengths[..i].iter().sum::<usize>(), self.lengths[i])
    }

    fn finer(&self, by: usize) -> Self {
        Self { start: self.start * by, lengths: self.lengths.map(|n| n * by), other: self.other * by, ..*self }
    }

    /// Edge of the first shape, its first step on the second shape, and whether it is turned.
    fn meetings(&self) -> [(usize, usize, bool); 4] {
        let mut at = self.other;
        self.weave.order().map(|(edge, turned)| {
            let here = at;
            at += self.lengths[edge];
            (edge, here, turned)
        })
    }

    fn near(&self, count: usize) -> Vec<Self> {
        let round = |n: usize, by: usize| (n + by) % count;
        let mut near = vec![];
        for by in [1, count - 1] {
            near.push(Self { start: round(self.start, by), ..*self });
            near.push(Self { other: round(self.other, by), ..*self });
            near.push(Self { start: round(self.start, by), other: round(self.other, by), ..*self });
            near.push(Self { start: round(self.start, by), other: round(self.other, count - by), ..*self });
        }
        for from in 0..4 {
            for to in (0..4).filter(|&to| to != from && self.lengths[from] > 1) {
                let mut lengths = self.lengths;
                lengths[from] -= 1;
                lengths[to] += 1;
                for (a, b) in [(0, 0), (1, 0), (count - 1, 0), (0, 1), (0, count - 1), (1, 1), (count - 1, count - 1)] {
                    near.push(Self { lengths, start: round(self.start, a), other: round(self.other, b), ..*self });
                }
            }
        }
        near
    }
}

fn steps(points: &[Point]) -> Vec<Point> {
    (0..points.len()).map(|i| points[(i + 1) % points.len()] - points[i]).collect()
}

/// The cuts whose edges agree most, best first, as (agreement from 0 to 1, cut).
pub fn best_cuts(first: &[Point], second: &[Point], keep: usize) -> Vec<(f64, PairCut)> {
    const SHORTEST: usize = 3;
    let count = first.len();
    let (a, b) = (steps(first), steps(second));
    // Running sums of the products of both outlines walked in opposite directions.
    let wide = 2 * count + 2;
    let mut sums = vec![ZERO; (2 * count + 1) * wide];
    for row in 1..=2 * count {
        for column in 1..wide - 1 {
            let product = b[(column - 1) % count].conj() * a[(row - 1) % count];
            sums[row * wide + column] = product + sums[(row - 1) * wide + column + 1];
        }
    }
    let agree = |(at, long): (usize, usize), other: usize| {
        let other = other % count;
        sums[(at + long) * wide + other + 1] - sums[at * wide + other + 1 + long]
    };
    let whole = |s: &[Point]| s.iter().map(|p| p.power()).sum::<f64>();
    let size = (whole(&a) * whole(&b)).sqrt().max(1e-12);
    let mut best: Vec<(f64, PairCut)> = vec![];
    let mut lowest = 0.0;
    for weave in [Weave::Straight, Weave::Turned] {
        for start in 0..count {
            for one in SHORTEST..count {
                // Turning the numbers of the edges by two gives the same cut again.
                if start + one >= count + SHORTEST {
                    break;
                }
                for two in SHORTEST..count.saturating_sub(one + 2 * SHORTEST - 1) {
                    if start + one + two >= count {
                        continue;
                    }
                    for three in SHORTEST..=count - one - two - SHORTEST {
                        let lengths = [one, two, three, count - one - two - three];
                        for other in 0..count {
                            let cut = PairCut { weave, start, lengths, other };
                            let sum = cut.meetings().iter().fold(ZERO, |sum, &(edge, at, turned)| {
                                let part = agree(cut.edge(edge), at);
                                if turned { sum - part } else { sum + part }
                            });
                            let score = sum.length() / size;
                            if score > lowest {
                                insert(&mut best, score, cut, keep, count);
                                lowest = if best.len() == keep { best[keep - 1].0 } else { 0.0 };
                            }
                        }
                    }
                }
            }
        }
    }
    best
}

/// Keeps the list sorted and free of cuts that are next to a better one.
fn insert(best: &mut Vec<(f64, PairCut)>, score: f64, cut: PairCut, keep: usize, count: usize) {
    let apart = |a: usize, b: usize| {
        let gap = a.abs_diff(b) % count;
        gap.min(count - gap)
    };
    let twin = |other: &PairCut| {
        other.weave == cut.weave
            && apart(other.other, cut.other) <= 2
            && (0..4).all(|i| apart(other.edge(i).0, cut.edge(i).0) <= 2)
    };
    if best.iter().any(|(better, other)| *better >= score && twin(other)) {
        return;
    }
    best.retain(|(_, other)| !twin(other));
    let at = best.partition_point(|(better, _)| *better >= score);
    best.insert(at, (score, cut));
    best.truncate(keep);
}

/// Two shapes that cover the plane together.
#[derive(Clone, Debug)]
pub struct Pair {
    /// The first shape.
    pub first: Vec<Point>,
    /// The second shape, next to the first one.
    pub second: Vec<Point>,
    /// The numbers of the points of both goals that the points of the outlines stand for.
    pub places: [Vec<usize>; 2],
    /// Where the outlines are cut.
    pub cut: PairCut,
    /// The likeness of each shape to its goal, from 0 to 1.
    pub likeness: [f64; 2],
    /// Where the second goal lies: turned and resized, then moved.
    pub place: (Point, Point),
}

impl Pair {
    /// The likeness of the shape that lost more.
    pub fn worst(&self) -> f64 {
        self.likeness[0].min(self.likeness[1])
    }

    /// The points of both outlines where two edges meet.
    pub fn corners(&self) -> [Vec<usize>; 2] {
        let count = self.first.len();
        let first = (0..4).map(|i| self.cut.edge(i).0 % count).collect();
        [first, self.cut.meetings().iter().map(|&(_, at, _)| at % count).collect()]
    }

    /// The moves that take the pair to the pairs around it.
    pub fn neighbours(&self) -> Vec<Move> {
        let count = self.first.len();
        let end = |edge: usize| {
            let (at, long) = self.cut.edge(edge);
            self.first[(at + long) % count]
        };
        let mut moves = vec![];
        for (edge, at, turned) in self.cut.meetings() {
            let here = self.second[at % count];
            if turned {
                moves.push(Move { mirrored: false, turn: point(-1.0, 0.0), shift: here + end(edge) });
            } else if edge != 0 {
                let shift = here - end(edge);
                moves.push(Move { shift, ..STAY });
                moves.push(Move { shift: -shift, ..STAY });
            }
        }
        moves
    }
}

fn space(cut: &PairCut, count: usize) -> Space {
    let same = Tie { free: 0, factor: point(1.0, 0.0), mirrored: false };
    let mut ties: Vec<Tie> = (0..2 * count).map(|free| Tie { free, ..same }).collect();
    for (edge, at, turned) in cut.meetings() {
        let (first, long) = cut.edge(edge);
        for i in 0..long {
            let factor = point(if turned { 1.0 } else { -1.0 }, 0.0);
            ties[count + (at + i) % count] = Tie { free: (first + long - 1 - i) % count, factor, ..same };
        }
    }
    Space::new(ties, count, count)
}

/// The turn, size and shift that lay `from` over `to` best.
fn lay_over(from: &[Point], to: &[Point]) -> (Point, Point) {
    let middle = |points: &[Point]| points.iter().fold(ZERO, |sum, &p| sum + p).scale(1.0 / points.len() as f64);
    let (a, b) = (middle(from), middle(to));
    let (mut product, mut power) = (ZERO, 1e-12);
    for (&p, &q) in from.iter().zip(to) {
        product = product + (p - a).conj() * (q - b);
        power += (p - a).power();
    }
    let turn = product.scale(1.0 / power);
    (turn, b - turn * a)
}

fn fit(goals: [&Goal; 2], starts: [&[usize]; 2], cut: &PairCut, rounds: usize) -> Option<Pair> {
    let count = starts[0].len();
    let space = space(cut, count);
    let mut places = [starts[0].to_vec(), starts[1].to_vec()];
    let on_goal =
        |shape: usize, places: &[usize]| -> Vec<Point> { places.iter().map(|&i| goals[shape].points[i]).collect() };
    // The second goal is first laid so that its edges point where the edges of the first one do.
    let (first, second) = (on_goal(0, &places[0]), on_goal(1, &places[1]));
    let (a, b) = (steps(&first), steps(&second));
    let mut met = vec![ZERO; count];
    for (edge, at, turned) in cut.meetings() {
        let (from, long) = cut.edge(edge);
        for i in 0..long {
            let step = a[(from + long - 1 - i) % count];
            met[(at + i) % count] = if turned { step } else { -step };
        }
    }
    let agree = b.iter().zip(&met).fold(ZERO, |sum, (&p, &q)| sum + p.conj() * q);
    let whole = |s: &[Point]| s.iter().map(|p| p.power()).sum::<f64>();
    let mut place = (agree.unit_or(point(1.0, 0.0)).scale((whole(&a) / whole(&b)).sqrt()), ZERO);
    let mut wanted = first;
    wanted.extend(second.iter().map(|&p| place.0 * p));
    let mut best: Option<Pair> = None;
    for round in 0..=rounds {
        let found = space.nearest(&wanted);
        let (one, two) = found.split_at(count);
        place = lay_over(&on_goal(1, &places[1]), two);
        let undo = place.0.conj().scale(1.0 / place.0.power().max(1e-12));
        let back: Vec<Point> = two.iter().map(|&p| undo * (p - place.1)).collect();
        if (round % 3 == 0 || round == rounds) && !crosses_itself(one) && !crosses_itself(two) {
            let likeness = [overlap(goals[0], one), overlap(goals[1], &back)];
            if best.as_ref().is_none_or(|pair| pair.worst() < likeness[0].min(likeness[1])) {
                best = Some(Pair {
                    first: one.to_vec(),
                    second: two.to_vec(),
                    places: places.clone(),
                    cut: *cut,
                    likeness,
                    place,
                });
            }
        }
        for i in 0..count {
            places[0][i] = goals[0].nearest(one[i], Some(places[0][i]));
            places[1][i] = goals[1].nearest(back[i], Some(places[1][i]));
        }
        goals[0].relax(&mut places[0]);
        goals[1].relax(&mut places[1]);
        for i in 0..count {
            let target = place.0 * goals[1].points[places[1][i]] + place.1;
            wanted[i] = (one[i] + goals[0].points[places[0][i]]).scale(0.5);
            wanted[count + i] = (two[i] + target).scale(0.5);
        }
    }
    best.map(|pair| joined(&pair))
}

/// Moves the second shape so that it touches the first one along its first edge.
fn joined(pair: &Pair) -> Pair {
    let count = pair.first.len();
    let (at, long) = pair.cut.edge(0);
    let meeting = pair.cut.meetings().into_iter().find(|&(edge, ..)| edge == 0).map_or(0, |(_, at, _)| at);
    let shift = pair.first[(at + long) % count] - pair.second[meeting % count];
    let second = pair.second.iter().map(|&p| p + shift).collect();
    Pair { second, place: (pair.place.0, pair.place.1 + shift), ..pair.clone() }
}

/// How many times more cuts are tried when none of the first ones works.
const MORE_CUTS: usize = 12;

/// How hard to look for a pair.
#[derive(Clone, Copy, Debug)]
pub struct PairEffort {
    /// Points on each outline while searching. The shapes get twice as many.
    pub points: usize,
    /// Cuts that are bent into shapes.
    pub cuts: usize,
    /// Rounds of bending.
    pub rounds: usize,
    /// Pairs whose cut is moved step by step, and the most moves for each.
    pub climbs: usize,
    /// The most moves for each of them.
    pub moves: usize,
}

/// About a second for each pair.
pub const PAIR: PairEffort = PairEffort { points: 40, cuts: 24, rounds: 15, climbs: 3, moves: 10 };

/// The best way to cover the plane with both goals. Mirror a goal before the call to try that too.
pub fn pair(first: &Goal, second: &Goal, effort: PairEffort) -> Option<Pair> {
    let half = effort.points;
    let count = 2 * half;
    let places: Vec<usize> = (0..count).map(|i| i * first.points.len() / count).collect();
    let goals = [first, second];
    let cuts = best_cuts(&even(&first.points, half, 0.0), &even(&second.points, half, 0.0), effort.cuts * MORE_CUTS);
    let mut bent = cuts.iter().map(|(_, cut)| fit(goals, [&places, &places], &cut.finer(2), effort.rounds));
    let mut fine: Vec<Pair> = bent.by_ref().take(effort.cuts).flatten().collect();
    if fine.is_empty() {
        // Every good cut made a shape cross itself, so the first one that does not will do.
        fine.extend(bent.flatten().next());
    }
    let mut found = fine;
    found.sort_by(|a, b| b.worst().total_cmp(&a.worst()));
    for pair in found.iter_mut().take(effort.climbs) {
        for _ in 0..effort.moves {
            let back = |p: Point| {
                let undo = pair.place.0.conj().scale(1.0 / pair.place.0.power().max(1e-12));
                undo * (p - pair.place.1)
            };
            let one: Vec<usize> = pair.first.iter().map(|&p| first.nearest(p, None)).collect();
            let two: Vec<usize> = pair.second.iter().map(|&p| second.nearest(back(p), None)).collect();
            let better = pair
                .cut
                .near(count)
                .iter()
                .filter_map(|cut| fit(goals, [&one, &two], cut, effort.rounds / 3))
                .max_by(|a, b| a.worst().total_cmp(&b.worst()));
            match better {
                Some(better) if better.worst() > pair.worst() + 1e-4 => *pair = better,
                _ => break,
            }
        }
    }
    found.into_iter().max_by(|a, b| a.worst().total_cmp(&b.worst()))
}
