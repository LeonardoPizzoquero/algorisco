//! Outlines: areas, crossings, likeness, and the goal that a tile should look like.

use crate::point::{Point, ZERO, point};

const GOAL_POINTS: usize = 960;
const GRID: usize = 200;

pub fn area(outline: &[Point]) -> f64 {
    let next = outline.iter().cycle().skip(1);
    outline.iter().zip(next).map(|(a, b)| a.cross(*b)).sum::<f64>() / 2.0
}

/// `count` points at equal distances along a closed outline, starting `shift` of a step ahead.
pub fn even(outline: &[Point], count: usize, shift: f64) -> Vec<Point> {
    let corner = |i: usize| outline[i % outline.len()];
    let whole: f64 = (0..outline.len()).map(|i| (corner(i + 1) - corner(i)).length()).sum();
    let gap = whole / count as f64;
    let (mut side, mut passed) = (0, 0.0);
    (0..count)
        .map(|i| {
            let target = (i as f64 + shift) * gap;
            loop {
                let step = corner(side + 1) - corner(side);
                let long = step.length();
                if passed + long >= target || side + 1 >= 2 * outline.len() {
                    let part = if long > 0.0 { ((target - passed) / long).clamp(0.0, 1.0) } else { 0.0 };
                    return corner(side) + step.scale(part);
                }
                passed += long;
                side += 1;
            }
        })
        .collect()
}

/// The shape asked for: area one, centred, walked against the clock.
pub struct Goal {
    pub points: Vec<Point>,
    /// Half the side of the square where shapes are compared.
    reach: f64,
    cells: Vec<bool>,
}

impl Goal {
    /// `None` when the outline has no area.
    pub fn new(outline: &[Point]) -> Option<Self> {
        let size = area(outline);
        if outline.len() < 3 || !size.is_finite() || size.abs() < 1e-9 {
            return None;
        }
        let mut points = even(outline, GOAL_POINTS, 0.0);
        if size < 0.0 {
            points.reverse();
        }
        let middle = points.iter().fold(ZERO, |sum, &p| sum + p).scale(1.0 / GOAL_POINTS as f64);
        let scale = 1.0 / area(&points).abs().sqrt();
        for p in &mut points {
            *p = (*p - middle).scale(scale);
        }
        let reach = 1.15 * points.iter().map(|p| p.x.abs().max(p.y.abs())).fold(0.0, f64::max);
        let cells = fill(&points, reach);
        Some(Self { points, reach, cells })
    }

    /// The nearest point of the goal. `near`: only within a twelfth of the outline from there, so
    /// that a point of one leg does not jump to the next leg.
    pub fn nearest(&self, from: Point, near: Option<usize>) -> usize {
        let count = self.points.len();
        let (first, many) = near.map_or((0, count), |at| (at + count - count / 24, count / 12));
        (first..first + many)
            .map(|i| i % count)
            .min_by(|&a, &b| (self.points[a] - from).power().total_cmp(&(self.points[b] - from).power()))
            .unwrap_or(0)
    }
}

/// Which cells of a square grid have their middle inside the outline.
fn fill(outline: &[Point], reach: f64) -> Vec<bool> {
    let mut cells = vec![false; GRID * GRID];
    let size = 2.0 * reach / GRID as f64;
    let mut hits: Vec<f64> = vec![];
    for row in 0..GRID {
        let y = (row as f64 + 0.5) * size - reach;
        hits.clear();
        for (i, &a) in outline.iter().enumerate() {
            let b = outline[(i + 1) % outline.len()];
            if (a.y <= y) != (b.y <= y) {
                hits.push(a.x + (y - a.y) / (b.y - a.y) * (b.x - a.x));
            }
        }
        hits.sort_by(f64::total_cmp);
        for pair in hits.chunks_exact(2) {
            let column = |x: f64| (((x + reach) / size - 0.5).ceil().max(0.0) as usize).min(GRID);
            for cell in &mut cells[row * GRID + column(pair[0])..row * GRID + column(pair[1])] {
                *cell = true;
            }
        }
    }
    cells
}

/// Shared area over joint area.
pub fn overlap(goal: &Goal, outline: &[Point]) -> f64 {
    let cells = fill(outline, goal.reach);
    let (mut shared, mut joint) = (0, 0);
    for (&a, &b) in goal.cells.iter().zip(&cells) {
        shared += usize::from(a && b);
        joint += usize::from(a || b);
    }
    shared as f64 / joint.max(1) as f64
}

pub fn crosses_itself(outline: &[Point]) -> bool {
    let count = outline.len();
    let side = |a: Point, b: Point, c: Point| (b - a).cross(c - a);
    for i in 0..count {
        let (a, b) = (outline[i], outline[(i + 1) % count]);
        let (low, high) = (point(a.x.min(b.x), a.y.min(b.y)), point(a.x.max(b.x), a.y.max(b.y)));
        for j in i + 2..count {
            if i == 0 && j == count - 1 {
                continue;
            }
            let (c, d) = (outline[j], outline[(j + 1) % count]);
            if c.x.max(d.x) < low.x || c.x.min(d.x) > high.x || c.y.max(d.y) < low.y || c.y.min(d.y) > high.y {
                continue;
            }
            if side(a, b, c) * side(a, b, d) <= 0.0 && side(c, d, a) * side(c, d, b) <= 0.0 {
                return true;
            }
        }
    }
    false
}
