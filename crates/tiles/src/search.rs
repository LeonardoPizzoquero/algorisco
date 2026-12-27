//! Tries every way of cutting an outline into the edges of a kind.
//!
//! The cost of a cut is the least change, in the steps from point to point, that makes the edges
//! match and the outline close. Running sums give each cut in constant time.

use crate::kind::{Kind, Link, Template};
use crate::point::{Point, ZERO, point};

struct Table {
    wide: usize,
    cells: Vec<Point>,
}

impl Table {
    fn at(&self, row: usize, column: usize) -> Point {
        self.cells[row * self.wide + column]
    }
}

/// Running sums over the steps of an outline, which wraps around twice.
struct Sums {
    /// Sum and power of the first steps.
    total: Vec<Point>,
    power: Vec<f64>,
    /// Products of two edges walked in opposite directions, and in the same direction.
    against: Table,
    along: Table,
}

impl Sums {
    fn new(steps: &[Point]) -> Self {
        let reach = 2 * steps.len();
        let step = |i: usize| steps[i % steps.len()];
        let (mut total, mut power) = (vec![ZERO], vec![0.0]);
        for i in 0..reach {
            total.push(total[i] + step(i));
            power.push(power[i] + step(i).power());
        }
        // One row and column of zeros around the cells keeps the sums free of special cases.
        let wide = reach + 2;
        let mut against = Table { wide, cells: vec![ZERO; wide * wide] };
        let mut along = Table { wide, cells: vec![ZERO; wide * wide] };
        for row in 1..=reach {
            for column in 1..=reach {
                let (a, b) = (step(row - 1), step(column - 1));
                against.cells[row * wide + column] = b.conj() * a + against.at(row - 1, column + 1);
                along.cells[row * wide + column] = b * a + along.at(row - 1, column - 1);
            }
        }
        Self { total, power, against, along }
    }

    fn total(&self, (at, long): (usize, usize)) -> Point {
        self.total[at + long] - self.total[at]
    }

    fn power(&self, (at, long): (usize, usize)) -> f64 {
        self.power[at + long] - self.power[at]
    }

    fn against(&self, a: (usize, usize), b: (usize, usize)) -> Point {
        self.against.at(a.0 + a.1, b.0 + 1) - self.against.at(a.0, b.0 + 1 + a.1)
    }

    fn along(&self, a: (usize, usize), b: (usize, usize)) -> Point {
        self.along.at(a.0 + a.1, b.0 + a.1) - self.along.at(a.0, b.0)
    }
}

/// What the edges placed so far cost, and what the closing of the outline needs from them.
#[derive(Clone, Copy, Default)]
struct Bill {
    cost: f64,
    /// Agreement of the mirrored edges, whose direction is the double of the mirror's angle.
    mirror: Point,
    /// The gap left by turned edges, by mirrored ones, and by those of the other axis.
    gap: Point,
    glide: Point,
    across: Point,
    /// How freely the gap can be spread: in every direction, along the mirror and across it.
    slack: f64,
    slack_glide: f64,
    slack_across: f64,
}

/// The factor between the steps of two edges turned by `degrees` around their shared corner.
pub fn turn_factor(degrees: f64) -> Point {
    Point::from_degrees(180.0 - degrees)
}

impl Bill {
    fn add(mut self, sums: &Sums, link: Link, edges: &[(usize, usize)]) -> Self {
        match link {
            Link::Shift(a, b) => {
                let (a, b) = (edges[a], edges[b]);
                self.cost += (sums.power(a) + sums.power(b)) / 2.0 + sums.against(a, b).x;
            }
            Link::Flip(a) => {
                let a = edges[a];
                self.cost += (sums.power(a) - sums.against(a, a).x) / 2.0;
                self.gap = self.gap + sums.total(a);
                self.slack += a.1 as f64;
            }
            Link::Turn(a, b, degrees) => {
                let (a, b, factor) = (edges[a], edges[b], turn_factor(degrees));
                self.cost += (sums.power(a) + sums.power(b)) / 2.0 - (factor * sums.against(a, b)).x;
                let both = point(1.0, 0.0) + factor;
                let mean = sums.total(a) + factor.conj() * sums.total(b);
                self.gap = self.gap + (both * mean).scale(0.5);
                self.slack += both.power() / 2.0 * a.1 as f64;
            }
            Link::Glide(a, b, other) => {
                let (a, b) = (edges[a], edges[b]);
                self.cost += (sums.power(a) + sums.power(b)) / 2.0;
                let (agree, total) = (sums.along(a, b), sums.total(a) + sums.total(b));
                if other {
                    self.mirror = self.mirror - agree;
                    self.across = self.across + total;
                    self.slack_across += 2.0 * a.1 as f64;
                } else {
                    self.mirror = self.mirror + agree;
                    self.glide = self.glide + total;
                    self.slack_glide += 2.0 * a.1 as f64;
                }
            }
        }
        self
    }

    /// The cost with the best mirror and with the outline closed.
    fn close(self) -> f64 {
        let axis = self.mirror.unit_or(point(1.0, 0.0)).root();
        let part = |gap: f64, slack: f64| if slack > 1e-9 { gap * gap / slack } else { 0.0 };
        let gap = axis.conj() * self.gap;
        self.cost - self.mirror.length()
            + part(gap.x + (axis.conj() * self.glide).x, self.slack + self.slack_glide)
            + part(gap.y + (axis.conj() * self.across).y, self.slack + self.slack_across)
    }
}

struct Search<'a> {
    kind: &'static Kind,
    sums: &'a Sums,
    count: usize,
    keep: usize,
    limit: f64,
    found: Vec<(f64, usize, [usize; 5])>,
}

impl Search<'_> {
    /// Places edge `edges.len()` and the ones after it. `left` is the number of steps not yet taken.
    fn place(
        &mut self,
        start: usize,
        lengths: &mut [usize; 5],
        known: usize,
        left: usize,
        edges: &mut Vec<(usize, usize)>,
        bill: Bill,
    ) {
        let edge = edges.len();
        if edge == self.kind.slots.len() {
            let cost = bill.close();
            if cost < self.limit {
                self.found.push((cost, start, *lengths));
                if self.found.len() >= self.keep * 8 {
                    self.trim();
                }
            }
            return;
        }
        let slot = self.kind.slots[edge];
        if slot < known {
            return self.step(start, lengths, known, left, edges, bill);
        }
        let times = self.kind.slots.iter().filter(|&&other| other == slot).count();
        let last = self.kind.slots.iter().all(|&other| other <= slot);
        if last {
            if left.is_multiple_of(times) {
                lengths[slot] = left / times;
                self.step(start, lengths, known + 1, 0, edges, bill);
            }
            return;
        }
        for long in 0..=left / times {
            lengths[slot] = long;
            self.step(start, lengths, known + 1, left - long * times, edges, bill);
        }
    }

    fn step(
        &mut self,
        start: usize,
        lengths: &mut [usize; 5],
        known: usize,
        left: usize,
        edges: &mut Vec<(usize, usize)>,
        mut bill: Bill,
    ) {
        let edge = edges.len();
        let at = edges.last().map_or(start, |&(at, long)| at + long);
        edges.push((at, lengths[self.kind.slots[edge]]));
        for &link in self.kind.links {
            let ready = match link {
                Link::Flip(a) => a,
                Link::Shift(_, b) | Link::Turn(_, b, _) | Link::Glide(_, b, _) => b,
            };
            if ready == edge {
                bill = bill.add(self.sums, link, edges);
            }
        }
        if bill.cost - bill.mirror.length() < self.limit {
            self.place(start, lengths, known, left, edges, bill);
        }
        edges.pop();
    }

    fn trim(&mut self) {
        self.found.sort_by(|a, b| a.0.total_cmp(&b.0));
        self.found.truncate(self.keep);
        if self.found.len() == self.keep {
            self.limit = self.found[self.keep - 1].0;
        }
    }
}

fn close_cuts(a: &Template, b: &Template, count: usize) -> bool {
    a.edges.iter().zip(&b.edges).all(|(x, y)| {
        let apart = x.0.abs_diff(y.0) % count;
        apart.min(count - apart) <= 1
    })
}

/// The `keep` cheapest cuts of `outline` for one kind, cheapest first, leaving out near copies.
pub fn best_cuts(outline: &[Point], kind: &'static Kind, keep: usize) -> Vec<(f64, Template)> {
    let count = outline.len();
    let steps: Vec<Point> = (0..count).map(|i| outline[(i + 1) % count] - outline[i]).collect();
    let sums = Sums::new(&steps);
    cuts(&sums, count, kind, keep)
}

fn cuts(sums: &Sums, count: usize, kind: &'static Kind, keep: usize) -> Vec<(f64, Template)> {
    let mut search = Search { kind, sums, count, keep: keep * 12, limit: f64::MAX, found: vec![] };
    // Starts far apart from each other find a good limit sooner, and a good limit prunes the rest.
    let stride = (count * 5 / 13..).find(|&s| gcd(s, count) == 1).unwrap_or(1);
    for i in 0..count {
        let start = i * stride % search.count;
        search.place(start, &mut [0; 5], 0, count, &mut vec![], Bill::default());
    }
    search.trim();
    let mut chosen: Vec<(f64, Template)> = vec![];
    for (cost, start, lengths) in search.found {
        let cut = Template::new(kind, start, &lengths);
        if chosen.len() < keep && !chosen.iter().any(|(_, other)| close_cuts(&cut, other, count)) {
            chosen.push((cost, cut));
        }
    }
    chosen
}

fn gcd(a: usize, b: usize) -> usize {
    if b == 0 { a } else { gcd(b, a % b) }
}
